-- =============================================================================
-- 0012: notificações por CD
--
-- Antes: uma lista de e-mails por evento (config_notificacao.emails), a mesma
-- para qualquer CD. Agora cada CD tem duas listas:
--   - emails_como_origem: recebem quando o CD é origem de alguma linha;
--   - emails_como_destino: recebem quando o CD é destino de alguma linha.
-- Cada evento continua gerando um e-mail só, com a solicitação inteira, para o
-- solicitante + a união das listas dos CDs das linhas da solicitação (todos os
-- eventos, inclusive os de retorno). O evento continua podendo ser desligado
-- (config_notificacao.esta_ativo); a lista por evento sai.
--
-- 1. Tabela cd_notificacao (RLS, leitura do admin, histórico).
-- 2. calcular_destinatarios_dos_cds / calcular_destinatarios_do_evento.
-- 3. As três funções que enfileiram e-mail de solicitação passam a usar a nova
--    regra; calcular_destinatarios_configurados sai.
-- 4. RPCs do admin: salvar_notificacao_do_cd e ligar_notificacao (troca
--    salvar_config_notificacao). A coluna config_notificacao.emails sai: os
--    valores antigos continuam no historico.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. E-mails por CD
-- -----------------------------------------------------------------------------

-- CD sem linha aqui = nenhuma lista. A linha nasce no primeiro salvar.
create table public.cd_notificacao (
  cd_codigo text primary key references public.cd (codigo),
  emails_como_origem text[] not null default '{}',
  emails_como_destino text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger atualizar_cd_notificacao
before update on public.cd_notificacao
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_cd_notificacao
after insert or update on public.cd_notificacao
for each row execute function public.gravar_historico('cd_codigo');

alter table public.cd_notificacao enable row level security;

create policy cd_notificacao_leitura on public.cd_notificacao
for select to authenticated
using ((select public.perfil_atual()) = 'admin');

revoke all on table public.cd_notificacao from anon, authenticated;
grant select on table public.cd_notificacao to authenticated;


-- -----------------------------------------------------------------------------
-- 2. Destinatários
-- -----------------------------------------------------------------------------

-- Listas de origem dos CDs de origem + listas de destino dos CDs de destino das
-- linhas da solicitação, normalizadas (sem repetidos). Não inclui o solicitante.
create function public.calcular_destinatarios_dos_cds(id_da_solicitacao uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select public.calcular_lista_de_emails(array(
    select unnest(notificacao.emails_como_origem)
    from public.cd_notificacao notificacao
    where notificacao.cd_codigo in (
      select item.origem_cd from public.solicitacao_item item
      where item.solicitacao_id = calcular_destinatarios_dos_cds.id_da_solicitacao
    )
    union all
    select unnest(notificacao.emails_como_destino)
    from public.cd_notificacao notificacao
    where notificacao.cd_codigo in (
      select item.destino_cd from public.solicitacao_item item
      where item.solicitacao_id = calcular_destinatarios_dos_cds.id_da_solicitacao
    )
  ));
$$;

-- Destinatários do evento para a solicitação; null se o evento estiver desligado.
create function public.calcular_destinatarios_do_evento(evento text, id_da_solicitacao uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when configuracao.esta_ativo
      then public.calcular_destinatarios_dos_cds(calcular_destinatarios_do_evento.id_da_solicitacao)
  end
  from public.config_notificacao configuracao
  where configuracao.evento = calcular_destinatarios_do_evento.evento;
$$;


-- -----------------------------------------------------------------------------
-- 3. Quem enfileira passa a usar os CDs
-- -----------------------------------------------------------------------------

-- Envio: solicitante + CDs (se o evento estiver ligado).
create or replace function public.enfileirar_email_de_solicitacao_enviada(id_da_solicitacao uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinatarios text[] := public.calcular_destinatarios_do_evento('solicitacao_enviada', id_da_solicitacao);
  dados jsonb := public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao);
begin
  if destinatarios is null then
    return null;
  end if;
  return public.enfileirar_email(
    'solicitacao_enviada',
    destinatarios || (dados ->> 'solicitante_email'),
    dados
  );
end;
$$;

-- Retorno (concluída, linha não realizada): solicitante + CDs.
create or replace function public.enfileirar_email_da_solicitacao(evento text, id_da_solicitacao uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinatarios text[] := public.calcular_destinatarios_do_evento(evento, id_da_solicitacao);
  dados jsonb := public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao);
begin
  if destinatarios is null then
    return null;
  end if;
  return public.enfileirar_email(evento, destinatarios || (dados ->> 'solicitante_email'), dados);
end;
$$;

-- Inativação: só os CDs (quem inativa é o próprio solicitante). Rascunho não
-- avisa ninguém (a operação nunca o viu). Retorno: { "fila_email_id": uuid | null }.
create or replace function public.inativar_solicitacao(id_da_solicitacao uuid, motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
  id_do_email uuid;
begin
  perform public.validar_solicitacao_pode_ser_inativada(registro, motivo);
  perform public.marcar_solicitacao_como_inativa(id_da_solicitacao, motivo);

  if registro.status <> 'rascunho' then
    id_do_email := public.enfileirar_email(
      'solicitacao_inativada',
      public.calcular_destinatarios_do_evento('solicitacao_inativada', id_da_solicitacao),
      public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao)
    );
  end if;
  return jsonb_build_object('fila_email_id', id_do_email);
end;
$$;

drop function public.calcular_destinatarios_configurados(text);


-- -----------------------------------------------------------------------------
-- 4. RPCs do admin
-- -----------------------------------------------------------------------------

create function public.validar_cd_existe(codigo text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cd where cd.codigo = validar_cd_existe.codigo) then
    perform public.lancar_erro_de_negocio('CD_INEXISTENTE', 'CD não encontrado.');
  end if;
end;
$$;

create function public.salvar_notificacao_do_cd(
  cd_codigo text,
  emails_como_origem text[],
  emails_como_destino text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  codigo_normalizado text := upper(trim(salvar_notificacao_do_cd.cd_codigo));
  lista_de_origem text[] := public.calcular_lista_de_emails(emails_como_origem);
  lista_de_destino text[] := public.calcular_lista_de_emails(emails_como_destino);
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_cd_existe(codigo_normalizado);
  perform public.validar_lista_de_emails(lista_de_origem);
  perform public.validar_lista_de_emails(lista_de_destino);

  insert into public.cd_notificacao as atual (cd_codigo, emails_como_origem, emails_como_destino)
  values (codigo_normalizado, lista_de_origem, lista_de_destino)
  on conflict on constraint cd_notificacao_pkey do update set
    emails_como_origem = excluded.emails_como_origem,
    emails_como_destino = excluded.emails_como_destino;
end;
$$;

-- Liga ou desliga o evento (para todos os CDs).
create function public.ligar_notificacao(evento text, esta_ativo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  update public.config_notificacao
  set esta_ativo = coalesce(ligar_notificacao.esta_ativo, true)
  where config_notificacao.evento = ligar_notificacao.evento;

  if not found then
    perform public.lancar_erro_de_negocio('CONFIG_EVENTO_INEXISTENTE', 'Evento de notificação desconhecido.');
  end if;
end;
$$;

drop function public.salvar_config_notificacao(text, text[], boolean);
alter table public.config_notificacao drop column emails;


-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function public.calcular_destinatarios_dos_cds(uuid) from public, anon, authenticated;
revoke all on function public.calcular_destinatarios_do_evento(text, uuid) from public, anon, authenticated;
revoke all on function public.enfileirar_email_de_solicitacao_enviada(uuid) from public, anon, authenticated;
revoke all on function public.enfileirar_email_da_solicitacao(text, uuid) from public, anon, authenticated;
revoke all on function public.validar_cd_existe(text) from public, anon, authenticated;

revoke all on function public.inativar_solicitacao(uuid, text) from public, anon;
revoke all on function public.salvar_notificacao_do_cd(text, text[], text[]) from public, anon;
revoke all on function public.ligar_notificacao(text, boolean) from public, anon;
grant execute on function public.inativar_solicitacao(uuid, text) to authenticated;
grant execute on function public.salvar_notificacao_do_cd(text, text[], text[]) to authenticated;
grant execute on function public.ligar_notificacao(text, boolean) to authenticated;
