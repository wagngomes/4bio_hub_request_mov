-- =============================================================================
-- Testes da 0008_rpc_operacao.sql: rodar no SQL editor do Lovable Cloud,
-- DEPOIS da 0007. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0008 PASSARAM".
--
-- Cada cenário do motor usa um fornecedor próprio (filtro "fornecedor"), para
-- não misturar com linhas reais da rota 1 → 62. Valores de CMV fictícios.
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

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t8@4bio.com.br', 'Comercial T8', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t8@4bio.com.br', 'Operacao T8', 'operacao')::text);

update public.config_notificacao set esta_ativo = true
where evento in ('solicitacao_concluida', 'linha_nao_realizada');

-- Teto de 5 mi; linha de "2 mi" = 2 unidades × 1.000.000.
select pg_temp.produto(999999801, 'FORNECEDOR T8 S1', 1000000);
select pg_temp.produto(999999802, 'FORNECEDOR T8 S1', 1000000);
select pg_temp.produto(999999803, 'FORNECEDOR T8 S1', 1000000);
select pg_temp.produto(999999811, 'FORNECEDOR T8 S2', 1000000);
select pg_temp.produto(999999812, 'FORNECEDOR T8 S2', 1000000);
select pg_temp.produto(999999813, 'FORNECEDOR T8 S2', 1000000);
select pg_temp.produto(999999821, 'FORNECEDOR T8 S3', 1000000);
select pg_temp.produto(999999831, 'FORNECEDOR T8 S4', null);
select pg_temp.produto(999999832, 'FORNECEDOR T8 S4', 1000000);
select pg_temp.produto(999999841, 'FORNECEDOR T8 S5', 1000000, 'REFRIGERADO');
select pg_temp.produto(999999842, 'FORNECEDOR T8 S5', 1000000, 'AMBIENTE');
select pg_temp.produto(999999861, 'FORNECEDOR T8 S7', 1000000);
select pg_temp.produto(999999862, 'FORNECEDOR T8 S7', 1000000);

select pg_temp.guardar('s1', pg_temp.solicitacao_enviada('T8 cenário 1', jsonb_build_array(
  pg_temp.item(999999801, 2), pg_temp.item(999999802, 2), pg_temp.item(999999803, 2)))::text);
select pg_temp.guardar('s2', pg_temp.solicitacao_enviada('T8 cenário 2', jsonb_build_array(
  pg_temp.item(999999811, 4), pg_temp.item(999999812, 3), pg_temp.item(999999813, 1)))::text);
select pg_temp.guardar('s3', pg_temp.solicitacao_enviada('T8 cenário 3', jsonb_build_array(
  pg_temp.item(999999821, 7)))::text);
select pg_temp.guardar('s4', pg_temp.solicitacao_enviada('T8 cenário 4', jsonb_build_array(
  pg_temp.item(999999831, 1), pg_temp.item(999999832, 1)))::text);
select pg_temp.guardar('s5', pg_temp.solicitacao_enviada('T8 cenário 5', jsonb_build_array(
  pg_temp.item(999999841, 1), pg_temp.item(999999842, 1)))::text);
-- Cenário 7: Y é enviada antes de X (número menor), no mesmo instante (now()
-- é o mesmo dentro da transação).
select pg_temp.guardar('s7y', pg_temp.solicitacao_enviada('T8 cenário 7 Y', jsonb_build_array(
  pg_temp.item(999999862, 1)))::text);
select pg_temp.guardar('s7x', pg_temp.solicitacao_enviada('T8 cenário 7 X', jsonb_build_array(
  pg_temp.item(999999861, 1)))::text);

-- ---------------------------------------------------------------- permissões

