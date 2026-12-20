-- =============================================================================
-- Testes da 0012 (notificações por CD). Rodar no SQL editor do Cloud depois de
-- aplicar a 0012. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0012 PASSARAM".
--
-- Cenário: CDs 1, 62, 76 e 83 com listas de origem e de destino. A solicitação
-- tem as linhas 1 → 62 e 76 → 1: recebem as listas de origem do 1 e do 76 e as
-- de destino do 62 e do 1. As do 83 (fora da solicitação), a de origem do 62 e
-- a de destino do 76 não recebem.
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

-- Executa um comando como o usuário guardado em "quem" (role authenticated).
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

-- Para RPCs que não devolvem nada (salvar, ligar).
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

create function pg_temp.item(produto integer, origem text, destino text)
returns jsonb language sql as $$
  select jsonb_build_object('produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', 5);
$$;

-- Cria, inclui as linhas e envia, como o comercial. Devolve o retorno do envio.
create function pg_temp.enviar(titulo text, itens jsonb)
returns jsonb language plpgsql as $$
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
  resultado := public.enviar_solicitacao(novo_id) || jsonb_build_object('id', novo_id);
  reset role;
  return resultado;
end $$;

create function pg_temp.destinatarios(id_do_email uuid)
returns text[] language sql as $$
  select destinatarios from public.fila_email where id = id_do_email;
$$;

create function pg_temp.lista(emails text[])
returns text[] language sql as $$
  select array(select email from unnest(emails) email order by email);
$$;

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t12@4bio.com.br', 'Admin T12', 'admin')::text);
select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t12@4bio.com.br', 'Comercial T12', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t12@4bio.com.br', 'Operacao T12', 'operacao')::text);

insert into public.produto (codigo, descricao, situacao_do_produto, cmv) values
  (999999121, 'PRODUTO T12 A', 'ATIVO', 10),
  (999999122, 'PRODUTO T12 B', 'ATIVO', 10);

update public.config_notificacao set esta_ativo = true;

-- ---------------------------------------------------------------- estrutura

-- A função antiga, a RPC antiga e a coluna emails saem só na 0016 (teste dela).
select pg_temp.garantir(
  to_regclass('public.cd_notificacao') is not null
  and to_regprocedure('public.calcular_destinatarios_do_evento(text, uuid)') is not null,
  'tabela cd_notificacao e regra nova de destinatários existem'
);

-- ---------------------------------------------------------------- salvar (admin)

select pg_temp.executar_como('admin', $$ select public.salvar_notificacao_do_cd(
  '1', '{ Origem.1@4bio.com.br , origem.1@4bio.com.br, gestor@4bio.com.br}', '{destino.1@4bio.com.br}') $$);
select pg_temp.executar_como('admin', $$ select public.salvar_notificacao_do_cd(
  '62', '{origem.62@4bio.com.br}', '{destino.62@4bio.com.br, gestor@4bio.com.br}') $$);
select pg_temp.executar_como('admin', $$ select public.salvar_notificacao_do_cd(
  '76', '{origem.76@profarma.com.br}', '{destino.76@4bio.com.br}') $$);
select pg_temp.executar_como('admin', $$ select public.salvar_notificacao_do_cd(
  '83', '{fora.83@4bio.com.br}', '{fora.83@4bio.com.br}') $$);

select pg_temp.garantir(
  (select emails_como_origem = '{gestor@4bio.com.br,origem.1@4bio.com.br}' from public.cd_notificacao where cd_codigo = '1'),
  'listas normalizadas (minúsculas, sem espaços, sem repetidos)'
);

-- Salvar de novo substitui (upsert), não duplica.
select pg_temp.executar_como('admin', $$ select public.salvar_notificacao_do_cd(
  '83', '{}', '{fora.83@4bio.com.br}') $$);
select pg_temp.garantir(
  (select count(*) = 1 and bool_and(emails_como_origem = '{}') from public.cd_notificacao where cd_codigo = '83'),
  'salvar de novo substitui as listas do CD'
);
select pg_temp.garantir(
  exists (select 1 from public.historico where tabela = 'cd_notificacao' and registro_id = '83' and acao = 'alteracao'),
  'alteração das listas vai para o histórico'
);

