-- =============================================================================
-- Testes da 0013 (relatórios por e-mail). Rodar no SQL editor do Cloud depois
-- de aplicar a 0013. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0013 PASSARAM".
--
-- Os números são conferidos com o filtro dos CDs de teste T13A e T13B, para não
-- depender dos dados reais do banco.
--   A (T13A → T13B): linha 1 transferida pela tela (4 × 10), linha 2 pendente (3 × 20).
--   B (T13C → T13D): fora do filtro.
--   C (T13A → T13B): linha num lote aberto (6 × 5).
--   D (T13B → T13A): linha não realizada pela tela (5 × 20) → concluída com pendências.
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
  select set_config('teste.' || nome, coalesce(valor, ''), true);
$$;

create function pg_temp.texto(nome text)
returns text language sql as $$
  select current_setting('teste.' || nome);
$$;

create function pg_temp.id(nome text)
returns uuid language sql as $$
  select nullif(current_setting('teste.' || nome), '')::uuid;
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

create function pg_temp.como(quem text, comando text)
returns jsonb language plpgsql as $$
declare
  resposta jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  execute comando into resposta;
  reset role;
  return resposta;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.executar_como(quem text, comando text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  execute comando;
  reset role;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.esperar_erro_como(quem text, comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  perform pg_temp.esperar_erro(comando, codigo_esperado);
  reset role;
end $$;

create function pg_temp.item(produto integer, origem text, destino text, quantidade integer)
returns jsonb language sql as $$
  select jsonb_build_object('produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', quantidade);
$$;

create function pg_temp.enviar(titulo text, itens jsonb)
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

create function pg_temp.resultado(id_da_linha uuid, quantidade integer, motivo text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'item_id', id_da_linha, 'quantidade_executada', quantidade, 'motivo', motivo,
    'executado_em', to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD')
  );
$$;

-- Bloco do tipo pedido, dentro dos dados guardados em "nome".
create function pg_temp.bloco(nome text, tipo text)
returns jsonb language sql as $$
  select bloco from jsonb_array_elements(pg_temp.texto(nome)::jsonb -> 'blocos') bloco
  where bloco ->> 'tipo' = tipo;
$$;

create function pg_temp.solicitacao_do_bloco(nome text, tipo text, numero text)
returns jsonb language sql as $$
  select solicitacao from jsonb_array_elements(pg_temp.bloco(nome, tipo) -> 'solicitacoes') solicitacao
  where solicitacao ->> 'numero' = numero;
$$;

create function pg_temp.numero(id_da_solicitacao uuid)
returns text language sql as $$
  select numero from public.solicitacao where id = id_da_solicitacao;
$$;

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t13@4bio.com.br', 'Admin T13', 'admin')::text);
select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t13@4bio.com.br', 'Comercial T13', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t13@4bio.com.br', 'Operacao T13', 'operacao')::text);

insert into public.cd (codigo, nome, uf) values
  ('T13A', 'CD TESTE A', 'SP'), ('T13B', 'CD TESTE B', 'SP'),
  ('T13C', 'CD TESTE C', 'RJ'), ('T13D', 'CD TESTE D', 'RJ');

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

insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao) values
  (999999131, 'PRODUTO T13 UM', 'ATIVO', 10, 'FORNECEDOR T13', 'AMBIENTE'),
  (999999132, 'PRODUTO T13 DOIS', 'ATIVO', 20, 'FORNECEDOR T13', 'AMBIENTE'),
  (999999133, 'PRODUTO T13 LOTE', 'ATIVO', 5, 'FORNECEDOR T13 LOTE', 'AMBIENTE');

select pg_temp.guardar('sol_a', pg_temp.enviar('T13 A', jsonb_build_array(
  pg_temp.item(999999131, 'T13A', 'T13B', 4), pg_temp.item(999999132, 'T13A', 'T13B', 3)))::text);
select pg_temp.guardar('sol_b', pg_temp.enviar('T13 B', jsonb_build_array(
  pg_temp.item(999999131, 'T13C', 'T13D', 2)))::text);
select pg_temp.guardar('sol_c', pg_temp.enviar('T13 C', jsonb_build_array(
  pg_temp.item(999999133, 'T13A', 'T13B', 6)))::text);
select pg_temp.guardar('sol_d', pg_temp.enviar('T13 D', jsonb_build_array(
  pg_temp.item(999999132, 'T13B', 'T13A', 5)))::text);

