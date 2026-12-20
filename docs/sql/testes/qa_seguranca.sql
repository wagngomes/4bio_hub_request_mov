-- =============================================================================
-- QA de segurança (T13): rodar no SQL editor do Lovable Cloud, depois de todas
-- as migrations. Tudo termina em ROLLBACK.
-- Sucesso = "QA DE SEGURANÇA PASSOU", seguido da lista das funções que rodam
-- com privilégio (security definer) e que o usuário logado pode chamar: cada
-- uma deve validar o perfil por dentro (exigir_*), ou ser só leitura segura.
--
-- Parte 1 olha o catálogo do banco (vale para tabelas futuras também).
-- Parte 2 testa o comportamento, agindo como cada perfil.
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

create function pg_temp.garantir(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'QA FALHOU: %', descricao;
  end if;
  raise notice 'ok: %', descricao;
end $$;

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
    raise exception 'QA FALHOU: esperado %, veio "%" (%)', codigo_esperado, sqlerrm, sqlstate;
  end;
  raise exception 'QA FALHOU: esperado %, mas o comando passou: %', codigo_esperado, comando;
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

-- perfil null = conta aguardando liberação.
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

-- Executa um comando como o usuário e devolve a contagem (comando = select count(*) ...).
create function pg_temp.contar_como(usuario_id uuid, comando text)
returns bigint language plpgsql as $$
declare
  quantidade bigint;
begin
  perform pg_temp.agir_como(usuario_id);
  set local role authenticated;
  execute comando into quantidade;
  reset role;
  return quantidade;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.esperar_erro_como(usuario_id uuid, comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(usuario_id);
  set local role authenticated;
  perform pg_temp.esperar_erro(comando, codigo_esperado);
  reset role;
end $$;

-- ================================================================ parte 1: catálogo

-- 1. RLS ligado em todas as tabelas do schema public.
select pg_temp.garantir(
  not exists (
    select 1 from pg_class tabela
    join pg_namespace esquema on esquema.oid = tabela.relnamespace
    where esquema.nspname = 'public' and tabela.relkind in ('r', 'p') and not tabela.relrowsecurity
  ),
  'RLS ligado em todas as tabelas: ' || coalesce((
    select string_agg(tabela.relname, ', ') from pg_class tabela
    join pg_namespace esquema on esquema.oid = tabela.relnamespace
    where esquema.nspname = 'public' and tabela.relkind in ('r', 'p') and not tabela.relrowsecurity
  ), 'nenhuma sem RLS')
);

-- 2. Nenhuma policy de escrita no schema public (só SELECT).
select pg_temp.garantir(
  not exists (select 1 from pg_policies where schemaname = 'public' and cmd <> 'SELECT'),
  'nenhuma policy de escrita em public: ' || coalesce((
    select string_agg(tablename || '.' || policyname || ' (' || cmd || ')', ', ')
    from pg_policies where schemaname = 'public' and cmd <> 'SELECT'
  ), 'ok')
);

-- 3. anon e authenticated sem insert/update/delete/truncate em tabela ou view de public.
select pg_temp.garantir(
  not exists (
    select 1
    from pg_class objeto
    join pg_namespace esquema on esquema.oid = objeto.relnamespace
    cross join (values ('anon'), ('authenticated')) papel (nome)
    cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) privilegio (nome)
    where esquema.nspname = 'public'
      and objeto.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege(papel.nome, objeto.oid, privilegio.nome)
  ),
  'front sem permissão de escrita direta: ' || coalesce((
    select string_agg(distinct papel.nome || ' ' || privilegio.nome || ' ' || objeto.relname, ', ')
    from pg_class objeto
    join pg_namespace esquema on esquema.oid = objeto.relnamespace
    cross join (values ('anon'), ('authenticated')) papel (nome)
    cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) privilegio (nome)
    where esquema.nspname = 'public'
      and objeto.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege(papel.nome, objeto.oid, privilegio.nome)
  ), 'ok')
);

-- 4. anon (sem login) não lê nenhuma tabela ou view de public.
select pg_temp.garantir(
  not exists (
    select 1 from pg_class objeto
    join pg_namespace esquema on esquema.oid = objeto.relnamespace
    where esquema.nspname = 'public' and objeto.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', objeto.oid, 'SELECT')
  ),
  'anon não lê nada de public: ' || coalesce((
    select string_agg(objeto.relname, ', ') from pg_class objeto
    join pg_namespace esquema on esquema.oid = objeto.relnamespace
    where esquema.nspname = 'public' and objeto.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', objeto.oid, 'SELECT')
  ), 'ok')
);

-- 5. Views respeitam o RLS de quem consulta (security_invoker).
select pg_temp.garantir(
  not exists (
    select 1 from pg_class visao
    join pg_namespace esquema on esquema.oid = visao.relnamespace
    where esquema.nspname = 'public' and visao.relkind = 'v'
      and not coalesce('security_invoker=true' = any (visao.reloptions), false)
  ),
  'todas as views com security_invoker: ' || coalesce((
    select string_agg(visao.relname, ', ') from pg_class visao
    join pg_namespace esquema on esquema.oid = visao.relnamespace
    where esquema.nspname = 'public' and visao.relkind = 'v'
      and not coalesce('security_invoker=true' = any (visao.reloptions), false)
  ), 'ok')
);

