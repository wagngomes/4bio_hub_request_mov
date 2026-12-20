-- =============================================================================
-- 0013: relatórios por e-mail
--
-- O admin cria relatórios (página Relatórios): nome, destinatários, dias da
-- semana, horário, filtro opcional de CDs e os blocos, na ordem em que aparecem
-- no e-mail. O workflow da fila de e-mail (a cada 5 minutos) chama
-- enfileirar_relatorios_devidos() antes de enviar: cada relatório na hora vira
-- um e-mail na fila (evento 'relatorio') com os dados prontos no payload. O
-- servidor monta o corpo (resumo visual) e o Excel anexo (uma aba por bloco,
-- linha a linha por produto).
--
-- Período dos blocos "no período": desde o último envio do relatório; no
-- primeiro envio, as últimas 24 horas. Intervalo (início, fim]: o próximo envio
-- começa exatamente onde o anterior terminou, sem contar nada duas vezes. O relatório sai uma vez por dia, nos dias
-- marcados, na primeira rodada a partir do horário (Brasília).
--
-- Filtro de CDs: vazio = todos. Com filtro, contam só as linhas com origem ou
-- destino num dos CDs (e os lotes da rota com um deles).
--
-- 1. Constantes, tipos de bloco e fila_email aceitando 'relatorio'.
-- 2. Tabela relatorio (RLS, leitura do admin, histórico).
-- 3. View linha_do_relatorio (base de todos os blocos; ninguém lê direto).
-- 4. Blocos (calcular_bloco_*) e calcular_dados_do_relatorio.
-- 5. Agenda: calcular_relatorio_esta_na_hora, enfileirar_relatorios_devidos.
-- 6. RPCs do admin: salvar, excluir, prévia, enviar agora.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Constantes e tipos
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
    'solicitacoes_mais_antigas_no_relatorio', 10
  );
$$;

-- Espelho em src/dominio/relatorio.ts (TIPOS_DE_BLOCO).
create function public.calcular_tipos_de_bloco_do_relatorio()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'resumo_em_numeros',
    'solicitacoes_em_aberto',
    'solicitacoes_enviadas_no_periodo',
    'solicitacoes_processadas_no_periodo',
    'status_na_fila',
    'lotes_abertos',
    'linhas_nao_realizadas',
    'solicitacoes_mais_antigas'
  ]::text[];
$$;

alter table public.fila_email drop constraint fila_email_evento_check;
alter table public.fila_email add constraint fila_email_evento_check check (evento in (
  'solicitacao_enviada', 'solicitacao_inativada', 'solicitacao_concluida',
  'linha_nao_realizada', 'usuario_promovido_a_admin', 'relatorio'
));


-- -----------------------------------------------------------------------------
-- 2. Relatórios
-- -----------------------------------------------------------------------------

