-- =============================================================================
-- Testes da 0005_storage_arquivos_importacao.sql: rodar no SQL editor do Cloud.
-- Simula uploads (insert em storage.objects) como cada perfil.
-- Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0005 PASSARAM".
-- =============================================================================

begin;

create function pg_temp.garantir(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'TESTE FALHOU: %', descricao;
  end if;
end $$;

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

create function pg_temp.agir_como(usuario_id uuid)
returns void language sql as $$
  select set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', usuario_id, 'role', 'authenticated')::text,
    true
  );
$$;

-- Tenta o upload como o usuário atual; devolve true se o RLS deixou.
create function pg_temp.conseguiu_enviar(caminho text)
returns boolean language plpgsql as $$
begin
  set local role authenticated;
  insert into storage.objects (bucket_id, name) values ('arquivos-importacao', caminho);
  reset role;
  return true;
exception when insufficient_privilege then
  reset role;
  return false;
end $$;

create function pg_temp.arquivos_visiveis()
returns bigint language plpgsql as $$
declare
  quantidade bigint;
begin
  set local role authenticated;
  select count(*) into quantidade from storage.objects where bucket_id = 'arquivos-importacao';
  reset role;
  return quantidade;
end $$;

-- ------------------------------------------------------------------ bucket

select pg_temp.garantir(
  exists (select 1 from storage.buckets where id = 'arquivos-importacao'),
  'bucket arquivos-importacao existe (criado na tela de Storage)'
);
select pg_temp.garantir(
  (select not public from storage.buckets where id = 'arquivos-importacao'),
  'bucket é PRIVADO (desmarque "public" nas configurações do bucket)'
);
-- Limite: 10 MB ou sem limite no bucket (o front já barra acima de 10 MB).
select pg_temp.garantir(
  (select coalesce(file_size_limit, 10485760) <= 10485760
   from storage.buckets where id = 'arquivos-importacao'),
  'limite de tamanho do bucket é de no máximo 10 MB'
);

-- ------------------------------------------------------------------ função pura

select pg_temp.garantir(public.calcular_perfil_pode_usar_pasta_de_importacao('produtos', 'admin'), 'admin usa produtos/');
select pg_temp.garantir(not public.calcular_perfil_pode_usar_pasta_de_importacao('produtos', 'operacao'), 'operação não usa produtos/');
select pg_temp.garantir(public.calcular_perfil_pode_usar_pasta_de_importacao('execucoes', 'operacao'), 'operação usa execucoes/');
select pg_temp.garantir(not public.calcular_perfil_pode_usar_pasta_de_importacao('execucoes', 'comercial'), 'comercial não usa execucoes/');
select pg_temp.garantir(not public.calcular_perfil_pode_usar_pasta_de_importacao('outra', 'admin'), 'pasta desconhecida é recusada');
select pg_temp.garantir(not coalesce(public.calcular_perfil_pode_usar_pasta_de_importacao('produtos', null), false), 'sem perfil é recusado');

-- ------------------------------------------------------------------ uploads

select set_config('teste.admin', pg_temp.criar_conta('admin.teste.0005@4bio.com.br', 'admin')::text, true);
select set_config('teste.operacao', pg_temp.criar_conta('operacao.teste.0005@4bio.com.br', 'operacao')::text, true);
select set_config('teste.comercial', pg_temp.criar_conta('comercial.teste.0005@4bio.com.br', 'comercial')::text, true);

select pg_temp.agir_como(current_setting('teste.admin')::uuid);
select pg_temp.garantir(pg_temp.conseguiu_enviar('produtos/2026/12/teste-admin.csv'), 'admin envia para produtos/');
select pg_temp.garantir(pg_temp.conseguiu_enviar('execucoes/2026/12/teste-admin.xlsx'), 'admin envia para execucoes/');
select pg_temp.garantir(not pg_temp.conseguiu_enviar('raiz-teste.csv'), 'admin não envia fora das pastas');
select pg_temp.garantir(pg_temp.arquivos_visiveis() >= 2, 'admin lê produtos/ e execucoes/');

select pg_temp.agir_como(current_setting('teste.operacao')::uuid);
select pg_temp.garantir(not pg_temp.conseguiu_enviar('produtos/2026/12/teste-operacao.csv'), 'operação não envia para produtos/');
select pg_temp.garantir(pg_temp.conseguiu_enviar('execucoes/2026/12/teste-operacao.xlsx'), 'operação envia para execucoes/');

select pg_temp.agir_como(current_setting('teste.comercial')::uuid);
select pg_temp.garantir(not pg_temp.conseguiu_enviar('execucoes/2026/12/teste-comercial.xlsx'), 'comercial não envia');
select pg_temp.garantir(pg_temp.arquivos_visiveis() = 0, 'comercial não vê nenhum arquivo');

select 'TODOS OS TESTES DA 0005 PASSARAM' as resultado;

rollback;
