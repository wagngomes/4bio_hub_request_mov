-- =============================================================================
-- Testes da 0002_solicitacoes.sql: rodar no SQL editor do Lovable Cloud.
-- Tudo roda numa transação que termina em ROLLBACK: nada fica gravado.
-- Sucesso = termina com "TODOS OS TESTES DA 0002 PASSARAM".
--
-- Ainda não existem as RPCs: o teste grava direto nas tabelas (como postgres)
-- para exercitar os invariantes do banco (triggers, constraints, RLS).
-- =============================================================================

begin;

-- ---------------------------------------------------------------- utilitários

create function pg_temp.esperar_erro(comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  begin
    execute comando;
  exception when others then
    if sqlerrm like codigo_esperado || ':%' or sqlstate = codigo_esperado then
      raise notice 'ok: recusado com % → %', codigo_esperado, left(comando, 80);
      return;
    end if;
    raise exception 'TESTE FALHOU: esperado %, veio "%" (%)', codigo_esperado, sqlerrm, sqlstate;
  end;
  raise exception 'TESTE FALHOU: esperado %, mas o comando passou: %', codigo_esperado, comando;
end $$;

create function pg_temp.garantir(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'TESTE FALHOU: %', descricao;
  end if;
  raise notice 'ok: %', descricao;
end $$;

create function pg_temp.guardar(nome text, valor uuid)
returns void language sql as $$
  select set_config('teste.' || nome, valor::text, true);
$$;

create function pg_temp.id(nome text)
returns uuid language sql as $$
  select current_setting('teste.' || nome)::uuid;
$$;

create function pg_temp.agir_como(usuario_id uuid)
returns void language sql as $$
  select set_config(
    'request.jwt.claims',
    coalesce(jsonb_build_object('sub', usuario_id, 'role', 'authenticated')::text, ''),
    true
  );
$$;

create function pg_temp.criar_conta(email text, perfil public.perfil_usuario)
returns uuid language plpgsql as $$
declare
  novo_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (novo_id, email, jsonb_build_object('nome', 'Conta de Teste'));
  update public.usuario set perfil = criar_conta.perfil where id = novo_id;
  return novo_id;
end $$;

create function pg_temp.criar_solicitacao(criado_por uuid, titulo text)
returns uuid language sql as $$
  insert into public.solicitacao (titulo, criado_por) values (titulo, criado_por) returning id;
$$;

create function pg_temp.incluir_linha(
  solicitacao_id uuid, linha integer, origem text, destino text, quantidade integer
)
returns uuid language sql as $$
  insert into public.solicitacao_item (
    solicitacao_id, linha, produto_codigo, origem_cd, destino_cd, quantidade_solicitada, cmv_unitario
  )
  values (solicitacao_id, linha, 999001, origem, destino, quantidade, 10.00)
  returning id;
$$;

create function pg_temp.enviar(solicitacao_id uuid)
returns void language sql as $$
  update public.solicitacao
  set enviada_em = now(), numero = public.gerar_proximo_numero('SOL')
  where id = solicitacao_id;
$$;

create function pg_temp.status(solicitacao_id uuid)
returns public.status_solicitacao language sql as $$
  select status from public.solicitacao where id = solicitacao_id;
$$;

create function pg_temp.criar_execucao(origem public.origem_execucao, lote_id uuid)
returns uuid language sql as $$
  insert into public.execucao (origem, lote_id, arquivo_nome, arquivo_caminho, criado_por)
  values (
    origem, lote_id,
    case when origem = 'excel' then 'retorno.xlsx' end,
    case when origem = 'excel' then 'execucoes/teste.xlsx' end,
    pg_temp.id('operador')
  )
  returning id;
$$;

create function pg_temp.registrar_resultado(
  item_id uuid, novo_status public.status_item, quantidade integer, motivo text, execucao_id uuid
)
returns void language sql as $$
  update public.solicitacao_item
  set status = novo_status,
      quantidade_executada = quantidade,
      motivo = registrar_resultado.motivo,
      executado_em = current_date,
      execucao_id = registrar_resultado.execucao_id
  where id = item_id;
$$;

create function pg_temp.fechar_execucao(execucao_id uuid)
returns void language sql as $$
  update public.execucao set status = 'fechada', fechada_em = now() where id = execucao_id;
$$;

create function pg_temp.criar_lote(origem text, destino text)
returns uuid language sql as $$
  insert into public.lote (origem_cd, destino_cd, teto_valor, criado_por)
  values (origem, destino, 1000, pg_temp.id('operador'))
  returning id;
$$;

-- ---------------------------------------------------------------- preparação

insert into public.produto (codigo, descricao, situacao_do_produto, cmv)
values (999001, 'PRODUTO DE TESTE', 'ATIVO', 10.00);

select pg_temp.guardar('planejador', pg_temp.criar_conta('planejador.teste@4bio.com.br', 'planejamento'));
select pg_temp.guardar('comercial_a', pg_temp.criar_conta('comercial.a.teste@4bio.com.br', 'comercial'));
select pg_temp.guardar('comercial_b', pg_temp.criar_conta('comercial.b.teste@4bio.com.br', 'comercial'));
select pg_temp.guardar('operador', pg_temp.criar_conta('operador.teste@4bio.com.br', 'operacao'));

-- ---------------------------------------------------------------- numeração

do $$
declare
  primeiro text := public.gerar_proximo_numero('TST');
  segundo text := public.gerar_proximo_numero('TST');
begin
  perform pg_temp.garantir(primeiro ~ '^TST-\d{4}-\d{4}$', 'número no formato PREFIXO-AAAA-NNNN');
  perform pg_temp.garantir(
    right(segundo, 4)::integer = right(primeiro, 4)::integer + 1,
    'numeração sequencial por prefixo e ano'
  );
end $$;

-- ---------------------------------------------------------------- cenário A: concluída

select pg_temp.guardar('sol_a', pg_temp.criar_solicitacao(pg_temp.id('comercial_a'), 'Cenário A'));
select pg_temp.guardar('linha_a1', pg_temp.incluir_linha(pg_temp.id('sol_a'), 1, '1', '62', 5));
select pg_temp.guardar('linha_a2', pg_temp.incluir_linha(pg_temp.id('sol_a'), 2, '1', '67', 3));

select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'rascunho', 'nova solicitação é rascunho');
select pg_temp.garantir(
  (select numero is null from public.solicitacao where id = pg_temp.id('sol_a')),
  'rascunho não tem número'
);

-- Tentar gravar o status direto não tem efeito: ele é sempre calculado.
update public.solicitacao set status = 'concluida' where id = pg_temp.id('sol_a');
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'rascunho', 'status não pode ser gravado direto');