-- dias_da_semana: 0 = domingo ... 6 = sábado (extract(dow)). horario: Brasília.
create table public.relatorio (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (trim(nome) <> ''),
  destinatarios text[] not null check (cardinality(destinatarios) > 0),
  dias_da_semana smallint[] not null
    check (cardinality(dias_da_semana) > 0 and dias_da_semana <@ '{0,1,2,3,4,5,6}'::smallint[]),
  horario time not null,
  blocos text[] not null
    check (cardinality(blocos) > 0 and blocos <@ public.calcular_tipos_de_bloco_do_relatorio()),
  cds text[] not null default '{}',
  esta_ativo boolean not null default true,
  ultimo_envio_em timestamptz,
  criado_por uuid references public.usuario (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger atualizar_relatorio
before update on public.relatorio
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_relatorio
after insert or update or delete on public.relatorio
for each row execute function public.gravar_historico('id');

alter table public.relatorio enable row level security;

create policy relatorio_leitura on public.relatorio
for select to authenticated
using ((select public.perfil_atual()) = 'admin');

revoke all on table public.relatorio from anon, authenticated;
grant select on table public.relatorio to authenticated;


-- -----------------------------------------------------------------------------
-- 3. Linha do relatório (base dos blocos)
--    security_invoker: quem consulta é sempre uma função security definer; o
--    front não tem grant.
-- -----------------------------------------------------------------------------

create view public.linha_do_relatorio
with (security_invoker = true)
as
select
  item.id as item_id,
  item.solicitacao_id,
  solicitacao.numero as solicitacao_numero,
  solicitacao.titulo as solicitacao_titulo,
  solicitacao.status as solicitacao_status,
  solicitacao.enviada_em as solicitacao_enviada_em,
  usuario.nome as solicitante_nome,
  -- numero_da_linha (e não linha): os apelidos "linha" das funções abaixo são o
  -- registro inteiro, e uma coluna com o mesmo nome tomaria o lugar dele.
  item.linha as numero_da_linha,
  item.produto_codigo,
  produto.descricao as produto_descricao,
  produto.laboratorio as produto_laboratorio,
  produto.tributacao as produto_tributacao,
  item.origem_cd,
  origem.nome as origem_nome,
  item.destino_cd,
  destino.nome as destino_nome,
  item.quantidade_solicitada,
  item.quantidade_executada,
  item.cmv_unitario,
  item.quantidade_solicitada * item.cmv_unitario as valor,
  item.quantidade_executada * item.cmv_unitario as valor_executado,
  item.status,
  item.motivo,
  item.executado_em,
  item.lote_id,
  lote.numero as lote_numero,
  execucao.status as execucao_status,
  execucao.fechada_em as execucao_fechada_em
from public.solicitacao_item item
join public.solicitacao on solicitacao.id = item.solicitacao_id
join public.usuario on usuario.id = solicitacao.criado_por
join public.produto on produto.codigo = item.produto_codigo
join public.cd origem on origem.codigo = item.origem_cd
join public.cd destino on destino.codigo = item.destino_cd
left join public.lote on lote.id = item.lote_id
left join public.execucao on execucao.id = item.execucao_id
where solicitacao.status <> 'rascunho';

revoke all on table public.linha_do_relatorio from anon, authenticated;

-- Filtro de CDs: vazio = todas as linhas.
create function public.calcular_linha_entra_no_relatorio(origem_cd text, destino_cd text, cds text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(coalesce(cds, '{}')) = 0 or origem_cd = any (cds) or destino_cd = any (cds);
$$;

-- A linha como vai para o payload (e para o Excel).
create function public.calcular_json_da_linha_do_relatorio(linha public.linha_do_relatorio)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'solicitacao_numero', linha.solicitacao_numero,
    'solicitacao_titulo', linha.solicitacao_titulo,
    'solicitacao_status', linha.solicitacao_status,
    'solicitante_nome', linha.solicitante_nome,
    'linha', linha.numero_da_linha,
    'produto_codigo', linha.produto_codigo,
    'produto_descricao', linha.produto_descricao,
    'produto_laboratorio', linha.produto_laboratorio,
    'produto_tributacao', linha.produto_tributacao,
    'origem_codigo', linha.origem_cd,
    'origem_nome', linha.origem_nome,
    'destino_codigo', linha.destino_cd,
    'destino_nome', linha.destino_nome,
    'quantidade_solicitada', linha.quantidade_solicitada,
    'quantidade_executada', linha.quantidade_executada,
    'cmv_unitario', linha.cmv_unitario,
    'valor', linha.valor,
    'valor_executado', linha.valor_executado,
    'status', linha.status,
    'motivo', linha.motivo,
    'executado_em', linha.executado_em,
    'lote_numero', linha.lote_numero
  );
$$;

-- Linhas em JSON, na ordem do envio da solicitação.
create function public.calcular_json_das_linhas(linhas public.linha_do_relatorio[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    public.calcular_json_da_linha_do_relatorio(linha)
    order by linha.solicitacao_enviada_em, linha.solicitacao_numero, linha.numero_da_linha
  ), '[]')
  from unnest(linhas) linha;
$$;

-- Uma solicitação (resumo) a partir das linhas dela que entram no bloco.
create function public.calcular_json_das_solicitacoes(linhas public.linha_do_relatorio[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  with por_solicitacao as (
    select
      linha.solicitacao_id,
      min(linha.solicitacao_numero) as numero,
      min(linha.solicitacao_titulo) as titulo,
      min(linha.solicitante_nome) as solicitante,
      min(linha.solicitacao_status::text) as status,
      min(linha.solicitacao_enviada_em) as enviada_em,
      count(*) as linhas,
      count(*) filter (where linha.status = 'pendente' and linha.lote_id is null) as pendentes,
      count(*) filter (where linha.status = 'em_processamento') as em_lote,
      count(*) filter (where linha.status = 'transferido') as transferidas,
      count(*) filter (where linha.status = 'transferido_parcial') as parciais,
      count(*) filter (where linha.status = 'nao_realizado') as nao_realizadas,
      coalesce(sum(linha.valor), 0) as valor,
      coalesce(sum(linha.valor_executado), 0) as valor_executado
    from unnest(linhas) linha
    group by linha.solicitacao_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'numero', numero,
    'titulo', titulo,
    'solicitante', solicitante,
    'status', status,
    'enviada_em', enviada_em,
    'dias_em_aberto', case when status in ('enviada', 'em_execucao')
      then public.calcular_data_de_hoje()
        - (enviada_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
    end,
    'linhas', linhas,
    'pendentes', pendentes,
    'em_lote', em_lote,
    'transferidas', transferidas,
    'parciais', parciais,
    'nao_realizadas', nao_realizadas,
    'valor', valor,
    'valor_executado', valor_executado
  ) order by enviada_em, numero), '[]')
  from por_solicitacao;
$$;


-- -----------------------------------------------------------------------------
-- 4. Blocos
-- -----------------------------------------------------------------------------

create function public.calcular_linhas_em_aberto(cds text[])
returns public.linha_do_relatorio[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(linha), '{}')
  from public.linha_do_relatorio linha
  where linha.solicitacao_status in ('enviada', 'em_execucao')
    and public.calcular_linha_entra_no_relatorio(linha.origem_cd, linha.destino_cd, cds);
$$;

create function public.calcular_linhas_processadas(cds text[], inicio timestamptz, fim timestamptz)
returns public.linha_do_relatorio[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(linha), '{}')
  from public.linha_do_relatorio linha
  where linha.execucao_status = 'fechada'
    and linha.execucao_fechada_em > inicio and linha.execucao_fechada_em <= fim
    and public.calcular_linha_entra_no_relatorio(linha.origem_cd, linha.destino_cd, cds);
$$;

create function public.calcular_bloco_resumo_em_numeros(cds text[], inicio timestamptz, fim timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with abertas as (select unnest(public.calcular_linhas_em_aberto(cds)) linha),
  processadas as (select unnest(public.calcular_linhas_processadas(cds, inicio, fim)) linha),
  lotes as (
    select lote.status
    from public.lote
    where lote.status in ('aberto', 'importado')
      and public.calcular_linha_entra_no_relatorio(lote.origem_cd, lote.destino_cd, cds)
  ),
  mais_antiga as (
    select (linha).solicitacao_numero as numero, (linha).solicitacao_enviada_em as enviada_em
    from abertas
    order by (linha).solicitacao_enviada_em, (linha).solicitacao_numero
    limit 1
  )
  select jsonb_build_object(
    'tipo', 'resumo_em_numeros',
    'solicitacoes_em_aberto', (select count(distinct (linha).solicitacao_id) from abertas),
    'linhas_pendentes', (select count(*) from abertas where (linha).status = 'pendente' and (linha).lote_id is null),
    'valor_pendente', (select coalesce(sum((linha).valor), 0) from abertas where (linha).status = 'pendente' and (linha).lote_id is null),
    'lotes_abertos', (select count(*) from lotes where status = 'aberto'),
    'lotes_em_conferencia', (select count(*) from lotes where status = 'importado'),
    'solicitacoes_enviadas_no_periodo', (
      select count(distinct linha.solicitacao_id) from public.linha_do_relatorio linha
      where linha.solicitacao_enviada_em > inicio and linha.solicitacao_enviada_em <= fim
        and public.calcular_linha_entra_no_relatorio(linha.origem_cd, linha.destino_cd, cds)
    ),
    'linhas_processadas_no_periodo', (select count(*) from processadas),
    'valor_transferido_no_periodo', (select coalesce(sum((linha).valor_executado), 0) from processadas),
    'mais_antiga', (
      select jsonb_build_object(
        'numero', numero,
        'dias_em_aberto', public.calcular_data_de_hoje()
          - (enviada_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
      ) from mais_antiga
    )
  );
$$;

create function public.calcular_bloco_de_linhas(tipo text, linhas public.linha_do_relatorio[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'tipo', tipo,
    'solicitacoes', public.calcular_json_das_solicitacoes(linhas),
    'linhas', public.calcular_json_das_linhas(linhas)
  );
$$;

create function public.calcular_bloco_enviadas_no_periodo(cds text[], inicio timestamptz, fim timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select public.calcular_bloco_de_linhas('solicitacoes_enviadas_no_periodo', coalesce(array_agg(linha), '{}'))
  from public.linha_do_relatorio linha
  where linha.solicitacao_enviada_em > inicio and linha.solicitacao_enviada_em <= fim
    and public.calcular_linha_entra_no_relatorio(linha.origem_cd, linha.destino_cd, cds);
$$;

create function public.calcular_bloco_linhas_nao_realizadas(cds text[], inicio timestamptz, fim timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'tipo', 'linhas_nao_realizadas',
    'linhas', public.calcular_json_das_linhas(coalesce(array_agg(linha), '{}'))
  )
  from unnest(public.calcular_linhas_processadas(cds, inicio, fim)) linha
  where linha.status = 'nao_realizado';
$$;

create function public.calcular_bloco_lotes_abertos(cds text[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  with lotes as (
    select lote.*, origem.nome as origem_nome, destino.nome as destino_nome
    from public.lote
    join public.cd origem on origem.codigo = lote.origem_cd
    join public.cd destino on destino.codigo = lote.destino_cd
    where lote.status in ('aberto', 'importado')
      and public.calcular_linha_entra_no_relatorio(lote.origem_cd, lote.destino_cd, cds)
  )
  select jsonb_build_object(
    'tipo', 'lotes_abertos',
    'lotes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'numero', lotes.numero,
        'status', lotes.status,
        'origem_codigo', lotes.origem_cd,
        'origem_nome', lotes.origem_nome,
        'destino_codigo', lotes.destino_cd,
        'destino_nome', lotes.destino_nome,
        'linhas', lotes.quantidade_de_linhas,
        'linhas_com_resultado', (
          select count(*) from public.solicitacao_item item
          where item.lote_id = lotes.id and item.status <> 'em_processamento'
        ),
        'valor', lotes.valor_total,
        'criado_em', lotes.created_at
      ) order by lotes.created_at)
      from lotes
    ), '[]'),
    'linhas', public.calcular_json_das_linhas(coalesce((
      select array_agg(linha) from public.linha_do_relatorio linha
      where linha.lote_id in (select lotes.id from lotes)
    ), '{}'))
  );
$$;

create function public.calcular_bloco_mais_antigas(cds text[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  with abertas as (select unnest(public.calcular_linhas_em_aberto(cds)) linha),
  escolhidas as (
    select (linha).solicitacao_id
    from abertas
    group by (linha).solicitacao_id
    order by min((linha).solicitacao_enviada_em), min((linha).solicitacao_numero)
    limit public.obter_constante_inteira('solicitacoes_mais_antigas_no_relatorio')
  )
  select public.calcular_bloco_de_linhas('solicitacoes_mais_antigas', coalesce(array_agg(linha), '{}'))
  from abertas
  where (linha).solicitacao_id in (select solicitacao_id from escolhidas);
$$;

create function public.calcular_bloco_do_relatorio(tipo text, cds text[], inicio timestamptz, fim timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case tipo
    when 'resumo_em_numeros' then public.calcular_bloco_resumo_em_numeros(cds, inicio, fim)
    when 'solicitacoes_em_aberto' then
      public.calcular_bloco_de_linhas(tipo, public.calcular_linhas_em_aberto(cds))
    when 'solicitacoes_enviadas_no_periodo' then public.calcular_bloco_enviadas_no_periodo(cds, inicio, fim)
    when 'solicitacoes_processadas_no_periodo' then
      public.calcular_bloco_de_linhas(tipo, public.calcular_linhas_processadas(cds, inicio, fim))
    when 'status_na_fila' then
      public.calcular_bloco_de_linhas(tipo, public.calcular_linhas_em_aberto(cds))
    when 'lotes_abertos' then public.calcular_bloco_lotes_abertos(cds)
    when 'linhas_nao_realizadas' then public.calcular_bloco_linhas_nao_realizadas(cds, inicio, fim)
    when 'solicitacoes_mais_antigas' then public.calcular_bloco_mais_antigas(cds)
  end;
$$;

-- O payload do e-mail: cabeçalho, período, CDs do filtro e os blocos na ordem.
create function public.calcular_dados_do_relatorio(
  nome text,
  blocos text[],
  cds text[],
  inicio timestamptz,
  fim timestamptz,
  e_teste boolean
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'nome', nome,
    'e_teste', e_teste,
    'periodo', jsonb_build_object('inicio', inicio, 'fim', fim),
    'gerado_em', now(),
    'cds', coalesce((
      select jsonb_agg(jsonb_build_object('codigo', cd.codigo, 'nome', cd.nome) order by cd.codigo)
      from public.cd where cd.codigo = any (coalesce(cds, '{}'))
    ), '[]'),
    'blocos', coalesce((
      select jsonb_agg(public.calcular_bloco_do_relatorio(bloco.tipo, coalesce(cds, '{}'), inicio, fim) order by bloco.posicao)
      from unnest(blocos) with ordinality as bloco(tipo, posicao)
    ), '[]')
  );
$$;


-- -----------------------------------------------------------------------------
-- 5. Agenda
-- -----------------------------------------------------------------------------

create function public.calcular_inicio_do_periodo_do_relatorio(ultimo_envio_em timestamptz, agora timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    ultimo_envio_em,
    agora - make_interval(hours => public.obter_constante_inteira('horas_do_primeiro_periodo_do_relatorio'))
  );
$$;

-- Na hora: ativo, dia marcado, horário já passou e ainda não saiu hoje (Brasília).
create function public.calcular_relatorio_esta_na_hora(registro public.relatorio, agora timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  with momento as (
    select (agora at time zone public.obter_constante_texto('fuso_horario_do_sistema')) as local
  )
  select registro.esta_ativo
    and extract(dow from momento.local)::smallint = any (registro.dias_da_semana)
    and momento.local::time >= registro.horario
    and (
      registro.ultimo_envio_em is null
      or (registro.ultimo_envio_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
        < momento.local::date
    )
  from momento;
$$;

create function public.enfileirar_email_do_relatorio(registro public.relatorio, agora timestamptz, e_teste boolean)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.enfileirar_email(
    'relatorio',
    registro.destinatarios,
    public.calcular_dados_do_relatorio(
      registro.nome,
      registro.blocos,
      registro.cds,
      public.calcular_inicio_do_periodo_do_relatorio(registro.ultimo_envio_em, agora),
      agora,
      e_teste
    )
  );
$$;

-- Rodada agendada (service role): enfileira os relatórios na hora e marca o
-- envio. skip locked: duas rodadas ao mesmo tempo nunca mandam o mesmo duas vezes.
create function public.enfileirar_relatorios_devidos()
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  agora timestamptz := now();
  registro public.relatorio;
  id_do_email uuid;
  ids_dos_emails uuid[] := '{}';
begin
  for registro in
    select * from public.relatorio
    where relatorio.esta_ativo
    for update skip locked
  loop
    if public.calcular_relatorio_esta_na_hora(registro, agora) then
      id_do_email := public.enfileirar_email_do_relatorio(registro, agora, false);
      update public.relatorio set ultimo_envio_em = agora where relatorio.id = registro.id;
      if id_do_email is not null then
        ids_dos_emails := ids_dos_emails || id_do_email;
      end if;
    end if;
  end loop;
  return ids_dos_emails;
end;
$$;


-- -----------------------------------------------------------------------------
-- 6. RPCs do admin
-- -----------------------------------------------------------------------------

create function public.validar_relatorio(
  nome text,
  destinatarios text[],
  dias_da_semana integer[],
  horario text,
  blocos text[],
  cds text[]
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cd_inexistente text;
begin
  perform public.validar_texto_obrigatorio(nome, 'REL_NOME_OBRIGATORIO', 'Dê um nome ao relatório.');
  if cardinality(public.calcular_lista_de_emails(destinatarios)) = 0 then
    perform public.lancar_erro_de_negocio('REL_SEM_DESTINATARIOS', 'Informe pelo menos um destinatário.');
  end if;
  perform public.validar_lista_de_emails(public.calcular_lista_de_emails(destinatarios));
  if cardinality(coalesce(dias_da_semana, '{}')) = 0
     or not (dias_da_semana <@ array[0, 1, 2, 3, 4, 5, 6]) then
    perform public.lancar_erro_de_negocio('REL_DIAS_INVALIDOS', 'Escolha pelo menos um dia da semana.');
  end if;
  if coalesce(horario, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    perform public.lancar_erro_de_negocio('REL_HORARIO_INVALIDO', 'Informe o horário no formato HH:MM.');
  end if;
  if cardinality(coalesce(blocos, '{}')) = 0 then
    perform public.lancar_erro_de_negocio('REL_SEM_BLOCOS', 'Coloque pelo menos um bloco no relatório.');
  end if;
  if not (blocos <@ public.calcular_tipos_de_bloco_do_relatorio())
     or cardinality(blocos) <> (select count(distinct bloco) from unnest(blocos) bloco) then
    perform public.lancar_erro_de_negocio('REL_BLOCO_INVALIDO', 'Há um bloco desconhecido ou repetido.');
  end if;
  select informado.codigo into cd_inexistente
  from unnest(coalesce(cds, '{}')) as informado(codigo)
  where not exists (select 1 from public.cd where cd.codigo = informado.codigo)
  limit 1;
  if cd_inexistente is not null then
    perform public.lancar_erro_de_negocio('CD_INEXISTENTE', format('CD %s não encontrado.', cd_inexistente));
  end if;
end;
$$;

-- id null = novo. Devolve o id.
create function public.salvar_relatorio(
  id_do_relatorio uuid,
  nome text,
  destinatarios text[],
  dias_da_semana integer[],
  horario text,
  blocos text[],
  cds text[],
  esta_ativo boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  id_gravado uuid;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_relatorio(nome, destinatarios, dias_da_semana, horario, blocos, cds);

  if id_do_relatorio is null then
    insert into public.relatorio (nome, destinatarios, dias_da_semana, horario, blocos, cds, esta_ativo, criado_por)
    values (
      trim(nome),
      public.calcular_lista_de_emails(destinatarios),
      (select array_agg(distinct dia order by dia) from unnest(dias_da_semana) dia)::smallint[],
      horario::time,
      blocos,
      (select coalesce(array_agg(distinct codigo order by codigo), '{}') from unnest(coalesce(cds, '{}')) codigo),
      coalesce(esta_ativo, true),
      auth.uid()
    )
    returning relatorio.id into id_gravado;
    return id_gravado;
  end if;

  update public.relatorio set
    nome = trim(salvar_relatorio.nome),
    destinatarios = public.calcular_lista_de_emails(salvar_relatorio.destinatarios),
    dias_da_semana = (select array_agg(distinct dia order by dia) from unnest(salvar_relatorio.dias_da_semana) dia)::smallint[],
    horario = salvar_relatorio.horario::time,
    blocos = salvar_relatorio.blocos,
    cds = (select coalesce(array_agg(distinct codigo order by codigo), '{}') from unnest(coalesce(salvar_relatorio.cds, '{}')) codigo),
    esta_ativo = coalesce(salvar_relatorio.esta_ativo, true)
  where relatorio.id = id_do_relatorio
  returning relatorio.id into id_gravado;

  if id_gravado is null then
    perform public.lancar_erro_de_negocio('REL_NAO_ENCONTRADO', 'Relatório não encontrado.');
  end if;
  return id_gravado;
end;
$$;

create function public.excluir_relatorio(id_do_relatorio uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  delete from public.relatorio where relatorio.id = id_do_relatorio;
  if not found then
    perform public.lancar_erro_de_negocio('REL_NAO_ENCONTRADO', 'Relatório não encontrado.');
  end if;
end;
$$;

-- Prévia do que está na tela (ainda sem salvar). Com id, o período segue o
-- último envio daquele relatório; sem id, as últimas 24 horas.
create function public.calcular_previa_do_relatorio(
  id_do_relatorio uuid,
  nome text,
  blocos text[],
  cds text[]
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ultimo_envio timestamptz;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  if cardinality(coalesce(blocos, '{}')) = 0 then
    perform public.lancar_erro_de_negocio('REL_SEM_BLOCOS', 'Coloque pelo menos um bloco no relatório.');
  end if;
  if not (blocos <@ public.calcular_tipos_de_bloco_do_relatorio()) then
    perform public.lancar_erro_de_negocio('REL_BLOCO_INVALIDO', 'Há um bloco desconhecido ou repetido.');
  end if;
  select relatorio.ultimo_envio_em into ultimo_envio from public.relatorio where relatorio.id = id_do_relatorio;
  return public.calcular_dados_do_relatorio(
    coalesce(nullif(trim(nome), ''), 'Relatório'),
    blocos,
    cds,
    public.calcular_inicio_do_periodo_do_relatorio(ultimo_envio, now()),
    now(),
    true
  );
end;
$$;

-- Envia agora (teste), para os destinatários salvos, sem mexer no último envio
-- (o período dos próximos envios agendados não muda). Retorno: { "fila_email_id" }.
create function public.enviar_relatorio_agora(id_do_relatorio uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.relatorio;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  select * into registro from public.relatorio where relatorio.id = id_do_relatorio;
  if registro.id is null then
    perform public.lancar_erro_de_negocio('REL_NAO_ENCONTRADO', 'Relatório não encontrado.');
  end if;
  return jsonb_build_object('fila_email_id', public.enfileirar_email_do_relatorio(registro, now(), true));
end;
$$;


-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function public.calcular_tipos_de_bloco_do_relatorio() from public, anon, authenticated;
revoke all on function public.calcular_linha_entra_no_relatorio(text, text, text[]) from public, anon, authenticated;
revoke all on function public.calcular_json_da_linha_do_relatorio(public.linha_do_relatorio) from public, anon, authenticated;
revoke all on function public.calcular_json_das_linhas(public.linha_do_relatorio[]) from public, anon, authenticated;
revoke all on function public.calcular_json_das_solicitacoes(public.linha_do_relatorio[]) from public, anon, authenticated;
revoke all on function public.calcular_linhas_em_aberto(text[]) from public, anon, authenticated;
revoke all on function public.calcular_linhas_processadas(text[], timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_bloco_resumo_em_numeros(text[], timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_bloco_de_linhas(text, public.linha_do_relatorio[]) from public, anon, authenticated;
revoke all on function public.calcular_bloco_enviadas_no_periodo(text[], timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_bloco_linhas_nao_realizadas(text[], timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_bloco_lotes_abertos(text[]) from public, anon, authenticated;
revoke all on function public.calcular_bloco_mais_antigas(text[]) from public, anon, authenticated;
revoke all on function public.calcular_bloco_do_relatorio(text, text[], timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_dados_do_relatorio(text, text[], text[], timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.calcular_inicio_do_periodo_do_relatorio(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.calcular_relatorio_esta_na_hora(public.relatorio, timestamptz) from public, anon, authenticated;
revoke all on function public.enfileirar_email_do_relatorio(public.relatorio, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.validar_relatorio(text, text[], integer[], text, text[], text[]) from public, anon, authenticated;

revoke all on function public.enfileirar_relatorios_devidos() from public, anon, authenticated;
grant execute on function public.enfileirar_relatorios_devidos() to service_role;

revoke all on function public.salvar_relatorio(uuid, text, text[], integer[], text, text[], text[], boolean) from public, anon;
revoke all on function public.excluir_relatorio(uuid) from public, anon;
revoke all on function public.calcular_previa_do_relatorio(uuid, text, text[], text[]) from public, anon;
revoke all on function public.enviar_relatorio_agora(uuid) from public, anon;
grant execute on function public.salvar_relatorio(uuid, text, text[], integer[], text, text[], text[], boolean) to authenticated;
grant execute on function public.excluir_relatorio(uuid) to authenticated;
grant execute on function public.calcular_previa_do_relatorio(uuid, text, text[], text[]) to authenticated;
grant execute on function public.enviar_relatorio_agora(uuid) to authenticated;