select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.esperar_erro($$ select public.simular_lotes('1', '62', null, 5000000) $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro($$ select * from public.fechar_execucoes_pendentes() $$, '42501');
reset role;

select pg_temp.esperar_erro_como_operacao($$ select public.simular_lotes('1', '1', null, 5000000) $$, 'LOTE_CD_INVALIDO');
select pg_temp.esperar_erro_como_operacao($$ select public.simular_lotes('1', '62', null, 0) $$, 'LOTE_TETO_INVALIDO');
select pg_temp.esperar_erro_como_operacao($$ select public.simular_lotes('1', '62', '{"cor": ["azul"]}', 1) $$, 'LOTE_FILTROS_INVALIDOS');

-- ---------------------------------------------------------------- motor (cenários 1 a 7)

-- 1. Três linhas de 2 mi, teto 5 mi → L1 = linhas 1+2; L2 = linha 3.
select pg_temp.guardar('sim1', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S1')))::text);
select pg_temp.garantir(
  (select jsonb_array_length(r -> 'lotes') = 2
     and (r -> 'lotes' -> 0 ->> 'valor_total')::numeric = 4000000
     and (select array_agg((l ->> 'linha')::integer) from jsonb_array_elements(r -> 'lotes' -> 0 -> 'linhas') l) = array[1, 2]
     and (select array_agg((l ->> 'linha')::integer) from jsonb_array_elements(r -> 'lotes' -> 1 -> 'linhas') l) = array[3]
   from (select current_setting('teste.sim1')::jsonb r) x),
  'cenário 1: L1 = linhas 1+2, L2 = linha 3'
);

-- 2. 4 mi, 3 mi, 1 mi; teto 5 mi → L1 = 4+1; L2 = 3 (first-fit).
select pg_temp.guardar('sim2', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S2')))::text);
select pg_temp.garantir(
  (select jsonb_array_length(r -> 'lotes') = 2
     and (select array_agg((l ->> 'linha')::integer) from jsonb_array_elements(r -> 'lotes' -> 0 -> 'linhas') l) = array[1, 3]
     and (r -> 'lotes' -> 0 ->> 'valor_total')::numeric = 5000000
     and (select array_agg((l ->> 'linha')::integer) from jsonb_array_elements(r -> 'lotes' -> 1 -> 'linhas') l) = array[2]
   from (select current_setting('teste.sim2')::jsonb r) x),
  'cenário 2: first-fit, L1 = 4 mi + 1 mi, L2 = 3 mi'
);

-- 3. Linha de 7 mi, teto 5 mi → lote próprio + aviso.
select pg_temp.guardar('sim3', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S3')))::text);
select pg_temp.garantir(
  (select jsonb_array_length(r -> 'lotes') = 1
     and (r -> 'lotes' -> 0 ->> 'acima_do_teto')::boolean
     and r -> 'avisos' @> '[{"codigo": "LOTE_ACIMA_DO_TETO"}]'
   from (select current_setting('teste.sim3')::jsonb r) x),
  'cenário 3: linha acima do teto em lote próprio, com aviso'
);

-- 4. Linha sem CMV → fora dos lotes + aviso.
select pg_temp.guardar('sim4', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S4')))::text);
select pg_temp.garantir(
  (select jsonb_array_length(r -> 'lotes') = 1
     and jsonb_array_length(r -> 'sem_cmv') = 1
     and (r -> 'sem_cmv' -> 0 ->> 'produto_codigo')::integer = 999999831
     and r -> 'avisos' @> '[{"codigo": "LOTE_SEM_CMV"}]'
   from (select current_setting('teste.sim4')::jsonb r) x),
  'cenário 4: sem CMV fica fora, com aviso'
);

-- 5. Filtro refrigerado → só REFRIGERADO.
select pg_temp.guardar('sim5', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$,
  jsonb_build_object('fornecedor', jsonb_build_array('FORNECEDOR T8 S5'), 'conservacao', jsonb_build_array('REFRIGERADO'))))::text);
select pg_temp.garantir(
  (select (r ->> 'quantidade_de_linhas')::integer = 1
     and (r -> 'lotes' -> 0 -> 'linhas' -> 0 ->> 'produto_codigo')::integer = 999999841
   from (select current_setting('teste.sim5')::jsonb r) x),
  'cenário 5: filtro de conservação deixa só REFRIGERADO'
);

-- 7. Mesmo enviada_em → desempata pelo número (Y antes de X).
select pg_temp.guardar('sim7', pg_temp.como_operacao(format(
  $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S7')))::text);
select pg_temp.garantir(
  (select (r -> 'lotes' -> 0 -> 'linhas' -> 0 ->> 'produto_codigo')::integer = 999999862
     and (r -> 'lotes' -> 0 -> 'linhas' -> 1 ->> 'produto_codigo')::integer = 999999861
   from (select current_setting('teste.sim7')::jsonb r) x),
  'cenário 7: mesmo enviada_em, desempata pelo número da solicitação'
);

-- ---------------------------------------------------------------- criar lotes

select pg_temp.guardar('criacao1', pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S1')))::text);
select pg_temp.guardar('lote_s1_a', (current_setting('teste.criacao1')::jsonb -> 'lotes' -> 0 ->> 'id'));
select pg_temp.guardar('lote_s1_b', (current_setting('teste.criacao1')::jsonb -> 'lotes' -> 1 ->> 'id'));

select pg_temp.garantir(
  (select numero like 'LOT-%' and status = 'aberto' and quantidade_de_linhas = 2 and valor_total = 4000000
   from public.lote where id = pg_temp.id('lote_s1_a')),
  'criar_lotes: lote numerado, aberto, com linhas e valor'
);
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s1'), 1)) = 'em_processamento'
  and (select lote_id from public.solicitacao_item where id = pg_temp.linha(pg_temp.id('s1'), 1)) = pg_temp.id('lote_s1_a'),
  'criar_lotes: linhas em processamento, ligadas ao lote'
);
select pg_temp.garantir(
  (select status = 'em_execucao' from public.solicitacao where id = pg_temp.id('s1')),
  'criar_lotes: solicitação em execução'
);

-- 6. Linha já em lote não entra de novo.
select pg_temp.garantir(
  (select jsonb_array_length(public_r -> 'lotes') = 0
   from (select pg_temp.como_operacao(format(
     $$ select public.simular_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S1'))) public_r) x),
  'cenário 6: linhas já em lote não entram'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S1')), 'LOTE_SEM_LINHAS');

-- O solicitante não altera linha em lote.
select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.esperar_erro(format(
  $$ select public.remover_item(%L) $$, pg_temp.linha(pg_temp.id('s1'), 1)), 'SOL_LINHA_TRAVADA');
reset role;

-- ---------------------------------------------------------------- cancelar lote

select pg_temp.como_operacao(format($$ select '{}'::jsonb from public.cancelar_lote(%L) $$, pg_temp.id('lote_s1_b')));
select pg_temp.garantir(
  (select status = 'cancelado' and cancelado_em is not null from public.lote where id = pg_temp.id('lote_s1_b'))
  and pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s1'), 3)) = 'pendente'
  and (select lote_id is null from public.solicitacao_item where id = pg_temp.linha(pg_temp.id('s1'), 3)),
  'cancelar_lote: lote cancelado, linha volta a pendente sem lote'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.cancelar_lote(%L) $$, pg_temp.id('lote_s1_b')), 'LOTE_NAO_PODE_SER_CANCELADO');

-- ---------------------------------------------------------------- registrar execução (Excel)

-- Parcial sem motivo: a prévia aponta a linha 2; a gravação recusa tudo.
select pg_temp.guardar('previa', pg_temp.como_operacao(format(
  $$ select public.simular_execucao('excel', %L, %L) $$,
  pg_temp.id('lote_s1_a'),
  jsonb_build_array(
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2),
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 2), 1)
  )))::text);
select pg_temp.garantir(
  (select not (r ->> 'ok')::boolean
     and r -> 'erros' @> '[{"codigo": "EXE_MOTIVO_OBRIGATORIO", "indice": 2}]'
     and jsonb_array_length(r -> 'erros') = 1
     and (r -> 'resumo' ->> 'transferidas')::integer = 1
   from (select current_setting('teste.previa')::jsonb r) x),
  'simular_execucao: parcial sem motivo aponta o índice 2'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'lote.xlsx', 'execucoes/2026/12/x.xlsx', %L) $$,
  pg_temp.id('lote_s1_a'),
  jsonb_build_array(
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2),
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 2), 1)
  )), 'EXE_ITENS_INVALIDOS');
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s1'), 1)) = 'em_processamento',
  'registrar_execucao é tudo ou nada: a linha válida não foi gravada'
);

-- Outras validações.
select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, null, null, %L) $$,
  pg_temp.id('lote_s1_a'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2))),
  'EXE_ARQUIVO_INVALIDO');
