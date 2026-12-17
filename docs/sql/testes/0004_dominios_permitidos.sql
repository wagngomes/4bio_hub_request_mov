-- =============================================================================
-- Testes da 0004_dominios_permitidos.sql: rodar no SQL editor do Lovable Cloud.
-- Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0004 PASSARAM".
-- =============================================================================

begin;

create function pg_temp.garantir(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'TESTE FALHOU: %', descricao;
  end if;
end $$;

-- Configuração aplicada
select pg_temp.garantir(
  (select dominios_permitidos from public.config_app) = array['4bio.com.br', 'profarma.com.br'],
  'config_app tem os domínios 4bio.com.br e profarma.com.br'
);
select pg_temp.garantir(
  (select 'wagner.gomes@4bio.com.br' = any (emails_admin_iniciais) from public.config_app),
  'wagner.gomes@4bio.com.br continua como admin inicial'
);

-- Regra do cadastro (função usada pelo trigger em auth.users)
select pg_temp.garantir(public.calcular_dominio_e_permitido('alguem@4bio.com.br'), '4bio aceito');
select pg_temp.garantir(public.calcular_dominio_e_permitido('Alguem@PROFARMA.com.br'), 'profarma aceito, sem diferenciar maiúsculas');
select pg_temp.garantir(not public.calcular_dominio_e_permitido('alguem@gmail.com'), 'gmail recusado');
select pg_temp.garantir(not public.calcular_dominio_e_permitido('alguem@sub.4bio.com.br'), 'subdomínio recusado');

-- Leitura pública: anon (tela de login) e authenticated enxergam a lista
set local role anon;
select pg_temp.garantir(
  public.listar_dominios_permitidos() = array['4bio.com.br', 'profarma.com.br'],
  'anon lê a lista de domínios'
);
reset role;

set local role authenticated;
select pg_temp.garantir(
  cardinality(public.listar_dominios_permitidos()) = 2,
  'authenticated lê a lista de domínios'
);
reset role;

-- anon continua sem ler config_app direto (só a lista, pela função)
set local role anon;
do $$
begin
  perform 1 from public.config_app;
  raise exception 'TESTE FALHOU: anon leu config_app direto';
exception
  when insufficient_privilege then null;
end $$;
reset role;

select 'TODOS OS TESTES DA 0004 PASSARAM' as resultado;

rollback;
