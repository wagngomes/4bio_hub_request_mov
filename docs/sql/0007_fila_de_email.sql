-- =============================================================================
-- 0007_fila_de_email.sql: processamento da fila de e-mail (T9)
--
-- Quem envia é o servidor do app (server function e rota agendada), com a
-- service role. O banco só guarda a fila e as regras:
--
-- 1. fila_email ganha processando_desde (reserva) e ultima_tentativa_em.
-- 2. Constantes: quantos e-mails por rodada e quando uma reserva expira.
-- 3. O conteúdo do e-mail da solicitação passa a levar as linhas, com o
--    resultado de cada uma (foto do momento em que o e-mail é enfileirado).
-- 4. reservar_emails_para_envio: pega os e-mails a enviar (pendentes ou com
--    erro, abaixo do máximo de tentativas), conta a tentativa e os reserva.
--    "for update skip locked" + reserva: o envio na hora (depois da RPC) e a
--    rodada agendada nunca mandam o mesmo e-mail duas vezes.
-- 5. marcar_email_como_enviado / marcar_email_com_erro: resultado do envio.
--    Os três (4 e 5) só para a service role.
-- 6. reenviar_email (admin): zera as tentativas de um e-mail com erro, para a
--    tela "E-mails com erro".
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Reserva na fila
-- -----------------------------------------------------------------------------

alter table public.fila_email
  add column processando_desde timestamptz,
  add column ultima_tentativa_em timestamptz;


-- -----------------------------------------------------------------------------
-- 2. Constantes (acrescenta as da fila de e-mail)
-- -----------------------------------------------------------------------------

create or replace function public.constantes_do_sistema()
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
    'maximo_de_tentativas_de_email', 3,
    'fuso_horario_do_sistema', 'America/Sao_Paulo',
    'digitos_da_numeracao', 4,
    'emails_por_rodada_de_envio', 20,
    'minutos_para_expirar_reserva_de_email', 10,
    'tamanho_maximo_do_erro_de_email', 1000
  );
$$;


-- -----------------------------------------------------------------------------
-- 3. Conteúdo do e-mail da solicitação, com as linhas
-- -----------------------------------------------------------------------------

create or replace function public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'solicitacao_id', solicitacao.id,
    'numero', solicitacao.numero,
    'titulo', solicitacao.titulo,
    'status', solicitacao.status,
    'solicitante_nome', usuario.nome,
    'solicitante_email', usuario.email,
    'motivo_inativacao', solicitacao.motivo_inativacao,
    'linhas', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'linha', item.linha,
          'produto_codigo', item.produto_codigo,
          'produto_descricao', produto.descricao,
          'origem_codigo', origem.codigo,
          'origem_nome', origem.nome,
          'destino_codigo', destino.codigo,
          'destino_nome', destino.nome,
          'quantidade_solicitada', item.quantidade_solicitada,
          'status', item.status,
          'quantidade_executada', item.quantidade_executada,
          'motivo', item.motivo
        )
        order by item.linha
      )
      from public.solicitacao_item item
      join public.produto on produto.codigo = item.produto_codigo
      join public.cd origem on origem.codigo = item.origem_cd
      join public.cd destino on destino.codigo = item.destino_cd
      where item.solicitacao_id = solicitacao.id
    ), '[]'::jsonb)
  )
  from public.solicitacao
  join public.usuario on usuario.id = solicitacao.criado_por
  where solicitacao.id = id_da_solicitacao;
$$;


-- -----------------------------------------------------------------------------
-- 4. Reserva dos e-mails a enviar (service role)
-- -----------------------------------------------------------------------------