select pg_temp.como('operacao', format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  jsonb_build_array(
    pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_a'), 1), 4),
    pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_d'), 1), 0, 'Sem estoque no CD'))));
select pg_temp.como('operacao', $$ select public.criar_lotes('T13A', 'T13B',
  '{"fornecedor": ["FORNECEDOR T13 LOTE"]}'::jsonb, 1000000) $$);

-- ---------------------------------------------------------------- salvar (validações)

select pg_temp.esperar_erro_como('comercial',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '07:00', '{resumo_em_numeros}', '{}', true) $$,
  'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, '  ', '{a@4bio.com.br}', '{1}', '07:00', '{resumo_em_numeros}', '{}', true) $$,
  'REL_NOME_OBRIGATORIO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{}', '{1}', '07:00', '{resumo_em_numeros}', '{}', true) $$,
  'REL_SEM_DESTINATARIOS');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{nao-e-email}', '{1}', '07:00', '{resumo_em_numeros}', '{}', true) $$,
  'CONFIG_EMAIL_INVALIDO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{7}', '07:00', '{resumo_em_numeros}', '{}', true) $$,
  'REL_DIAS_INVALIDOS');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '25:00', '{resumo_em_numeros}', '{}', true) $$,
  'REL_HORARIO_INVALIDO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '07:00', '{}', '{}', true) $$,
  'REL_SEM_BLOCOS');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '07:00', '{resumo_em_numeros,resumo_em_numeros}', '{}', true) $$,
  'REL_BLOCO_INVALIDO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '07:00', '{bloco_que_nao_existe}', '{}', true) $$,
  'REL_BLOCO_INVALIDO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_relatorio(null, 'X', '{a@4bio.com.br}', '{1}', '07:00', '{resumo_em_numeros}', '{NAO-EXISTE}', true) $$,
  'CD_INEXISTENTE');

-- ---------------------------------------------------------------- salvar

