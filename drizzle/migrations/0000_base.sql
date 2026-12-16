-- =============================================================================
-- 0001_base.sql: Fundação do sistema de Solicitações de Transferência (4BIO)
--
-- Objetivo:
--   - enums de todo o sistema;
--   - constantes, configuração (domínios e admins iniciais) e erros de negócio;
--   - usuários: criação automática a partir de auth.users, validação de domínio,
--     bootstrap do primeiro admin e travas de proteção de admins;
--   - perfil_atual() para o RLS;
--   - cadastros de CD (com a carga inicial) e de produto;
--   - histórico (auditoria) por trigger genérico;
--   - configuração de notificações e fila de e-mail.
--
-- Regras:
--   - RLS em todas as tabelas; o front só LÊ. Nenhuma policy de escrita:
--     toda escrita passa por RPC security definer (migrations seguintes).
--   - Funções internas sem execute para anon/authenticated.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Enums
-- -----------------------------------------------------------------------------

create type public.perfil_usuario as enum ('planejamento', 'operacao', 'comercial', 'admin');
create type public.status_solicitacao as enum (
  'rascunho', 'enviada', 'em_execucao', 'concluida', 'concluida_com_pendencias', 'inativa'
);
create type public.status_item as enum (
  'pendente', 'em_processamento', 'transferido', 'transferido_parcial', 'nao_realizado'
);
create type public.status_lote as enum ('aberto', 'importado', 'fechado', 'cancelado');
create type public.status_execucao as enum ('em_conferencia', 'fechada', 'estornada');
create type public.origem_execucao as enum ('excel', 'tela');


-- -----------------------------------------------------------------------------
-- 2. Constantes e erros de negócio
-- -----------------------------------------------------------------------------

create function public.constantes_do_sistema()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'limite_de_linhas_por_solicitacao', 30,
    'tamanho_do_lote_de_importacao', 500,
    'dias_para_alerta_ambar', 3,
    'dias_para_alerta_vermelho', 7,
    'maximo_de_tentativas_de_email', 3
  );
$$;