-- 6. Toda função security definer de public fixa o search_path.
select pg_temp.garantir(
  not exists (
    select 1 from pg_proc funcao
    join pg_namespace esquema on esquema.oid = funcao.pronamespace
    where esquema.nspname = 'public' and funcao.prosecdef
      and not exists (select 1 from unnest(funcao.proconfig) ajuste where ajuste like 'search_path=%')
  ),
  'security definer com search_path fixo: ' || coalesce((
    select string_agg(funcao.proname, ', ') from pg_proc funcao
    join pg_namespace esquema on esquema.oid = funcao.pronamespace
    where esquema.nspname = 'public' and funcao.prosecdef
      and not exists (select 1 from unnest(funcao.proconfig) ajuste where ajuste like 'search_path=%')
  ), 'ok')
);

-- 7. Sem login, só a lista de domínios (tela de criar conta) roda com privilégio.
select pg_temp.garantir(
  not exists (
    select 1 from pg_proc funcao
    join pg_namespace esquema on esquema.oid = funcao.pronamespace
    where esquema.nspname = 'public' and funcao.prosecdef
      and funcao.prorettype <> 'trigger'::regtype
      and has_function_privilege('anon', funcao.oid, 'EXECUTE')
      and funcao.proname not in ('listar_dominios_permitidos')
  ),
  'anon só executa listar_dominios_permitidos: ' || coalesce((
    select string_agg(funcao.proname, ', ') from pg_proc funcao
    join pg_namespace esquema on esquema.oid = funcao.pronamespace
    where esquema.nspname = 'public' and funcao.prosecdef
      and funcao.prorettype <> 'trigger'::regtype
      and has_function_privilege('anon', funcao.oid, 'EXECUTE')
      and funcao.proname not in ('listar_dominios_permitidos')
  ), 'ok')
);

-- 8. Funções só do servidor (service role) fechadas para o usuário logado.
select pg_temp.garantir(
  not exists (
    select 1 from pg_proc funcao
    join pg_namespace esquema on esquema.oid = funcao.pronamespace
    where esquema.nspname = 'public'
      and funcao.proname in (
        'reservar_emails_para_envio', 'marcar_email_como_enviado', 'marcar_email_com_erro',
        'fechar_execucoes_pendentes'
      )
      and has_function_privilege('authenticated', funcao.oid, 'EXECUTE')
  ),
  'fila de e-mail e fechamento automático só pela service role'
);

-- ================================================================ parte 2: comportamento

select pg_temp.guardar('comercial_a', pg_temp.criar_conta('qa.comercial.a@4bio.com.br', 'QA Comercial A', 'comercial')::text);
select pg_temp.guardar('comercial_b', pg_temp.criar_conta('qa.comercial.b@4bio.com.br', 'QA Comercial B', 'comercial')::text);
select pg_temp.guardar('planejamento', pg_temp.criar_conta('qa.planejamento@4bio.com.br', 'QA Planejamento', 'planejamento')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('qa.operacao@4bio.com.br', 'QA Operacao', 'operacao')::text);
select pg_temp.guardar('aguardando', pg_temp.criar_conta('qa.aguardando@4bio.com.br', 'QA Aguardando', null)::text);
select pg_temp.guardar('inativo', pg_temp.criar_conta('qa.inativo@4bio.com.br', 'QA Inativo', 'comercial')::text);
update public.usuario set esta_ativo = false where id = pg_temp.id('inativo');

-- Produto de teste (CMV fictício).
insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao)
values (999999991, 'PRODUTO DE QA', 'ATIVO', 10, 'FORNECEDOR QA', 'AMBIENTE');

-- Comercial A cria um rascunho e uma solicitação enviada.
select pg_temp.agir_como(pg_temp.id('comercial_a'));
set local role authenticated;
select pg_temp.guardar('rascunho_a', public.criar_solicitacao('QA rascunho de A')::text);
select pg_temp.guardar('enviada_a', public.criar_solicitacao('QA enviada de A')::text);
select pg_temp.garantir(
  (public.salvar_itens(pg_temp.id('enviada_a'), jsonb_build_array(jsonb_build_object(
    'produto_codigo', 999999991,
    'origem', '1', 'destino', '62', 'quantidade_solicitada', 1
  ))) ->> 'ok')::boolean,
  'comercial A inclui uma linha'
);
select public.enviar_solicitacao(pg_temp.id('enviada_a'));
reset role;