select pg_temp.esperar_erro_como('comercial',
  $$ select public.salvar_notificacao_do_cd('1', '{}', '{}') $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como('operacao',
  $$ select public.ligar_notificacao('solicitacao_enviada', false) $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_notificacao_do_cd('1', '{nao-e-email}', '{}') $$, 'CONFIG_EMAIL_INVALIDO');
select pg_temp.esperar_erro_como('admin',
  $$ select public.salvar_notificacao_do_cd('NAO-EXISTE', '{}', '{}') $$, 'CD_INEXISTENTE');
select pg_temp.esperar_erro_como('admin',
  $$ select public.ligar_notificacao('evento_qualquer', true) $$, 'CONFIG_EVENTO_INEXISTENTE');

-- ---------------------------------------------------------------- envio

select pg_temp.guardar('envio', pg_temp.enviar('T12 dois CDs', jsonb_build_array(
  pg_temp.item(999999121, '1', '62'),
  pg_temp.item(999999122, '76', '1')))::text);

select pg_temp.garantir(
  pg_temp.destinatarios((current_setting('teste.envio')::jsonb ->> 'fila_email_id')::uuid) = pg_temp.lista(array[
    'comercial.t12@4bio.com.br',
    'destino.1@4bio.com.br', 'destino.62@4bio.com.br', 'gestor@4bio.com.br',
    'origem.1@4bio.com.br', 'origem.76@profarma.com.br'
  ]),
  'enviada: solicitante + origem de 1 e 76 + destino de 62 e 1 (sem 83, sem origem do 62, sem destino do 76)'
);

-- Desligado: ninguém recebe, nem o solicitante.
select pg_temp.executar_como('admin', $$ select public.ligar_notificacao('solicitacao_enviada', false) $$);
select pg_temp.guardar('envio_desligado', pg_temp.enviar('T12 desligado', jsonb_build_array(
  pg_temp.item(999999121, '1', '62')))::text);
select pg_temp.garantir(
  current_setting('teste.envio_desligado')::jsonb ->> 'fila_email_id' is null,
  'evento desligado não enfileira e-mail'
);
select pg_temp.executar_como('admin', $$ select public.ligar_notificacao('solicitacao_enviada', true) $$);

-- CD sem lista: só o solicitante.
select pg_temp.guardar('envio_sem_lista', pg_temp.enviar('T12 sem lista', jsonb_build_array(
  pg_temp.item(999999121, '67', '68')))::text);
select pg_temp.garantir(
  pg_temp.destinatarios((current_setting('teste.envio_sem_lista')::jsonb ->> 'fila_email_id')::uuid)
    = '{comercial.t12@4bio.com.br}',
  'CDs sem lista: o e-mail vai só para o solicitante'
);

-- ---------------------------------------------------------------- inativação

select pg_temp.guardar('inativacao', pg_temp.como('comercial', format(
  $$ select public.inativar_solicitacao(%L, 'Teste T12') $$,
  current_setting('teste.envio_desligado')::jsonb ->> 'id'))::text);
select pg_temp.garantir(
  pg_temp.destinatarios((current_setting('teste.inativacao')::jsonb ->> 'fila_email_id')::uuid) = pg_temp.lista(array[
    'destino.62@4bio.com.br', 'gestor@4bio.com.br', 'origem.1@4bio.com.br'
  ]),
  'inativada (1 → 62): origem do 1 + destino do 62, sem o solicitante'
);

-- ---------------------------------------------------------------- retorno

select pg_temp.guardar('execucao', pg_temp.como('operacao', format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  (select jsonb_agg(jsonb_build_object(
      'item_id', item.id, 'quantidade_executada', item.quantidade_solicitada, 'motivo', null,
      'executado_em', to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD')))
   from public.solicitacao_item item
   where item.solicitacao_id = (current_setting('teste.envio')::jsonb ->> 'id')::uuid)))::text);

select pg_temp.garantir(
  (select evento = 'solicitacao_concluida' from public.fila_email
   where id = (current_setting('teste.execucao')::jsonb -> 'fila_email_ids' ->> 0)::uuid)
  and pg_temp.destinatarios((current_setting('teste.execucao')::jsonb -> 'fila_email_ids' ->> 0)::uuid)
    = pg_temp.destinatarios((current_setting('teste.envio')::jsonb ->> 'fila_email_id')::uuid),
  'concluída: mesmos destinatários do envio (CDs da solicitação toda + solicitante)'
);

-- ---------------------------------------------------------------- RLS

select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) = 0 from public.cd_notificacao),
  'comercial não lê as listas dos CDs'
);
reset role;

select pg_temp.agir_como(pg_temp.id('admin'));
set local role authenticated;
select pg_temp.garantir(
  (select count(*) >= 4 from public.cd_notificacao),
  'admin lê as listas dos CDs'
);
reset role;

select pg_temp.garantir(
  not has_table_privilege('anon', 'public.cd_notificacao', 'select')
  and not has_table_privilege('authenticated', 'public.cd_notificacao', 'insert')
  and not has_function_privilege('authenticated', 'public.calcular_destinatarios_dos_cds(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.salvar_notificacao_do_cd(text, text[], text[])', 'execute'),
  'grants: anon não lê; ninguém grava direto; função interna fechada; RPC aberta'
);

select 'TODOS OS TESTES DA 0012 PASSARAM' as resultado;

rollback;