select pg_temp.garantir(
  (select r -> 'erros' @> '[{"codigo": "EXE_DATA_INVALIDA"}]'
   from (select pg_temp.como_operacao(format($$ select public.simular_execucao('excel', %L, %L) $$,
     pg_temp.id('lote_s1_a'),
     jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2, null, '2999-01-01')))) r) x),
  'data no futuro é recusada'
);
select pg_temp.garantir(
  (select r -> 'erros' @> '[{"codigo": "EXE_QUANTIDADE_INVALIDA"}]'
   from (select pg_temp.como_operacao(format($$ select public.simular_execucao('excel', %L, %L) $$,
     pg_temp.id('lote_s1_a'),
     jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 3)))) r) x),
  'quantidade acima da solicitada é recusada'
);
select pg_temp.garantir(
  (select r -> 'erros' @> '[{"codigo": "EXE_LINHA_FORA_DO_LOTE"}]'
   from (select pg_temp.como_operacao(format($$ select public.simular_execucao('excel', %L, %L) $$,
     pg_temp.id('lote_s1_a'),
     jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 3), 2)))) r) x),
  'linha de fora do lote é recusada'
);
select pg_temp.garantir(
  (select r -> 'erros' @> '[{"codigo": "EXE_LINHA_DUPLICADA", "indice": 2}]'
   from (select pg_temp.como_operacao(format($$ select public.simular_execucao('excel', %L, %L) $$,
     pg_temp.id('lote_s1_a'),
     jsonb_build_array(
       pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2),
       pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2)))) r) x),
  'linha repetida no arquivo é recusada'
);