select pg_temp.guardar('relatorio', pg_temp.como('admin', $$ select to_jsonb(public.salvar_relatorio(
  null, ' Diário T13 ', '{ Diretoria@4bio.com.br , diretoria@4bio.com.br, ops@4bio.com.br}', '{5,1,1,3}', '07:30',
  '{resumo_em_numeros,solicitacoes_em_aberto,solicitacoes_enviadas_no_periodo,solicitacoes_processadas_no_periodo,status_na_fila,lotes_abertos,linhas_nao_realizadas,solicitacoes_mais_antigas}',
  '{T13B,T13A,T13A}', true)) $$) #>> '{}');

select pg_temp.garantir(
  (select nome = 'Diário T13'
     and destinatarios = '{diretoria@4bio.com.br,ops@4bio.com.br}'
     and dias_da_semana = '{1,3,5}'
     and horario = '07:30'
     and cds = '{T13A,T13B}'
     and ultimo_envio_em is null
   from public.relatorio where id = pg_temp.id('relatorio')),
  'salvo normalizado (nome, e-mails, dias, CDs sem repetidos)'
);

-- ---------------------------------------------------------------- dados (prévia)

select pg_temp.guardar('dados', pg_temp.como('admin', format(
  $$ select public.calcular_previa_do_relatorio(%L, 'Diário T13', blocos, cds) from public.relatorio where id = %L $$,
  pg_temp.id('relatorio'), pg_temp.id('relatorio')))::text);

select pg_temp.garantir(
  (select array_agg(bloco ->> 'tipo' order by posicao)
   from jsonb_array_elements(pg_temp.texto('dados')::jsonb -> 'blocos') with ordinality as lista(bloco, posicao))
  = (select blocos from public.relatorio where id = pg_temp.id('relatorio')),
  'blocos na ordem escolhida'
);
select pg_temp.garantir(
  pg_temp.texto('dados')::jsonb -> 'cds' = '[{"codigo": "T13A", "nome": "CD TESTE A"}, {"codigo": "T13B", "nome": "CD TESTE B"}]'
  and (pg_temp.texto('dados')::jsonb ->> 'e_teste')::boolean,
  'cabeçalho: CDs do filtro e marca de teste'
);

select pg_temp.garantir(
  pg_temp.bloco('dados', 'resumo_em_numeros') @> '{
    "solicitacoes_em_aberto": 2, "linhas_pendentes": 1, "valor_pendente": 60,
    "lotes_abertos": 1, "lotes_em_conferencia": 0,
    "solicitacoes_enviadas_no_periodo": 3, "linhas_processadas_no_periodo": 2,
    "valor_transferido_no_periodo": 40}'
  and pg_temp.bloco('dados', 'resumo_em_numeros') -> 'mais_antiga' ->> 'dias_em_aberto' = '0',
  'resumo: 2 em aberto (A e C), 1 pendente (3 × 20), 1 lote, 3 enviadas, 2 processadas (R$ 40)'
);
select pg_temp.garantir(
  jsonb_array_length(pg_temp.bloco('dados', 'solicitacoes_em_aberto') -> 'solicitacoes') = 2
  and jsonb_array_length(pg_temp.bloco('dados', 'solicitacoes_em_aberto') -> 'linhas') = 3,
  'em aberto: A e C, 3 linhas (B fica fora do filtro, D está concluída)'
);
select pg_temp.garantir(
  pg_temp.solicitacao_do_bloco('dados', 'status_na_fila', pg_temp.numero(pg_temp.id('sol_a')))
    @> '{"pendentes": 1, "transferidas": 1, "em_lote": 0, "linhas": 2}'
  and pg_temp.solicitacao_do_bloco('dados', 'status_na_fila', pg_temp.numero(pg_temp.id('sol_c')))
    @> '{"em_lote": 1, "pendentes": 0}',
  'status na fila: A com 1 pendente e 1 transferida; C com 1 linha em lote'
);
select pg_temp.garantir(
  jsonb_array_length(pg_temp.bloco('dados', 'solicitacoes_enviadas_no_periodo') -> 'solicitacoes') = 3,
  'enviadas no período: A, C e D'
);
select pg_temp.garantir(
  jsonb_array_length(pg_temp.bloco('dados', 'solicitacoes_processadas_no_periodo') -> 'linhas') = 2
  and pg_temp.solicitacao_do_bloco('dados', 'solicitacoes_processadas_no_periodo', pg_temp.numero(pg_temp.id('sol_d')))
    @> '{"nao_realizadas": 1, "valor_executado": 0}',
  'processadas no período: a linha 1 de A e a de D (não realizada)'
);
select pg_temp.garantir(
  pg_temp.bloco('dados', 'linhas_nao_realizadas') -> 'linhas' -> 0 @> '{"motivo": "Sem estoque no CD", "produto_codigo": 999999132}'
  and jsonb_array_length(pg_temp.bloco('dados', 'linhas_nao_realizadas') -> 'linhas') = 1,
  'não realizadas: a linha de D, com o motivo'
);
select pg_temp.garantir(
  jsonb_array_length(pg_temp.bloco('dados', 'lotes_abertos') -> 'lotes') = 1
  and pg_temp.bloco('dados', 'lotes_abertos') -> 'lotes' -> 0 @> '{"linhas": 1, "linhas_com_resultado": 0, "origem_codigo": "T13A"}'
  and jsonb_array_length(pg_temp.bloco('dados', 'lotes_abertos') -> 'linhas') = 1,
  'lotes abertos: o lote de C, com a linha dele'
);
select pg_temp.garantir(
  jsonb_array_length(pg_temp.bloco('dados', 'solicitacoes_mais_antigas') -> 'solicitacoes') = 2,
  'mais antigas: as em aberto (até 10)'
);
select pg_temp.garantir(
  pg_temp.bloco('dados', 'solicitacoes_em_aberto') -> 'linhas' -> 0 ?& array[
    'solicitacao_numero', 'produto_codigo', 'produto_descricao', 'origem_nome', 'destino_nome',
    'quantidade_solicitada', 'valor', 'status', 'lote_numero'],
  'linha aberta por produto (para o Excel)'
);

-- ---------------------------------------------------------------- agenda