create function public.obter_constante_inteira(nome_da_constante text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (public.constantes_do_sistema() ->> nome_da_constante)::integer;
$$;

-- Erro de negócio no formato "CODIGO: mensagem". O front trata pelo código
-- (também enviado no hint) e mostra a mensagem no toast.
create function public.lancar_erro_de_negocio(codigo text, mensagem text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%: %', codigo, mensagem using hint = codigo;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Configuração do aplicativo (linha única)
-- -----------------------------------------------------------------------------

create table public.config_app (
  id boolean primary key default true check (id),
  dominios_permitidos text[] not null default '{4bio.com.br}',
  emails_admin_iniciais text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.config_app (emails_admin_iniciais)
values ('{wagner.gomes@4bio.com.br}');


-- -----------------------------------------------------------------------------
-- 4. Funções utilitárias de trigger
-- -----------------------------------------------------------------------------

create function public.marcar_data_de_alteracao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Histórico (auditoria)
-- -----------------------------------------------------------------------------

create table public.historico (
  id bigserial primary key,
  tabela text not null,
  registro_id text not null,
  acao text not null check (acao in ('inclusao', 'alteracao', 'exclusao')),
  antes jsonb,
  depois jsonb,
  usuario_id uuid,
  created_at timestamptz not null default now()
);

create index historico_por_registro on public.historico (tabela, registro_id, created_at desc);

-- Trigger genérico. Argumento: nome da coluna chave da tabela auditada.
-- Alteração que só mexe em updated_at não é registrada.
create function public.gravar_historico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome_da_chave text := tg_argv[0];
  registro_antes jsonb;
  registro_depois jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    registro_antes := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    registro_depois := to_jsonb(new);
  end if;

  if tg_op = 'UPDATE' and (registro_antes - 'updated_at') = (registro_depois - 'updated_at') then
    return null;
  end if;

  insert into public.historico (tabela, registro_id, acao, antes, depois, usuario_id)
  values (
    tg_table_name,
    coalesce(registro_depois, registro_antes) ->> nome_da_chave,
    case tg_op when 'INSERT' then 'inclusao' when 'UPDATE' then 'alteracao' else 'exclusao' end,
    registro_antes,
    registro_depois,
    auth.uid()
  );
  return null;
end;
$$;

create trigger auditar_config_app
after insert or update or delete on public.config_app
for each row execute function public.gravar_historico('id');

create trigger atualizar_config_app
before update on public.config_app
for each row execute function public.marcar_data_de_alteracao();


-- -----------------------------------------------------------------------------
-- 6. Usuários
-- -----------------------------------------------------------------------------

create table public.usuario (
  id uuid primary key references auth.users (id),
  nome text not null,
  email text not null unique check (email = lower(email)),
  perfil public.perfil_usuario,
  esta_ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.calcular_dominio_e_permitido(email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.config_app configuracao,
         unnest(configuracao.dominios_permitidos) dominio
    where lower(dominio) = lower(split_part(email, '@', 2))
  );
$$;

create function public.calcular_e_admin_inicial(email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.config_app configuracao,
         unnest(configuracao.emails_admin_iniciais) email_admin
    where lower(email_admin) = lower(email)
  );
$$;

create function public.calcular_e_admin_ativo(perfil public.perfil_usuario, esta_ativo boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select perfil = 'admin' and esta_ativo;
$$;

create function public.calcular_nome_do_novo_usuario(email text, metadados jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(trim(metadados ->> 'nome'), ''),
    nullif(trim(metadados ->> 'full_name'), ''),
    split_part(email, '@', 1)
  );
$$;

-- before insert em auth.users: só e-mail do domínio da empresa.
create function public.validar_dominio_do_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null or not public.calcular_dominio_e_permitido(new.email) then
    perform public.lancar_erro_de_negocio('USUARIO_DOMINIO_INVALIDO', 'Use seu e-mail corporativo.');
  end if;
  return new;
end;
$$;

-- after insert em auth.users: cria o usuário sem perfil, ou admin se estiver
-- em config_app.emails_admin_iniciais. (Sem confirmar o e-mail, o Auth não deixa
-- entrar, então o perfil só vale depois da confirmação.)
create function public.criar_usuario_do_novo_cadastro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuario (id, nome, email, perfil)
  values (
    new.id,
    public.calcular_nome_do_novo_usuario(new.email, new.raw_user_meta_data),
    lower(new.email),
    case when public.calcular_e_admin_inicial(new.email) then 'admin'::public.perfil_usuario end
  );
  return new;
end;
$$;

create trigger validar_dominio_antes_do_cadastro
before insert on auth.users
for each row execute function public.validar_dominio_do_novo_usuario();

create trigger criar_usuario_apos_o_cadastro
after insert on auth.users
for each row execute function public.criar_usuario_do_novo_cadastro();

-- Travas de proteção dos admins (valem para qualquer caminho de escrita):
--   - ninguém altera o próprio perfil ou o próprio esta_ativo;
--   - o sistema nunca fica sem pelo menos um admin ativo.
create function public.validar_protecao_de_administradores()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() = old.id
     and (new.perfil is distinct from old.perfil or new.esta_ativo is distinct from old.esta_ativo) then
    perform public.lancar_erro_de_negocio(
      'USUARIO_AUTOALTERACAO',
      'Você não pode alterar o próprio perfil nem desativar a si mesmo.'
    );
  end if;

  if public.calcular_e_admin_ativo(old.perfil, old.esta_ativo)
     and not public.calcular_e_admin_ativo(new.perfil, new.esta_ativo) then
    -- Trava os admins ativos para que duas alterações simultâneas não zerem a lista.
    perform 1 from public.usuario where perfil = 'admin' and esta_ativo for update;

    if not exists (
      select 1 from public.usuario
      where id <> old.id and perfil = 'admin' and esta_ativo
    ) then
      perform public.lancar_erro_de_negocio(
        'USUARIO_ULTIMO_ADMIN',
        'O sistema precisa de pelo menos um administrador ativo.'
      );
    end if;
  end if;

  return new;
end;
$$;

create trigger proteger_administradores
before update on public.usuario
for each row execute function public.validar_protecao_de_administradores();

create trigger atualizar_usuario
before update on public.usuario
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_usuario
after insert or update on public.usuario
for each row execute function public.gravar_historico('id');

-- Contas que já existam no Auth antes desta migration.
insert into public.usuario (id, nome, email, perfil)
select
  conta.id,
  public.calcular_nome_do_novo_usuario(conta.email, conta.raw_user_meta_data),
  lower(conta.email),
  case when public.calcular_e_admin_inicial(conta.email) then 'admin'::public.perfil_usuario end
from auth.users conta
where conta.email is not null
on conflict (id) do nothing;

-- Perfil do usuário logado; null se não tiver perfil ou estiver inativo.
create function public.perfil_atual()
returns public.perfil_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select usuario.perfil
  from public.usuario
  where usuario.id = auth.uid() and usuario.esta_ativo;
$$;


-- -----------------------------------------------------------------------------
-- 7. CDs
-- -----------------------------------------------------------------------------

-- Sigla é opcional (nem todo CD tem), mas única quando preenchida.
create table public.cd (
  codigo text primary key check (codigo = upper(trim(codigo)) and codigo <> ''),
  sigla text unique check (sigla is null or (sigla = upper(trim(sigla)) and sigla <> '')),
  nome text not null check (trim(nome) <> ''),
  uf char(2) not null check (uf = upper(uf)),
  esta_ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger atualizar_cd
before update on public.cd
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_cd
after insert or update on public.cd
for each row execute function public.gravar_historico('codigo');

insert into public.cd (codigo, sigla, nome, uf) values
  ('1', 'VAR-SP', 'SP Varejo', 'SP'),
  ('62', 'ATA-SP', 'SP Atacado', 'SP'),
  ('67', 'ATA-RJ', 'Rio de Janeiro Atacado', 'RJ'),
  ('68', null, 'Recife', 'PE'),
  ('76', null, 'SP Varejo', 'SP'),
  ('78', null, 'São Paulo - Caixa Carimbada', 'SP'),
  ('79', null, 'Recife - Caixa Carimbada', 'PE'),
  ('83', null, 'CD ES', 'ES'),
  ('85', null, 'SP Atacado', 'SP'),
  ('DF01', null, 'PFS — DF01', 'DF'),
  ('RJ01', null, 'PFS — RJ01', 'RJ'),
  ('SP07', null, 'PFS — SP07', 'SP');


-- -----------------------------------------------------------------------------
-- 8. Produtos (colunas do CSV do ERP, normalizadas)
-- -----------------------------------------------------------------------------

create table public.produto (
  codigo integer primary key check (codigo > 0),
  descricao text not null check (trim(descricao) <> ''),
  situacao_do_produto text not null check (situacao_do_produto in ('ATIVO', 'INATIVO')),
  ean text,
  codigo_tuss text,
  ncm text,
  tipo_registro_anvisa text,
  descricao_tipo_registro_anvisa text,
  referencia_tributaria text,
  descricao_referencia_tributaria text,
  uf char(2),
  secao text,
  grupo text,
  sub_grupo text,
  tipo_de_conservacao text,
  via_de_administracao text,
  aplicacao boolean,
  laboratorio text,                      -- fornecedor
  preco_venda numeric(14, 2),
  desconto_padrao numeric(14, 4),
  preco_fabrica numeric(14, 2),
  preco_maximo numeric(14, 2),
  tipo_de_icms text,
  convenio_icms text,
  tributacao text,                       -- tributação exibida (ISENTO / TRIBUTADO)
  cmv numeric(14, 2) check (cmv is null or cmv >= 0),
  comprador text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index produto_por_situacao on public.produto (situacao_do_produto);
create index produto_por_laboratorio on public.produto (laboratorio);
create index produto_por_ean on public.produto (ean);

create trigger atualizar_produto
before update on public.produto
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_produto
after insert or update on public.produto
for each row execute function public.gravar_historico('codigo');


-- -----------------------------------------------------------------------------
-- 9. Notificações e fila de e-mail
-- -----------------------------------------------------------------------------

create table public.config_notificacao (
  evento text primary key check (evento in (
    'solicitacao_enviada', 'solicitacao_inativada', 'solicitacao_concluida', 'linha_nao_realizada'
  )),
  emails text[] not null default '{}',
  esta_ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.config_notificacao (evento) values
  ('solicitacao_enviada'),
  ('solicitacao_inativada'),
  ('solicitacao_concluida'),
  ('linha_nao_realizada');

create trigger atualizar_config_notificacao
before update on public.config_notificacao
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_config_notificacao
after insert or update on public.config_notificacao
for each row execute function public.gravar_historico('evento');

create table public.fila_email (
  id uuid primary key default gen_random_uuid(),
  evento text not null check (evento in (
    'solicitacao_enviada', 'solicitacao_inativada', 'solicitacao_concluida',
    'linha_nao_realizada', 'usuario_promovido_a_admin'
  )),
  destinatarios text[] not null check (cardinality(destinatarios) > 0),
  payload jsonb not null default '{}',
  status text not null default 'pendente' check (status in ('pendente', 'enviado', 'erro')),
  tentativas smallint not null default 0 check (tentativas >= 0),
  erro text,
  created_at timestamptz not null default now(),
  enviado_em timestamptz
);

create index fila_email_a_processar on public.fila_email (created_at) where status <> 'enviado';


-- -----------------------------------------------------------------------------
-- 10. RLS (só leitura pelo front)
-- -----------------------------------------------------------------------------

alter table public.config_app enable row level security;
alter table public.historico enable row level security;
alter table public.usuario enable row level security;
alter table public.cd enable row level security;
alter table public.produto enable row level security;
alter table public.config_notificacao enable row level security;
alter table public.fila_email enable row level security;

create policy usuario_leitura on public.usuario
for select to authenticated
using (id = (select auth.uid()) or (select public.perfil_atual()) = 'admin');

create policy cd_leitura on public.cd
for select to authenticated
using ((select public.perfil_atual()) is not null);

create policy produto_leitura on public.produto
for select to authenticated
using ((select public.perfil_atual()) is not null);

create policy config_app_leitura on public.config_app
for select to authenticated
using ((select public.perfil_atual()) = 'admin');

create policy config_notificacao_leitura on public.config_notificacao
for select to authenticated
using ((select public.perfil_atual()) = 'admin');

create policy fila_email_leitura on public.fila_email
for select to authenticated
using ((select public.perfil_atual()) = 'admin');

-- A leitura do histórico de solicitações pelo solicitante e pela operação entra
-- na migration de solicitações.
create policy historico_leitura_admin on public.historico
for select to authenticated
using ((select public.perfil_atual()) = 'admin');


-- -----------------------------------------------------------------------------
-- 11. Grants explícitos
-- -----------------------------------------------------------------------------

revoke all on table
  public.config_app, public.historico, public.usuario, public.cd,
  public.produto, public.config_notificacao, public.fila_email
from anon, authenticated;

grant select on table
  public.config_app, public.historico, public.usuario, public.cd,
  public.produto, public.config_notificacao, public.fila_email
to authenticated;

revoke all on sequence public.historico_id_seq from anon, authenticated;

-- Funções internas: ninguém de fora executa.
revoke all on function public.constantes_do_sistema() from public, anon, authenticated;
revoke all on function public.obter_constante_inteira(text) from public, anon, authenticated;
revoke all on function public.lancar_erro_de_negocio(text, text) from public, anon, authenticated;
revoke all on function public.marcar_data_de_alteracao() from public, anon, authenticated;
revoke all on function public.gravar_historico() from public, anon, authenticated;
revoke all on function public.calcular_dominio_e_permitido(text) from public, anon, authenticated;
revoke all on function public.calcular_e_admin_inicial(text) from public, anon, authenticated;
revoke all on function public.calcular_e_admin_ativo(public.perfil_usuario, boolean) from public, anon, authenticated;
revoke all on function public.calcular_nome_do_novo_usuario(text, jsonb) from public, anon, authenticated;
revoke all on function public.validar_dominio_do_novo_usuario() from public, anon, authenticated;
revoke all on function public.criar_usuario_do_novo_cadastro() from public, anon, authenticated;
revoke all on function public.validar_protecao_de_administradores() from public, anon, authenticated;

-- Usada pelas policies e pela guarda de rotas do front.
revoke all on function public.perfil_atual() from public, anon;
grant execute on function public.perfil_atual() to authenticated;
