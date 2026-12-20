-- =============================================================================
-- Testes da 0009_telas_da_operacao.sql: rodar no SQL editor do Lovable Cloud,
-- DEPOIS da 0008. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0009 PASSARAM".
-- =============================================================================

begin;

-- 0015: rota sem cadastro = linha recusada. Habilita todas as rotas entre os CDs
-- que existem agora (o rollback desfaz). Sem a 0015 aplicada, não faz nada.
do $$
begin
  if to_regclass('public.rota') is not null then
    insert into public.rota (origem_cd, destino_cd, esta_habilitada, sla_em_dias_uteis)
    select origem.codigo, destino.codigo, true, 2
    from public.cd origem cross join public.cd destino
    where origem.codigo <> destino.codigo
    on conflict (origem_cd, destino_cd) do update
    set esta_habilitada = true, sla_em_dias_uteis = coalesce(public.rota.sla_em_dias_uteis, 2);
  end if;
end $$;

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

create function pg_temp.guardar(nome text, valor text)
returns void language sql as $$
  select set_config('teste.' || nome, valor, true);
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

create function pg_temp.criar_conta(email text, nome text, perfil public.perfil_usuario)
returns uuid language plpgsql as $$
declare
  novo_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (novo_id, email, jsonb_build_object('nome', nome));
  update public.usuario set perfil = criar_conta.perfil where id = novo_id;
  return novo_id;
end $$;

create function pg_temp.produto(codigo integer, fornecedor text, cmv numeric, conservacao text default 'AMBIENTE')
returns void language sql as $$
  insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao)
  values (codigo, 'PRODUTO DE TESTE ' || codigo, 'ATIVO', cmv, fornecedor, conservacao);
$$;

create function pg_temp.item(produto integer, quantidade integer)
returns jsonb language sql as $$
  select jsonb_build_object('produto_codigo', produto, 'origem', '1', 'destino', '62', 'quantidade_solicitada', quantidade);
$$;

-- Cria, inclui as linhas e envia, como o comercial. Devolve o id.
create function pg_temp.solicitacao_enviada(titulo text, itens jsonb)
returns uuid language plpgsql as $$
declare
  novo_id uuid;
  resultado jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id('comercial'));
  set local role authenticated;
  novo_id := public.criar_solicitacao(titulo);
  resultado := public.salvar_itens(novo_id, itens);
  if not (resultado ->> 'ok')::boolean then
    raise exception 'TESTE FALHOU: salvar_itens recusou: %', resultado;
  end if;
  perform public.enviar_solicitacao(novo_id);
  reset role;
  return novo_id;
end $$;

create function pg_temp.linha(id_da_solicitacao uuid, numero_da_linha integer)
returns uuid language sql as $$
  select id from public.solicitacao_item where solicitacao_id = id_da_solicitacao and linha = numero_da_linha;
$$;

create function pg_temp.status_da_linha(id_da_linha uuid)
returns text language sql as $$
  select status::text from public.solicitacao_item where id = id_da_linha;
$$;

create function pg_temp.hoje()
returns text language sql as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD');
$$;

create function pg_temp.resultado(id_da_linha uuid, quantidade integer, motivo text default null, data text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'item_id', id_da_linha, 'quantidade_executada', quantidade,
    'motivo', motivo, 'executado_em', coalesce(data, pg_temp.hoje())
  );
$$;

create function pg_temp.filtro(fornecedor text)
returns jsonb language sql as $$
  select jsonb_build_object('fornecedor', jsonb_build_array(fornecedor));
$$;

-- Executa como a operação.
create function pg_temp.como_operacao(comando text)
returns jsonb language plpgsql as $$
declare
  resposta jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id('operacao'));
  set local role authenticated;
  execute comando into resposta;
  reset role;
  return resposta;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.esperar_erro_como_operacao(comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id('operacao'));
  set local role authenticated;
  perform pg_temp.esperar_erro(comando, codigo_esperado);
  reset role;