select pg_temp.esperar_erro(
  format('update public.solicitacao set numero = %L where id = %L', 'SOL-2026-9999', pg_temp.id('sol_a')),
  '23514'
);

select pg_temp.enviar(pg_temp.id('sol_a'));
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'enviada', 'envio deixa a solicitação enviada');
select pg_temp.garantir(
  (select numero ~ '^SOL-\d{4}-\d{4}$' from public.solicitacao where id = pg_temp.id('sol_a')),
  'envio gera o número SOL-AAAA-NNNN'
);

-- Lote com a linha 1.
select pg_temp.guardar('lote_a', pg_temp.criar_lote('1', '62'));
select pg_temp.garantir(
  (select numero ~ '^LOT-\d{4}-\d{4}$' from public.lote where id = pg_temp.id('lote_a')),
  'lote recebe número LOT-AAAA-NNNN'
);

update public.solicitacao_item
set status = 'em_processamento', lote_id = pg_temp.id('lote_a')
where id = pg_temp.id('linha_a1');
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'em_execucao', 'linha em lote deixa em execução');

select pg_temp.esperar_erro(
  format('update public.solicitacao_item set quantidade_solicitada = 9 where id = %L', pg_temp.id('linha_a1')),
  'SOL_LINHA_TRAVADA'
);
select pg_temp.esperar_erro(
  format('delete from public.solicitacao_item where id = %L', pg_temp.id('linha_a1')),
  'SOL_LINHA_TRAVADA'
);
select pg_temp.garantir(
  (select pode_ser_editada from public.solicitacao_item_detalhado where id = pg_temp.id('linha_a2'))
  and not (select pode_ser_editada from public.solicitacao_item_detalhado where id = pg_temp.id('linha_a1')),
  'view indica quais linhas podem ser editadas'
);

