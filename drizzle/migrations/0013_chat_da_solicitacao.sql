-- =============================================================================
-- 0014: chat da solicitação
--
-- Conversa assíncrona dentro de cada solicitação (página da solicitação).
-- Escreve e lê quem vê a solicitação: o solicitante (o comercial só nas
-- próprias), planejamento, operação e admin. Rascunho não tem chat (só o dono
-- o vê). Mensagens não são editadas nem apagadas.
--
-- Sem e-mail: cada usuário tem um "lido até" por solicitação, e as telas mostram
-- quantas mensagens dos outros chegaram depois disso.
--
-- 1. Constante do tamanho da mensagem.
-- 2. Quem vê a solicitação: a regra sai da policy solicitacao_leitura para a
--    função calcular_usuario_ve_solicitacao (a policy e as RPCs usam a mesma).
-- 3. Tabelas solicitacao_mensagem e solicitacao_mensagem_leitura (RLS).
-- 4. Views solicitacao_mensagem_detalhada e resumo_das_mensagens_da_solicitacao.
-- 5. RPCs: enviar_mensagem e marcar_mensagens_como_lidas.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Constantes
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
    'tamanho_maximo_do_erro_de_email', 1000,
    'horas_do_primeiro_periodo_do_relatorio', 24,
    'solicitacoes_mais_antigas_no_relatorio', 10,
    'tamanho_maximo_da_mensagem', 2000
  );
$$;


-- -----------------------------------------------------------------------------
-- 2. Quem vê a solicitação (uma regra, um lugar)
-- -----------------------------------------------------------------------------

-- Dono vê as próprias (inclusive rascunho). Planejamento, operação e admin veem
-- todas as enviadas. Comercial só vê as próprias.
create function public.calcular_usuario_ve_solicitacao(
  criado_por uuid,
  status public.status_solicitacao,
  id_do_usuario uuid,
  perfil public.perfil_usuario
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (criado_por = id_do_usuario and perfil is not null)
    or (perfil in ('planejamento', 'operacao', 'admin') and status <> 'rascunho'),
    false
  );
$$;

drop policy solicitacao_leitura on public.solicitacao;

create policy solicitacao_leitura on public.solicitacao
for select to authenticated
using (
  public.calcular_usuario_ve_solicitacao(
    criado_por, status, (select auth.uid()), (select public.perfil_atual())
  )
);


-- -----------------------------------------------------------------------------
-- 3. Mensagens e leitura
-- -----------------------------------------------------------------------------

-- O tamanho máximo é validado na RPC (constantes_do_sistema).
create table public.solicitacao_mensagem (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references public.solicitacao (id) on delete cascade,
  autor_id uuid not null references public.usuario (id),
  texto text not null check (btrim(texto) <> ''),
  -- clock_timestamp: duas mensagens na mesma transação ainda ficam em ordem.
  created_at timestamptz not null default clock_timestamp()
);

create index solicitacao_mensagem_por_solicitacao
on public.solicitacao_mensagem (solicitacao_id, created_at);

alter table public.solicitacao_mensagem enable row level security;

-- A mensagem segue a visibilidade da solicitação (o RLS da subconsulta se aplica).
create policy solicitacao_mensagem_leitura on public.solicitacao_mensagem
for select to authenticated
using (exists (
  select 1 from public.solicitacao where solicitacao.id = solicitacao_mensagem.solicitacao_id
));

revoke all on table public.solicitacao_mensagem from anon, authenticated;
grant select on table public.solicitacao_mensagem to authenticated;

-- "Lido até": mensagens dos outros depois deste instante contam como não lidas.
create table public.solicitacao_mensagem_leitura (
  solicitacao_id uuid not null references public.solicitacao (id) on delete cascade,
  usuario_id uuid not null references public.usuario (id),
  lida_ate timestamptz not null,
  primary key (solicitacao_id, usuario_id)
);

alter table public.solicitacao_mensagem_leitura enable row level security;

create policy solicitacao_mensagem_leitura_propria on public.solicitacao_mensagem_leitura
for select to authenticated
using (usuario_id = (select auth.uid()));

revoke all on table public.solicitacao_mensagem_leitura from anon, authenticated;
grant select on table public.solicitacao_mensagem_leitura to authenticated;

-- Perfil de outro usuário (o RLS de usuario só deixa ler a si mesmo): expõe só o perfil.
create function public.calcular_perfil_do_usuario(id_do_usuario uuid)
returns public.perfil_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select usuario.perfil
  from public.usuario
  where usuario.id = id_do_usuario
    and public.perfil_atual() is not null;
$$;


-- -----------------------------------------------------------------------------
-- 4. Views (security invoker: o RLS de quem consulta vale)
-- -----------------------------------------------------------------------------

create view public.solicitacao_mensagem_detalhada
with (security_invoker = true)
as
select
  mensagem.id,
  mensagem.solicitacao_id,
  mensagem.autor_id,
  public.calcular_nome_do_usuario(mensagem.autor_id) as autor_nome,
  public.calcular_perfil_do_usuario(mensagem.autor_id) as autor_perfil,
  mensagem.texto,
  mensagem.created_at,
  mensagem.autor_id = (select auth.uid()) as e_minha
from public.solicitacao_mensagem mensagem;

revoke all on table public.solicitacao_mensagem_detalhada from anon, authenticated;
grant select on table public.solicitacao_mensagem_detalhada to authenticated;