end $$;

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t9@4bio.com.br', 'Comercial T9', 'comercial')::text);
select pg_temp.guardar('outro_comercial', pg_temp.criar_conta('outro.t9@4bio.com.br', 'Outro T9', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t9@4bio.com.br', 'Operacao T9', 'operacao')::text);

select pg_temp.produto(999999901, 'FORNECEDOR T9', 1000000);
select pg_temp.produto(999999902, 'FORNECEDOR T9', 1000000);
select pg_temp.produto(999999903, 'FORNECEDOR T9', null);

select pg_temp.guardar('sol', pg_temp.solicitacao_enviada('T9 operação', jsonb_build_array(
  pg_temp.item(999999901, 2), pg_temp.item(999999902, 4), pg_temp.item(999999903, 1)))::text);

-- ---------------------------------------------------------------- regras puras

select pg_temp.garantir(public.calcular_linha_esta_disponivel_para_a_operacao('pendente', null, 'enviada'), 'pendente sem lote de enviada: disponível');
select pg_temp.garantir(public.calcular_linha_esta_disponivel_para_a_operacao('pendente', null, 'em_execucao'), 'pendente sem lote de em execução: disponível');
select pg_temp.garantir(not public.calcular_linha_esta_disponivel_para_a_operacao('pendente', null, 'inativa'), 'de solicitação inativa: indisponível');
select pg_temp.garantir(not public.calcular_linha_esta_disponivel_para_a_operacao('pendente', gen_random_uuid(), 'enviada'), 'em lote: indisponível');
select pg_temp.garantir(not public.calcular_linha_esta_disponivel_para_a_operacao('transferido', null, 'em_execucao'), 'com resultado: indisponível');
select pg_temp.garantir(public.calcular_lote_pode_ser_cancelado('aberto', false), 'lote aberto sem resultado: pode cancelar');
select pg_temp.garantir(not public.calcular_lote_pode_ser_cancelado('aberto', true), 'lote aberto com resultado: não cancela');
select pg_temp.garantir(not public.calcular_lote_pode_ser_cancelado('importado', false), 'lote importado: não cancela');
select pg_temp.garantir(public.calcular_lote_pode_ser_fechado('importado'), 'lote importado: pode fechar');
select pg_temp.garantir(not public.calcular_lote_pode_ser_fechado('aberto'), 'lote aberto: não fecha');

-- ---------------------------------------------------------------- linha disponível e indicadores

select pg_temp.agir_como(pg_temp.id('operacao'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 3 and bool_and(solicitante_nome = 'Comercial T9') and bool_and(origem_nome is not null)
   from public.linha_disponivel_da_operacao where solicitacao_id = pg_temp.id('sol')),
  'operação vê as 3 linhas disponíveis, com o nome do solicitante e dos CDs'
);
select pg_temp.garantir(
  (select valor = 2000000 and possui_cmv from public.linha_disponivel_da_operacao
   where solicitacao_id = pg_temp.id('sol') and linha = 1)
  and (select not possui_cmv from public.linha_disponivel_da_operacao
       where solicitacao_id = pg_temp.id('sol') and linha = 3),
  'valor = quantidade × CMV; linha sem CMV marcada'
);
select pg_temp.garantir(
  (select linhas_pendentes >= 3 and valor_pendente >= 6000000 from public.indicadores_da_operacao),
  'indicadores somam as linhas disponíveis'
);
select pg_temp.garantir((select count(*) = 1 from public.indicadores_da_operacao), 'indicadores: sempre uma linha');
reset role;

-- Outro comercial não vê as linhas de quem não é ele.
select pg_temp.agir_como(pg_temp.id('outro_comercial'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 0 from public.linha_disponivel_da_operacao where solicitacao_id = pg_temp.id('sol')),
  'RLS: comercial não vê linhas de outro solicitante'
);
reset role;

-- ---------------------------------------------------------------- lotes e execuções

select pg_temp.guardar('criacao', pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T9')))::text);
select pg_temp.guardar('lote_a', (current_setting('teste.criacao')::jsonb -> 'lotes' -> 0 ->> 'id'));  -- linha 1 (2 mi)
select pg_temp.guardar('lote_b', (current_setting('teste.criacao')::jsonb -> 'lotes' -> 1 ->> 'id'));  -- linha 2 (4 mi)

select pg_temp.agir_como(pg_temp.id('operacao'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 1 from public.linha_disponivel_da_operacao where solicitacao_id = pg_temp.id('sol')),
  'linhas em lote saem da lista disponível (fica só a sem CMV)'
);
select pg_temp.garantir(
  (select pode_ser_cancelado and not pode_ser_fechado and quantidade_de_linhas_com_resultado = 0
     and criado_por_nome = 'Operacao T9' and origem_nome is not null
   from public.lote_resumo where id = pg_temp.id('lote_a')),
  'lote_resumo: lote novo pode ser cancelado, não fechado'
);
reset role;

select pg_temp.guardar('exe', (pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'a.xlsx', 'execucoes/2026/12/a.xlsx', %L) $$,
  pg_temp.id('lote_a'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('sol'), 1), 2)))) ->> 'execucao_id'));

select pg_temp.agir_como(pg_temp.id('operacao'));
set local role authenticated;
select pg_temp.garantir(
  (select not pode_ser_cancelado and pode_ser_fechado and quantidade_de_linhas_com_resultado = 1 and status = 'importado'
   from public.lote_resumo where id = pg_temp.id('lote_a')),
  'lote_resumo: importado pode ser fechado e não cancelado'
);
select pg_temp.garantir(
  (select pode_ser_desfeita and lote_numero like 'LOT-%' and criado_por_nome = 'Operacao T9'
   from public.execucao_resumo where id = pg_temp.id('exe')),
  'execucao_resumo: execução em conferência, a última do lote, pode ser desfeita'
);
reset role;

-- Cancelar lote com resultado: mensagem da 0008 preservada.
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.cancelar_lote(%L) $$, pg_temp.id('lote_a')), 'LOTE_NAO_PODE_SER_CANCELADO');
select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.fechar_lote(%L) $$, pg_temp.id('lote_b')), 'LOTE_NAO_PODE_SER_FECHADO');

select pg_temp.como_operacao(format($$ select public.fechar_lote(%L) $$, pg_temp.id('lote_a')));
select pg_temp.agir_como(pg_temp.id('operacao'));
set local role authenticated;
select pg_temp.garantir(
  (select not pode_ser_desfeita and status = 'fechada' from public.execucao_resumo where id = pg_temp.id('exe')),
  'execução fechada não pode ser desfeita'
);
select pg_temp.garantir(
  (select not pode_ser_cancelado and not pode_ser_fechado and status = 'fechado'
   from public.lote_resumo where id = pg_temp.id('lote_a')),
  'lote fechado: nem cancela nem fecha'
);
reset role;
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'Tarde') $$, pg_temp.id('exe')), 'EXE_NAO_PODE_SER_DESFEITA');

select 'TODOS OS TESTES DA 0009 PASSARAM' as resultado;

rollback;