-- Linha pendente sem lote continua editável.
update public.solicitacao_item set quantidade_solicitada = 4 where id = pg_temp.id('linha_a2');
select pg_temp.garantir(
  (select quantidade_solicitada = 4 from public.solicitacao_item where id = pg_temp.id('linha_a2')),
  'linha pendente sem lote pode ser editada'
);

-- Excel do lote: linha 1 transferida, em conferência.
select pg_temp.guardar('exe_a1', pg_temp.criar_execucao('excel', pg_temp.id('lote_a')));
select pg_temp.registrar_resultado(pg_temp.id('linha_a1'), 'transferido', 5, null, pg_temp.id('exe_a1'));
select pg_temp.garantir(
  (select numero ~ '^EXE-\d{4}-\d{4}$' from public.execucao where id = pg_temp.id('exe_a1')),
  'execução recebe número EXE-AAAA-NNNN'
);
select pg_temp.garantir(
  (select esta_em_conferencia from public.solicitacao_item_detalhado where id = pg_temp.id('linha_a1')),
  'linha com resultado fica em conferência'
);

-- Tela: linha 2 vai direto de pendente para transferido.
select pg_temp.guardar('exe_a2', pg_temp.criar_execucao('tela', null));
select pg_temp.registrar_resultado(pg_temp.id('linha_a2'), 'transferido', 4, null, pg_temp.id('exe_a2'));
select pg_temp.garantir(
  pg_temp.status(pg_temp.id('sol_a')) = 'em_execucao',
  'todas as linhas finais, mas em conferência: continua em execução'
);

select pg_temp.fechar_execucao(pg_temp.id('exe_a1'));
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'em_execucao', 'uma execução ainda em conferência');

select pg_temp.fechar_execucao(pg_temp.id('exe_a2'));
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_a')) = 'concluida', 'tudo transferido e fechado: concluída');
select pg_temp.garantir(
  (select concluida_em is not null from public.solicitacao where id = pg_temp.id('sol_a')),
  'conclusão grava concluida_em'
);
select pg_temp.garantir(
  not (select esta_em_conferencia from public.solicitacao_item_detalhado where id = pg_temp.id('linha_a1')),
  'depois do fechamento a linha sai da conferência'
);

select pg_temp.esperar_erro(
  format($f$ select pg_temp.incluir_linha(%L, 3, '1', '68', 1) $f$, pg_temp.id('sol_a')),
  'SOL_NAO_ACEITA_ALTERACAO'
);

-- ---------------------------------------------------------------- cenário B: com pendências

select pg_temp.guardar('sol_b', pg_temp.criar_solicitacao(pg_temp.id('comercial_a'), 'Cenário B'));
select pg_temp.guardar('linha_b1', pg_temp.incluir_linha(pg_temp.id('sol_b'), 1, '62', '1', 5));
select pg_temp.guardar('linha_b2', pg_temp.incluir_linha(pg_temp.id('sol_b'), 2, '62', '67', 5));
select pg_temp.enviar(pg_temp.id('sol_b'));
select pg_temp.guardar('exe_b', pg_temp.criar_execucao('tela', null));

select pg_temp.esperar_erro(
  format($f$ select pg_temp.registrar_resultado(%L, 'nao_realizado', 0, null, %L) $f$,
         pg_temp.id('linha_b1'), pg_temp.id('exe_b')),
  '23514'
);
select pg_temp.esperar_erro(
  format($f$ select pg_temp.registrar_resultado(%L, 'transferido_parcial', 3, null, %L) $f$,
         pg_temp.id('linha_b1'), pg_temp.id('exe_b')),
  '23514'
);
select pg_temp.esperar_erro(
  format($f$ select pg_temp.registrar_resultado(%L, 'transferido_parcial', 5, 'saldo', %L) $f$,
         pg_temp.id('linha_b1'), pg_temp.id('exe_b')),
  '23514'
);
select pg_temp.esperar_erro(
  format($f$ select pg_temp.registrar_resultado(%L, 'transferido', 6, null, %L) $f$,
         pg_temp.id('linha_b1'), pg_temp.id('exe_b')),
  '23514'
);