-- Gravação válida: transferido + parcial.
select pg_temp.guardar('exe_s1', pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'lote.xlsx', 'execucoes/2026/12/s1.xlsx', %L) $$,
  pg_temp.id('lote_s1_a'),
  jsonb_build_array(
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 1), 2),
    pg_temp.resultado(pg_temp.linha(pg_temp.id('s1'), 2), 1, 'Falta de estoque')
  )))::text);
select pg_temp.garantir(
  (select (r ->> 'numero') like 'EXE-%'
     and r -> 'resumo' = '{"transferidas": 1, "parciais": 1, "nao_realizadas": 0}'::jsonb
   from (select current_setting('teste.exe_s1')::jsonb r) x),
  'registrar_execucao: número EXE e resumo'
);
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s1'), 1)) = 'transferido'
  and pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s1'), 2)) = 'transferido_parcial'
  and (select status = 'importado' from public.lote where id = pg_temp.id('lote_s1_a'))
  and (select status = 'em_conferencia' from public.execucao
       where id = (current_setting('teste.exe_s1')::jsonb ->> 'execucao_id')::uuid),
  'linhas com resultado, lote importado, execução em conferência'
);
select pg_temp.garantir(
  (select status = 'em_execucao' from public.solicitacao where id = pg_temp.id('s1')),
  'resultado em conferência mantém a solicitação em execução'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.cancelar_lote(%L) $$, pg_temp.id('lote_s1_a')), 'LOTE_NAO_PODE_SER_CANCELADO');