-- 2026-12-21 é segunda-feira. O relatório sai seg, qua e sex, a partir das 07:30.
select pg_temp.garantir(
  (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-21 07:35-03') from public.relatorio where id = pg_temp.id('relatorio'))
  and not (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-21 07:25-03') from public.relatorio where id = pg_temp.id('relatorio'))
  and not (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-22 09:00-03') from public.relatorio where id = pg_temp.id('relatorio')),
  'na hora: segunda depois das 07:30; antes do horário ou na terça, não'
);
-- 10:30 UTC de segunda = 07:30 em Brasília.
select pg_temp.garantir(
  (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-21 10:30+00') from public.relatorio where id = pg_temp.id('relatorio')),
  'horário conferido em Brasília'
);
update public.relatorio set ultimo_envio_em = '2026-12-21 07:31-03' where id = pg_temp.id('relatorio');
select pg_temp.garantir(
  not (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-21 18:00-03') from public.relatorio where id = pg_temp.id('relatorio'))
  and (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-23 07:30-03') from public.relatorio where id = pg_temp.id('relatorio')),
  'uma vez por dia: já saiu na segunda; na quarta sai de novo'
);
update public.relatorio set esta_ativo = false where id = pg_temp.id('relatorio');
select pg_temp.garantir(
  not (select public.calcular_relatorio_esta_na_hora(relatorio, '2026-12-23 07:30-03') from public.relatorio where id = pg_temp.id('relatorio')),
  'desligado não sai'
);
select pg_temp.garantir(
  public.calcular_inicio_do_periodo_do_relatorio(null, '2026-12-21 10:00-03') = '2026-12-20 10:00-03'
  and public.calcular_inicio_do_periodo_do_relatorio('2026-12-18 07:30-03', '2026-12-21 07:30-03') = '2026-12-18 07:30-03',
  'período: 24 horas no primeiro envio; depois, desde o último'
);

-- ---------------------------------------------------------------- rodada agendada

-- Todos os dias, a partir da meia-noite: está na hora agora.
update public.relatorio
set esta_ativo = true, dias_da_semana = '{0,1,2,3,4,5,6}', horario = '00:00', ultimo_envio_em = null
where id = pg_temp.id('relatorio');

select pg_temp.guardar('rodada', array_to_string(public.enfileirar_relatorios_devidos(), ','));
select pg_temp.garantir(
  exists (
    select 1 from public.fila_email
    where id = any (string_to_array(pg_temp.texto('rodada'), ',')::uuid[])
      and evento = 'relatorio'
      and destinatarios = '{diretoria@4bio.com.br,ops@4bio.com.br}'
      and payload ->> 'nome' = 'Diário T13'
      and not (payload ->> 'e_teste')::boolean
      and jsonb_array_length(payload -> 'blocos') = 8
  )
  and (select ultimo_envio_em = now() from public.relatorio where id = pg_temp.id('relatorio')),
  'rodada: enfileira o relatório na hora e marca o envio'
);
select pg_temp.guardar('segunda_rodada', array_to_string(public.enfileirar_relatorios_devidos(), ','));
select pg_temp.garantir(
  not exists (
    select 1 from public.fila_email
    where id = any (string_to_array(pg_temp.texto('segunda_rodada'), ',')::uuid[])
      and payload ->> 'nome' = 'Diário T13'
  ),
  'segunda rodada no mesmo dia não manda de novo'
);

-- ---------------------------------------------------------------- enviar agora (teste)

select pg_temp.guardar('teste', pg_temp.como('admin', format(
  $$ select public.enviar_relatorio_agora(%L) $$, pg_temp.id('relatorio')))::text);
select pg_temp.garantir(
  (select (payload ->> 'e_teste')::boolean and evento = 'relatorio' from public.fila_email
   where id = (pg_temp.texto('teste')::jsonb ->> 'fila_email_id')::uuid)
  and (select ultimo_envio_em = now() from public.relatorio where id = pg_temp.id('relatorio')),
  'enviar agora: e-mail de teste, sem mexer no último envio'
);
select pg_temp.esperar_erro_como('comercial',
  format($$ select public.enviar_relatorio_agora(%L) $$, pg_temp.id('relatorio')), 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como('comercial',
  $$ select public.calcular_previa_do_relatorio(null, 'X', '{resumo_em_numeros}', '{}') $$, 'AUTH_SEM_PERMISSAO');

-- ---------------------------------------------------------------- RLS e grants

select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.garantir((select count(*) = 0 from public.relatorio), 'comercial não lê os relatórios');
reset role;

select pg_temp.garantir(
  not has_table_privilege('authenticated', 'public.linha_do_relatorio', 'select')
  and not has_table_privilege('anon', 'public.relatorio', 'select')
  and not has_table_privilege('authenticated', 'public.relatorio', 'insert')
  and not has_function_privilege('authenticated', 'public.enfileirar_relatorios_devidos()', 'execute')
  and has_function_privilege('service_role', 'public.enfileirar_relatorios_devidos()', 'execute')
  and not has_function_privilege('authenticated',
    'public.calcular_dados_do_relatorio(text, text[], text[], timestamptz, timestamptz, boolean)', 'execute'),
  'grants: base e funções internas fechadas; rodada só pela service role'
);

-- ---------------------------------------------------------------- excluir

select pg_temp.executar_como('admin', format($$ select public.excluir_relatorio(%L) $$, pg_temp.id('relatorio')));
select pg_temp.garantir(
  not exists (select 1 from public.relatorio where id = pg_temp.id('relatorio'))
  and exists (select 1 from public.historico where tabela = 'relatorio' and registro_id = pg_temp.texto('relatorio') and acao = 'exclusao'),
  'excluído, com o registro no histórico'
);
select pg_temp.esperar_erro_como('admin',
  format($$ select public.excluir_relatorio(%L) $$, pg_temp.id('relatorio')), 'REL_NAO_ENCONTRADO');

select 'TODOS OS TESTES DA 0013 PASSARAM' as resultado;

rollback;
