-- =============================================================================
-- Testes da 0001_base.sql: rodar no SQL editor do Lovable Cloud.
-- Tudo roda numa transação que termina em ROLLBACK: nada fica gravado.
-- Sucesso = o script termina sem erro (as mensagens "ok: ..." aparecem como
-- NOTICE). Qualquer "TESTE FALHOU" interrompe o script.
-- =============================================================================

begin;

-- ---------------------------------------------------------------- utilitários

-- Executa o comando e exige que ele falhe com o código de negócio
-- ("CODIGO: ...") ou com o SQLSTATE informado (ex.: 42501 = sem permissão).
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

create function pg_temp.criar_conta(email text)
returns uuid language plpgsql as $$
declare
  novo_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (novo_id, email, jsonb_build_object('nome', 'Conta de Teste'));
  return novo_id;
end $$;

-- Simula o usuário logado (auth.uid()). null = ninguém logado.
create function pg_temp.agir_como(usuario_id uuid)
returns void language sql as $$
  select set_config(
    'request.jwt.claims',
    coalesce(jsonb_build_object('sub', usuario_id, 'role', 'authenticated')::text, ''),
    true
  );
$$;

create function pg_temp.id_da_conta(papel text)
returns uuid language sql as $$
  select current_setting('teste.conta_' || papel)::uuid;
$$;

-- ---------------------------------------------------------------- preparação

update public.config_app
set emails_admin_iniciais = emails_admin_iniciais || '{admin.teste@4bio.com.br}';

select set_config('teste.conta_comum', pg_temp.criar_conta('comum.teste@4bio.com.br')::text, true);
select set_config('teste.conta_admin', pg_temp.criar_conta('Admin.Teste@4BIO.com.br')::text, true);
select set_config('teste.conta_comercial', pg_temp.criar_conta('comercial.teste@4bio.com.br')::text, true);

-- ---------------------------------------------------------------- cadastro

select pg_temp.esperar_erro(
  $$ select pg_temp.criar_conta('fulano@gmail.com') $$,
  'USUARIO_DOMINIO_INVALIDO'
);

select pg_temp.garantir(
  (select perfil is null and esta_ativo from public.usuario where id = pg_temp.id_da_conta('comum')),
  'usuário comum nasce ativo e sem perfil'
);

select pg_temp.garantir(
  (select nome = 'Conta de Teste' and email = 'comum.teste@4bio.com.br'
   from public.usuario where id = pg_temp.id_da_conta('comum')),
  'usuário nasce com o nome dos metadados e e-mail em minúsculas'
);

select pg_temp.garantir(
  (select perfil = 'admin' from public.usuario where id = pg_temp.id_da_conta('admin')),
  'e-mail de emails_admin_iniciais nasce admin (sem diferenciar maiúsculas)'
);

-- ---------------------------------------------------------------- travas de admin

select pg_temp.agir_como(pg_temp.id_da_conta('admin'));

select pg_temp.esperar_erro(
  format('update public.usuario set perfil = %L where id = %L', 'planejamento', pg_temp.id_da_conta('admin')),
  'USUARIO_AUTOALTERACAO'
);

select pg_temp.esperar_erro(
  format('update public.usuario set esta_ativo = false where id = %L', pg_temp.id_da_conta('admin')),
  'USUARIO_AUTOALTERACAO'
);

select pg_temp.agir_como(null);

-- Deixa a conta de teste como único admin ativo (rollback desfaz no fim).
update public.usuario
set perfil = 'planejamento'
where perfil = 'admin' and id <> pg_temp.id_da_conta('admin');

select pg_temp.esperar_erro(
  format('update public.usuario set perfil = %L where id = %L', 'operacao', pg_temp.id_da_conta('admin')),
  'USUARIO_ULTIMO_ADMIN'
);

select pg_temp.esperar_erro(
  format('update public.usuario set esta_ativo = false where id = %L', pg_temp.id_da_conta('admin')),
  'USUARIO_ULTIMO_ADMIN'
);

-- Com dois admins, um pode rebaixar o outro.
update public.usuario set perfil = 'admin' where id = pg_temp.id_da_conta('comum');
update public.usuario set perfil = 'planejamento' where id = pg_temp.id_da_conta('comum');
select pg_temp.garantir(
  (select perfil = 'planejamento' from public.usuario where id = pg_temp.id_da_conta('comum')),
  'admin pode ser rebaixado quando há outro admin ativo'
);

select pg_temp.garantir(
  (select count(*) >= 2 from public.historico
   where tabela = 'usuario' and registro_id = pg_temp.id_da_conta('comum')::text and acao = 'alteracao'),
  'mudanças de perfil vão para o histórico'
);

-- ---------------------------------------------------------------- RLS e grants

update public.usuario set perfil = 'comercial' where id = pg_temp.id_da_conta('comercial');
select pg_temp.agir_como(pg_temp.id_da_conta('comercial'));
set local role authenticated;

select pg_temp.garantir((select count(*) = 0 from public.config_app), 'comercial não lê config_app');
select pg_temp.garantir((select count(*) = 0 from public.config_notificacao), 'comercial não lê config_notificacao');
select pg_temp.garantir((select count(*) = 0 from public.fila_email), 'comercial não lê fila_email');
select pg_temp.garantir((select count(*) = 0 from public.historico), 'comercial não lê o histórico geral');
select pg_temp.garantir((select count(*) = 1 from public.usuario), 'comercial só vê o próprio usuário');
select pg_temp.garantir((select count(*) >= 12 from public.cd), 'comercial lê os CDs');
select pg_temp.garantir((select public.perfil_atual() = 'comercial'), 'perfil_atual() devolve o perfil');

select pg_temp.esperar_erro(
  $$ insert into public.cd (codigo, nome, uf) values ('TESTE', 'Teste', 'SP') $$,
  '42501'
);
select pg_temp.esperar_erro($$ update public.produto set cmv = 0 $$, '42501');
select pg_temp.esperar_erro($$ delete from public.historico $$, '42501');
select pg_temp.esperar_erro($$ select public.calcular_e_admin_inicial('x@4bio.com.br') $$, '42501');

reset role;
select pg_temp.agir_como(null);

-- Usuário inativo perde o perfil.
update public.usuario set esta_ativo = false where id = pg_temp.id_da_conta('comercial');
select pg_temp.agir_como(pg_temp.id_da_conta('comercial'));
set local role authenticated;
select pg_temp.garantir((select public.perfil_atual() is null), 'usuário inativo fica sem perfil');
select pg_temp.garantir((select count(*) = 0 from public.cd), 'usuário inativo não lê nada');
reset role;
select pg_temp.agir_como(null);

-- Sem perfil não lê cadastros.
update public.usuario set perfil = null where id = pg_temp.id_da_conta('comum');
select pg_temp.agir_como(pg_temp.id_da_conta('comum'));
set local role authenticated;
select pg_temp.garantir((select count(*) = 0 from public.produto), 'usuário sem perfil não lê produtos');
reset role;

-- Anônimo não lê nada.
set local role anon;
select pg_temp.esperar_erro($$ select count(*) from public.produto $$, '42501');
reset role;

select pg_temp.agir_como(null);

-- ---------------------------------------------------------------- fim

-- O SQL editor só mostra o resultado do último SELECT: esta linha só aparece
-- se nenhum teste falhou (uma falha interrompe o script com erro).
select 'TODOS OS TESTES DA 0001 PASSARAM' as resultado;

rollback;