select pg_temp.registrar_resultado(pg_temp.id('linha_b1'), 'transferido_parcial', 3, 'Estoque insuficiente', pg_temp.id('exe_b'));
select pg_temp.registrar_resultado(pg_temp.id('linha_b2'), 'nao_realizado', 0, 'Produto bloqueado', pg_temp.id('exe_b'));
select pg_temp.fechar_execucao(pg_temp.id('exe_b'));
select pg_temp.garantir(
  pg_temp.status(pg_temp.id('sol_b')) = 'concluida_com_pendencias',
  'parcial ou não realizado, tudo fechado: concluída com pendências'
);

-- ---------------------------------------------------------------- cenário C: estorno

select pg_temp.guardar('sol_c', pg_temp.criar_solicitacao(pg_temp.id('comercial_a'), 'Cenário C'));
select pg_temp.guardar('linha_c1', pg_temp.incluir_linha(pg_temp.id('sol_c'), 1, '67', '1', 2));
select pg_temp.enviar(pg_temp.id('sol_c'));
select pg_temp.guardar('exe_c', pg_temp.criar_execucao('tela', null));
select pg_temp.registrar_resultado(pg_temp.id('linha_c1'), 'transferido', 2, null, pg_temp.id('exe_c'));
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_c')) = 'em_execucao', 'resultado em conferência: em execução');

select pg_temp.esperar_erro(
  format($f$ update public.execucao set status = 'estornada', estornada_em = now() where id = %L $f$, pg_temp.id('exe_c')),
  '23514'
);

update public.solicitacao_item
set status = 'pendente', quantidade_executada = null, motivo = null, executado_em = null, execucao_id = null
where id = pg_temp.id('linha_c1');
update public.execucao
set status = 'estornada', estornada_em = now(), motivo_estorno = 'Arquivo errado'
where id = pg_temp.id('exe_c');
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_c')) = 'enviada', 'estorno devolve a solicitação para enviada');

-- ---------------------------------------------------------------- cenário D: inativa

select pg_temp.guardar('sol_d', pg_temp.criar_solicitacao(pg_temp.id('comercial_a'), 'Cenário D'));
select pg_temp.esperar_erro(
  format($f$ update public.solicitacao set inativada_em = now() where id = %L $f$, pg_temp.id('sol_d')),
  '23514'
);
update public.solicitacao
set inativada_em = now(), inativada_por = pg_temp.id('comercial_a'), motivo_inativacao = 'Pedido duplicado'
where id = pg_temp.id('sol_d');
select pg_temp.garantir(pg_temp.status(pg_temp.id('sol_d')) = 'inativa', 'inativação com motivo deixa inativa');
select pg_temp.esperar_erro(
  format($f$ select pg_temp.incluir_linha(%L, 1, '1', '62', 1) $f$, pg_temp.id('sol_d')),
  'SOL_NAO_ACEITA_ALTERACAO'
);

-- ---------------------------------------------------------------- cenário E: limite de linhas

select pg_temp.guardar('sol_e', pg_temp.criar_solicitacao(pg_temp.id('planejador'), 'Cenário E'));
do $$
declare
  rota record;
  numero_da_linha integer := 0;
begin
  for rota in
    select origem.codigo as origem, destino.codigo as destino
    from public.cd origem cross join public.cd destino
    where origem.codigo <> destino.codigo
    order by 1, 2
    limit 30
  loop
    numero_da_linha := numero_da_linha + 1;
    perform pg_temp.incluir_linha(pg_temp.id('sol_e'), numero_da_linha, rota.origem, rota.destino, 1);
  end loop;
end $$;

select pg_temp.garantir(
  (select count(*) = 30 from public.solicitacao_item where solicitacao_id = pg_temp.id('sol_e')),
  '30 linhas são aceitas'
);
select pg_temp.esperar_erro(
  format($f$ select pg_temp.incluir_linha(%L, 31, '83', '85', 1) $f$, pg_temp.id('sol_e')),
  'SOL_LIMITE_LINHAS'
);
select pg_temp.esperar_erro(
  format($f$ select pg_temp.incluir_linha(%L, 2, '1', '1', 1) $f$, pg_temp.id('sol_c')),
  '23514'
);