-- ---------------------------------------------------------------- desfazer (só a última)

select pg_temp.guardar('criacao2', pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S2')))::text);
select pg_temp.guardar('lote_s2_a', (current_setting('teste.criacao2')::jsonb -> 'lotes' -> 0 ->> 'id'));  -- linhas 1 e 3
select pg_temp.guardar('lote_s2_b', (current_setting('teste.criacao2')::jsonb -> 'lotes' -> 1 ->> 'id'));  -- linha 2

select pg_temp.guardar('exe_a', (pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'a.xlsx', 'execucoes/2026/12/a.xlsx', %L) $$,
  pg_temp.id('lote_s2_a'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s2'), 1), 4)))) ->> 'execucao_id'));
select pg_temp.garantir(
  (select status = 'aberto' from public.lote where id = pg_temp.id('lote_s2_a')),
  'lote com linha ainda em processamento continua aberto'
);
-- A segunda execução nasce depois da primeira.
update public.execucao set created_at = created_at - interval '1 minute' where id = pg_temp.id('exe_a');
select pg_temp.guardar('exe_b', (pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'b.xlsx', 'execucoes/2026/12/b.xlsx', %L) $$,
  pg_temp.id('lote_s2_a'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s2'), 3), 1)))) ->> 'execucao_id'));

select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'Errado') $$, pg_temp.id('exe_a')), 'EXE_NAO_E_A_ULTIMA');
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, ' ') $$, pg_temp.id('exe_b')), 'EXE_MOTIVO_DO_ESTORNO_OBRIGATORIO');
select pg_temp.como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'Arquivo errado') $$, pg_temp.id('exe_b')));
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s2'), 3)) = 'em_processamento'
  and (select quantidade_executada is null and execucao_id is null
       from public.solicitacao_item where id = pg_temp.linha(pg_temp.id('s2'), 3))
  and (select status = 'estornada' and motivo_estorno = 'Arquivo errado' from public.execucao where id = pg_temp.id('exe_b'))
  and (select status = 'aberto' from public.lote where id = pg_temp.id('lote_s2_a'))
  and pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s2'), 1)) = 'transferido',
  'desfazer: linha volta a em processamento, execução estornada, lote aberto, a outra execução intacta'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'De novo') $$, pg_temp.id('exe_b')), 'EXE_NAO_PODE_SER_DESFEITA');

-- Reimporta corrigido.
select pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'c.xlsx', 'execucoes/2026/12/c.xlsx', %L) $$,
  pg_temp.id('lote_s2_a'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s2'), 3), 1))));

-- ---------------------------------------------------------------- fechamento e e-mails

select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.fechar_lote(%L) $$, pg_temp.id('lote_s2_b')), 'LOTE_NAO_PODE_SER_FECHADO');

select pg_temp.garantir(
  not exists (select 1 from public.fila_email
              where evento in ('solicitacao_concluida', 'linha_nao_realizada')
                and payload ->> 'solicitacao_id' = pg_temp.id('s2')::text),
  'nenhum e-mail de retorno antes do fechamento'
);