-- ids_dos_emails null = rodada agendada (os mais antigos primeiro);
-- com ids = envio na hora, só daqueles e-mails.
create function public.reservar_emails_para_envio(ids_dos_emails uuid[] default null)
returns setof public.fila_email
language sql
security definer
set search_path = ''
as $$
  with escolhidos as (
    select fila_email.id
    from public.fila_email
    where fila_email.status <> 'enviado'
      and fila_email.tentativas < public.obter_constante_inteira('maximo_de_tentativas_de_email')
      and (
        fila_email.processando_desde is null
        or fila_email.processando_desde < now() - make_interval(
          mins => public.obter_constante_inteira('minutos_para_expirar_reserva_de_email')
        )
      )
      and (ids_dos_emails is null or fila_email.id = any (ids_dos_emails))
    order by fila_email.created_at
    limit public.obter_constante_inteira('emails_por_rodada_de_envio')
    for update skip locked
  )
  update public.fila_email
  set processando_desde = now(),
      ultima_tentativa_em = now(),
      tentativas = fila_email.tentativas + 1
  from escolhidos
  where fila_email.id = escolhidos.id
  returning fila_email.*;
$$;


-- -----------------------------------------------------------------------------
-- 5. Resultado do envio (service role)
-- -----------------------------------------------------------------------------

create function public.marcar_email_como_enviado(id_do_email uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fila_email
  set status = 'enviado', enviado_em = now(), erro = null, processando_desde = null
  where fila_email.id = id_do_email;
$$;

create function public.marcar_email_com_erro(id_do_email uuid, erro text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fila_email
  set status = 'erro',
      erro = left(
        coalesce(nullif(trim(marcar_email_com_erro.erro), ''), 'Erro sem descrição.'),
        public.obter_constante_inteira('tamanho_maximo_do_erro_de_email')
      ),
      processando_desde = null
  where fila_email.id = id_do_email;
$$;


-- -----------------------------------------------------------------------------
-- 6. Reenvio pelo admin
-- -----------------------------------------------------------------------------

create function public.validar_email_pode_ser_reenviado(id_do_email uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  status_atual text;
begin
  select fila_email.status into status_atual
  from public.fila_email
  where fila_email.id = id_do_email;

  if status_atual is null then
    perform public.lancar_erro_de_negocio('EMAIL_NAO_ENCONTRADO', 'E-mail não encontrado.');
  end if;
  if status_atual = 'enviado' then
    perform public.lancar_erro_de_negocio('EMAIL_JA_ENVIADO', 'Este e-mail já foi enviado.');
  end if;
end;
$$;

create function public.marcar_email_para_reenvio(id_do_email uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fila_email
  set status = 'pendente', tentativas = 0, erro = null, processando_desde = null
  where fila_email.id = id_do_email;
$$;

-- Devolve o id, para o front pedir o envio na hora.
create function public.reenviar_email(id_do_email uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_email_pode_ser_reenviado(id_do_email);
  perform public.marcar_email_para_reenvio(id_do_email);
  return id_do_email;
end;
$$;


-- -----------------------------------------------------------------------------
-- 7. Grants
-- -----------------------------------------------------------------------------

-- create or replace mantém os grants; repetido aqui por clareza.
revoke all on function public.calcular_dados_do_email_da_solicitacao(uuid) from public, anon, authenticated;

-- Internas.
revoke all on function public.validar_email_pode_ser_reenviado(uuid) from public, anon, authenticated;
revoke all on function public.marcar_email_para_reenvio(uuid) from public, anon, authenticated;

-- Só o servidor do app (service role).
revoke all on function public.reservar_emails_para_envio(uuid[]) from public, anon, authenticated;
revoke all on function public.marcar_email_como_enviado(uuid) from public, anon, authenticated;
revoke all on function public.marcar_email_com_erro(uuid, text) from public, anon, authenticated;
grant execute on function public.reservar_emails_para_envio(uuid[]) to service_role;
grant execute on function public.marcar_email_como_enviado(uuid) to service_role;
grant execute on function public.marcar_email_com_erro(uuid, text) to service_role;

-- Pública (admin; o perfil é validado dentro).
revoke all on function public.reenviar_email(uuid) from public, anon;
grant execute on function public.reenviar_email(uuid) to authenticated;