-- ---------------------------------------------------------------- RLS

select pg_temp.guardar('sol_f', pg_temp.criar_solicitacao(pg_temp.id('comercial_b'), 'Rascunho do comercial B'));

-- Comercial B: só as próprias.
select pg_temp.agir_como(pg_temp.id('comercial_b'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao where id = pg_temp.id('sol_a')),
  'comercial não lê solicitação de outro usuário'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao_item where solicitacao_id = pg_temp.id('sol_a')),
  'comercial não lê linhas de outro usuário'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.historico where registro_id = pg_temp.id('sol_a')::text),
  'comercial não lê histórico de outro usuário'
);
select pg_temp.garantir(
  (select count(*) = 1 from public.solicitacao where id = pg_temp.id('sol_f')),
  'comercial lê o próprio rascunho'
);
select pg_temp.garantir((select count(*) = 0 from public.lote), 'comercial sem linhas em lote não vê lotes');
select pg_temp.esperar_erro(
  $$ insert into public.solicitacao (titulo, criado_por) values ('x', auth.uid()) $$,
  '42501'
);
reset role;

-- Comercial A: vê as próprias, com linhas, resumo, lote e histórico.
select pg_temp.agir_como(pg_temp.id('comercial_a'));
set local role authenticated;
select pg_temp.garantir(
  (select quantidade_de_linhas = 2 and quantidade_de_linhas_finalizadas = 2 and valor_total = 90.00
   from public.solicitacao_resumo where id = pg_temp.id('sol_a')),
  'resumo traz progresso e valor total'
);
select pg_temp.garantir(
  (select dias_em_aberto = 0 from public.solicitacao_resumo where id = pg_temp.id('sol_c')),
  'resumo traz dias em aberto das enviadas'
);
select pg_temp.garantir(
  (select dias_em_aberto is null from public.solicitacao_resumo where id = pg_temp.id('sol_a')),
  'concluída não conta dias em aberto'
);
select pg_temp.garantir(
  (select count(*) = 2 from public.solicitacao_item_detalhado where solicitacao_id = pg_temp.id('sol_a')),
  'solicitante lê as linhas detalhadas'
);
select pg_temp.garantir(
  (select lote_numero is not null from public.solicitacao_item_detalhado where id = pg_temp.id('linha_a1')),
  'solicitante vê o lote da própria linha'
);
select pg_temp.garantir(
  (select count(*) > 0 from public.historico
   where tabela = 'solicitacao_item' and coalesce(depois, antes) ->> 'solicitacao_id' = pg_temp.id('sol_a')::text),
  'solicitante lê o histórico das próprias linhas'
);
select pg_temp.esperar_erro($$ select count(*) from public.numeracao $$, '42501');
reset role;

-- Operação: vê enviadas, nunca rascunho.
select pg_temp.agir_como(pg_temp.id('operador'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 1 from public.solicitacao where id = pg_temp.id('sol_a')),
  'operação lê solicitação enviada'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao where id = pg_temp.id('sol_f')),
  'operação não lê rascunho'
);
select pg_temp.garantir(
  (select count(*) >= 1 from public.lote where id = pg_temp.id('lote_a')),
  'operação lê os lotes'
);
reset role;

-- Planejamento: vê todas as enviadas, não o rascunho dos outros.
select pg_temp.agir_como(pg_temp.id('planejador'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 1 from public.solicitacao where id = pg_temp.id('sol_b')),
  'planejamento lê solicitação de outro usuário'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao where id = pg_temp.id('sol_f')),
  'planejamento não lê rascunho de outro usuário'
);
reset role;

select pg_temp.agir_como(null);

-- ---------------------------------------------------------------- fim

-- O SQL editor só mostra o resultado do último SELECT: esta linha só aparece
-- se nenhum teste falhou (uma falha interrompe o script com erro).
select 'TODOS OS TESTES DA 0002 PASSARAM' as resultado;

rollback;
