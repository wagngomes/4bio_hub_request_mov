-- =============================================================================
-- Testes da 0010_execucao_da_tela_fecha_na_hora.sql: rodar no SQL editor do
-- Lovable Cloud, DEPOIS da 0010. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0010 PASSARAM".
--
-- A partir da 0010, o trecho "execução pela tela" do teste da 0008 (que
-- esperava a execução da tela em conferência) deixa de valer.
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

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t10@4bio.com.br', 'Comercial T10', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t10@4bio.com.br', 'Operacao T10', 'operacao')::text);

update public.config_notificacao set esta_ativo = true
where evento in ('solicitacao_concluida', 'linha_nao_realizada');

select pg_temp.produto(999999951, 'FORNECEDOR T10', 1000);
select pg_temp.produto(999999952, 'FORNECEDOR T10', 1000);

-- Uma solicitação de 1 linha (tela) e outra para o lote (Excel).
select pg_temp.guardar('sol_tela', pg_temp.solicitacao_enviada('T10 tela', jsonb_build_array(
  pg_temp.item(999999951, 90)))::text);
select pg_temp.guardar('sol_lote', pg_temp.solicitacao_enviada('T10 lote', jsonb_build_array(
  pg_temp.item(999999952, 5)))::text);

-- ---------------------------------------------------------------- regra

select pg_temp.garantir(public.calcular_execucao_fecha_ao_registrar('tela'), 'tela fecha ao registrar');
select pg_temp.garantir(not public.calcular_execucao_fecha_ao_registrar('excel'), 'Excel fica em conferência');

-- ---------------------------------------------------------------- tela: definitivo na hora

select pg_temp.guardar('registro_tela', pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_tela'), 1), 45, 'Divergência de estoque'))))::text);
select pg_temp.guardar('exe_tela', current_setting('teste.registro_tela')::jsonb ->> 'execucao_id');

select pg_temp.garantir(
  (select status = 'fechada' and fechada_em is not null and fechada_por = pg_temp.id('operacao')
   from public.execucao where id = pg_temp.id('exe_tela')),
  'tela: execução nasce fechada, por quem registrou'
);
select pg_temp.garantir(
  pg_temp.status_da_linha(pg_temp.linha(pg_temp.id('sol_tela'), 1)) = 'transferido_parcial'
  and (select status = 'concluida_com_pendencias' and concluida_em is not null
       from public.solicitacao where id = pg_temp.id('sol_tela')),
  'tela: 1 linha parcial → solicitação concluída com pendências na hora'
);
select pg_temp.garantir(
  jsonb_array_length(current_setting('teste.registro_tela')::jsonb -> 'fila_email_ids') = 1
  and exists (
    select 1 from public.fila_email
    where id = (current_setting('teste.registro_tela')::jsonb -> 'fila_email_ids' ->> 0)::uuid
      and evento = 'solicitacao_concluida'
  ),
  'tela: e-mail de retorno enfileirado e devolvido para o envio na hora'
);
select pg_temp.esperar_erro_como_operacao(format(
  $$ select '{}'::jsonb from public.desfazer_execucao(%L, 'Engano') $$, pg_temp.id('exe_tela')),
  'EXE_NAO_PODE_SER_DESFEITA');

-- ---------------------------------------------------------------- Excel: continua em conferência

select pg_temp.guardar('criacao', pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 1000000) $$, pg_temp.filtro('FORNECEDOR T10')))::text);
select pg_temp.guardar('lote', current_setting('teste.criacao')::jsonb -> 'lotes' -> 0 ->> 'id');

select pg_temp.guardar('registro_excel', pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'r.xlsx', 'execucoes/2026/12/r.xlsx', %L) $$,
  pg_temp.id('lote'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_lote'), 1), 5))))::text);

select pg_temp.garantir(
  (select status = 'em_conferencia' from public.execucao
   where id = (current_setting('teste.registro_excel')::jsonb ->> 'execucao_id')::uuid)
  and jsonb_array_length(current_setting('teste.registro_excel')::jsonb -> 'fila_email_ids') = 0
  and (select status = 'em_execucao' from public.solicitacao where id = pg_temp.id('sol_lote')),
  'Excel: execução em conferência, sem e-mail e solicitação ainda em execução'
);

select 'TODOS OS TESTES DA 0010 PASSARAM' as resultado;

rollback;