-- Comercial B não vê nada de A (tabela, linhas, views e histórico).
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('comercial_b'), format(
    $$ select count(*) from public.solicitacao where id in (%L, %L) $$,
    pg_temp.id('rascunho_a'), pg_temp.id('enviada_a'))) = 0,
  'RLS: comercial B não lê as solicitações de A'
);
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('comercial_b'), format(
    $$ select count(*) from public.solicitacao_item where solicitacao_id = %L $$, pg_temp.id('enviada_a'))) = 0
  and pg_temp.contar_como(pg_temp.id('comercial_b'), format(
    $$ select count(*) from public.solicitacao_item_detalhado where solicitacao_id = %L $$, pg_temp.id('enviada_a'))) = 0
  and pg_temp.contar_como(pg_temp.id('comercial_b'), format(
    $$ select count(*) from public.solicitacao_resumo where id = %L $$, pg_temp.id('enviada_a'))) = 0,
  'RLS: comercial B não lê as linhas de A, nem pelas views'
);
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('comercial_b'), format(
    $$ select count(*) from public.listar_historico_da_solicitacao(%L) $$, pg_temp.id('enviada_a'))) = 0,
  'RLS: comercial B não lê o histórico de A'
);
select pg_temp.esperar_erro_como(pg_temp.id('comercial_b'), format(
  $$ select public.atualizar_solicitacao(%L, 'invadida', null) $$, pg_temp.id('rascunho_a')), 'AUTH_SEM_PERMISSAO');

-- Planejamento e operação veem a enviada, mas não o rascunho de A.
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('planejamento'), format(
    $$ select count(*) from public.solicitacao where id = %L $$, pg_temp.id('enviada_a'))) = 1
  and pg_temp.contar_como(pg_temp.id('planejamento'), format(
    $$ select count(*) from public.solicitacao where id = %L $$, pg_temp.id('rascunho_a'))) = 0,
  'planejamento vê enviadas de todos, não rascunhos'
);
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('operacao'), format(
    $$ select count(*) from public.solicitacao where id = %L $$, pg_temp.id('rascunho_a'))) = 0,
  'operação não vê rascunho'
);

-- Configurações, fila de e-mail e usuários: só admin.
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('operacao'), $$ select count(*) from public.config_app $$) = 0
  and pg_temp.contar_como(pg_temp.id('operacao'), $$ select count(*) from public.fila_email $$) = 0
  and pg_temp.contar_como(pg_temp.id('operacao'), $$ select count(*) from public.config_notificacao $$) = 0,
  'operação não lê configurações nem a fila de e-mail'
);
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('comercial_b'), $$ select count(*) from public.usuario $$) = 1,
  'comercial lê só o próprio usuário'
);

-- Lotes e execuções: o comercial não vê lotes de que não participa.
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('comercial_b'), $$ select count(*) from public.lote $$) = 0
  and pg_temp.contar_como(pg_temp.id('comercial_b'), $$ select count(*) from public.execucao $$) = 0,
  'comercial sem linhas em lote não vê lotes nem execuções'
);

-- Escrita direta pelo front: recusada pelo banco (sem grant).
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'),
  $$ insert into public.solicitacao (titulo, criado_por) values ('direto', auth.uid()) $$, '42501');
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'), format(
  $$ update public.solicitacao set titulo = 'direto' where id = %L $$, pg_temp.id('rascunho_a')), '42501');
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'), format(
  $$ delete from public.solicitacao where id = %L $$, pg_temp.id('rascunho_a')), '42501');
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'),
  $$ update public.usuario set perfil = 'admin' where id = auth.uid() $$, '42501');
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'),
  $$ insert into public.historico (tabela, registro_id, acao) values ('x', '1', 'inclusao') $$, '42501');

-- RPCs pelo perfil errado.
select pg_temp.esperar_erro_como(pg_temp.id('comercial_a'),
  $$ select public.salvar_cd(codigo => 'QA', sigla => null, nome => 'QA', uf => 'SP', esta_ativo => true, e_novo => true) $$,
  'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como(pg_temp.id('operacao'),
  $$ select public.criar_solicitacao('QA operação não cria') $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como(pg_temp.id('planejamento'),
  $$ select public.simular_lotes('1', '62', null, 1000) $$, 'AUTH_SEM_PERMISSAO');

-- Conta aguardando liberação e conta inativa: não fazem nada.
select pg_temp.esperar_erro_como(pg_temp.id('aguardando'),
  $$ select public.criar_solicitacao('QA aguardando') $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.esperar_erro_como(pg_temp.id('inativo'),
  $$ select public.criar_solicitacao('QA inativo') $$, 'AUTH_SEM_PERMISSAO');
select pg_temp.garantir(
  pg_temp.contar_como(pg_temp.id('aguardando'), $$ select count(*) from public.produto $$) = 0
  and pg_temp.contar_como(pg_temp.id('inativo'), $$ select count(*) from public.cd $$) = 0,
  'aguardando e inativo não leem cadastros'
);

select 'QA DE SEGURANÇA PASSOU' as resultado;

-- Para revisão: funções com privilégio que o usuário logado pode chamar.
select funcao.proname as funcao_publica_com_privilegio
from pg_proc funcao
join pg_namespace esquema on esquema.oid = funcao.pronamespace
where esquema.nspname = 'public' and funcao.prosecdef
  and funcao.prorettype <> 'trigger'::regtype
  and has_function_privilege('authenticated', funcao.oid, 'EXECUTE')
order by 1;

rollback;