-- Lote B: linha 2 não realizada, fecha → e-mail "linha não realizada" (a
-- solicitação ainda tem linhas em conferência no lote A).
select pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'd.xlsx', 'execucoes/2026/12/d.xlsx', %L) $$,
  pg_temp.id('lote_s2_b'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s2'), 2), 0, 'Produto avariado'))));
select pg_temp.guardar('fechamento_b', pg_temp.como_operacao(format(
  $$ select public.fechar_lote(%L) $$, pg_temp.id('lote_s2_b')))::text);
select pg_temp.garantir(
  (select status = 'fechado' and fechado_em is not null from public.lote where id = pg_temp.id('lote_s2_b'))
  and jsonb_array_length(current_setting('teste.fechamento_b')::jsonb -> 'fila_email_ids') = 1
  and exists (select 1 from public.fila_email
              where evento = 'linha_nao_realizada' and payload ->> 'solicitacao_id' = pg_temp.id('s2')::text
                and payload -> 'linhas' @> '[{"status": "nao_realizado", "motivo": "Produto avariado"}]'
                and 'comercial.t8@4bio.com.br' = any (destinatarios)),
  'fechar_lote: lote fechado e e-mail de linha não realizada para o solicitante'
);
select pg_temp.garantir(
  (select status = 'em_execucao' from public.solicitacao where id = pg_temp.id('s2')),
  'solicitação ainda em execução (lote A em conferência)'
);

-- Lote A fecha → solicitação concluída com pendências + e-mail de conclusão.
select pg_temp.como_operacao(format($$ select public.fechar_lote(%L) $$, pg_temp.id('lote_s2_a')));
select pg_temp.garantir(
  (select status = 'concluida_com_pendencias' and concluida_em is not null from public.solicitacao where id = pg_temp.id('s2'))
  and exists (select 1 from public.fila_email
              where evento = 'solicitacao_concluida' and payload ->> 'solicitacao_id' = pg_temp.id('s2')::text),
  'fechar o último lote conclui a solicitação e enfileira o e-mail de conclusão'
);
select pg_temp.garantir(
  (select bool_and(status = 'fechada' and fechada_por = pg_temp.id('operacao'))
   from public.execucao where lote_id = pg_temp.id('lote_s2_a') and status <> 'estornada'),
  'execuções do lote fechadas por quem fechou'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'Tarde') $$, pg_temp.id('exe_a')), 'EXE_NAO_PODE_SER_DESFEITA');

-- ---------------------------------------------------------------- execução pela tela

-- Linha em lote não é processada na tela.
select pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 5000000) $$, pg_temp.filtro('FORNECEDOR T8 S7')));
select pg_temp.garantir(
  (select r -> 'erros' @> '[{"codigo": "EXE_LINHA_EM_LOTE"}]'
   from (select pg_temp.como_operacao(format($$ select public.simular_execucao('tela', null, %L) $$,
     jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s7y'), 1), 1)))) r) x),
  'tela: linha em lote é recusada (vai pelo Excel do lote)'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select public.registrar_execucao('tela', %L, null, null, '[]') $$, pg_temp.id('lote_s2_a')), 'EXE_TELA_SEM_LOTE');

-- Linha sem CMV (fora do motor) processada na tela.
select pg_temp.guardar('exe_tela', (pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('s4'), 1), 1)))) ->> 'execucao_id'));
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('s4'), 1)) = 'transferido'
  and (select origem = 'tela' and lote_id is null from public.execucao where id = pg_temp.id('exe_tela')),
  'tela: linha pendente ganha resultado em uma execução sem lote'
);

-- ---------------------------------------------------------------- fechamento automático

-- A execução da tela "foi feita ontem".
update public.execucao set created_at = now() - interval '1 day' where id = pg_temp.id('exe_tela');

set local role service_role;
select pg_temp.guardar('automatico', (select public.fechar_execucoes_pendentes())::text);
reset role;

select pg_temp.garantir(
  (current_setting('teste.automatico')::jsonb ->> 'execucoes')::integer >= 1
  and (select status = 'fechada' and fechada_por is null from public.execucao where id = pg_temp.id('exe_tela')),
  'fechamento automático fecha a execução de ontem (fechada_por null)'
);
select pg_temp.garantir(
  (select status = 'em_conferencia' from public.execucao
   where id = (current_setting('teste.exe_s1')::jsonb ->> 'execucao_id')::uuid),
  'fechamento automático não fecha a execução de hoje'
);

select 'TODOS OS TESTES DA 0008 PASSARAM' as resultado;

rollback;