-- Por solicitação com mensagens: total, não lidas (dos outros, depois do "lido
-- até" de quem consulta) e a data da última.
create view public.resumo_das_mensagens_da_solicitacao
with (security_invoker = true)
as
select
  mensagem.solicitacao_id,
  count(*) as quantidade_de_mensagens,
  count(*) filter (
    where mensagem.autor_id <> (select auth.uid())
      and mensagem.created_at > coalesce(leitura.lida_ate, '-infinity'::timestamptz)
  ) as quantidade_nao_lida,
  max(mensagem.created_at) as ultima_mensagem_em
from public.solicitacao_mensagem mensagem
left join public.solicitacao_mensagem_leitura leitura
  on leitura.solicitacao_id = mensagem.solicitacao_id
  and leitura.usuario_id = (select auth.uid())
group by mensagem.solicitacao_id;

revoke all on table public.resumo_das_mensagens_da_solicitacao from anon, authenticated;
grant select on table public.resumo_das_mensagens_da_solicitacao to authenticated;


-- -----------------------------------------------------------------------------
-- 5. RPCs
-- -----------------------------------------------------------------------------

-- Qualquer perfil, desde que veja a solicitação. Quem não vê recebe "não
-- encontrada" (não revela que ela existe).
create function public.exigir_solicitacao_visivel(id_da_solicitacao uuid)
returns public.solicitacao
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  perfil public.perfil_usuario := public.exigir_perfil(
    array['planejamento', 'comercial', 'operacao', 'admin']::public.perfil_usuario[]
  );
  registro public.solicitacao;
begin
  select * into registro from public.solicitacao where solicitacao.id = id_da_solicitacao;
  if registro.id is null
     or not public.calcular_usuario_ve_solicitacao(registro.criado_por, registro.status, auth.uid(), perfil) then
    perform public.lancar_erro_de_negocio('SOL_INEXISTENTE', 'Solicitação não encontrada.');
  end if;
  return registro;
end;
$$;

create function public.validar_mensagem(registro public.solicitacao, texto text)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  tamanho_maximo integer := (public.constantes_do_sistema() ->> 'tamanho_maximo_da_mensagem')::integer;
begin
  if registro.status = 'rascunho' then
    perform public.lancar_erro_de_negocio('MSG_RASCUNHO', 'Envie a solicitação antes de conversar sobre ela.');
  end if;
  if coalesce(btrim(texto, E' \t\r\n'), '') = '' then
    perform public.lancar_erro_de_negocio('MSG_VAZIA', 'Escreva a mensagem.');
  end if;
  if char_length(btrim(texto, E' \t\r\n')) > tamanho_maximo then
    perform public.lancar_erro_de_negocio(
      'MSG_MUITO_LONGA',
      format('A mensagem passa de %s caracteres.', tamanho_maximo)
    );
  end if;
end;
$$;

-- Só avança: uma marcação antiga nunca volta o "lido até".
create function public.marcar_mensagens_lidas_ate(id_da_solicitacao uuid, id_do_usuario uuid, instante timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.solicitacao_mensagem_leitura (solicitacao_id, usuario_id, lida_ate)
  values (id_da_solicitacao, id_do_usuario, instante)
  on conflict (solicitacao_id, usuario_id)
  do update set lida_ate = greatest(solicitacao_mensagem_leitura.lida_ate, excluded.lida_ate);
$$;

create function public.enviar_mensagem(id_da_solicitacao uuid, texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_solicitacao_visivel(id_da_solicitacao);
  mensagem public.solicitacao_mensagem;
begin
  perform public.validar_mensagem(registro, texto);
  insert into public.solicitacao_mensagem (solicitacao_id, autor_id, texto)
  values (registro.id, auth.uid(), btrim(texto, E' \t\r\n'))
  returning * into mensagem;
  -- Quem escreve leu tudo até a própria mensagem.
  perform public.marcar_mensagens_lidas_ate(registro.id, auth.uid(), mensagem.created_at);
  return mensagem.id;
end;
$$;

create function public.marcar_mensagens_como_lidas(id_da_solicitacao uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_solicitacao_visivel(id_da_solicitacao);
begin
  perform public.marcar_mensagens_lidas_ate(registro.id, auth.uid(), clock_timestamp());
end;
$$;


-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

-- Pura e usada na policy de solicitacao: quem consulta precisa poder executá-la.
revoke all on function public.calcular_usuario_ve_solicitacao(uuid, public.status_solicitacao, uuid, public.perfil_usuario) from public, anon;
grant execute on function public.calcular_usuario_ve_solicitacao(uuid, public.status_solicitacao, uuid, public.perfil_usuario) to authenticated;

-- Usada pela view (security invoker), como calcular_nome_do_usuario.
revoke all on function public.calcular_perfil_do_usuario(uuid) from public, anon;
grant execute on function public.calcular_perfil_do_usuario(uuid) to authenticated;

revoke all on function public.exigir_solicitacao_visivel(uuid) from public, anon, authenticated;
revoke all on function public.validar_mensagem(public.solicitacao, text) from public, anon, authenticated;
revoke all on function public.marcar_mensagens_lidas_ate(uuid, uuid, timestamptz) from public, anon, authenticated;

revoke all on function public.enviar_mensagem(uuid, text) from public, anon;
revoke all on function public.marcar_mensagens_como_lidas(uuid) from public, anon;
grant execute on function public.enviar_mensagem(uuid, text) to authenticated;
grant execute on function public.marcar_mensagens_como_lidas(uuid) to authenticated;
