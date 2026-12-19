-- =============================================================================
-- 0011_painel.sql
--
-- Leitura do dashboard (tela /painel). Só views com security invoker: cada
-- perfil vê os números do que o RLS já deixa ler (o comercial, as próprias
-- solicitações; planejamento, operação e admin, todas as enviadas).
--
-- As views agregam por mês (horário de Brasília) e devolvem somas e
-- contagens. A tela escolhe o período e soma os meses: a média de um período
-- é soma das horas / quantidade, sem média de médias.
--
-- 1. calcular_mes_no_sistema(momento) e calcular_horas_entre(inicio, fim).
-- 2. painel_tempo_das_etapas: horas e quantidade por etapa do fluxo, pelo mês
--    do envio da solicitação. Etapas:
--      rascunho      criação → envio (por solicitação);
--      fila          envio → entrada em lote ou registro pela tela (por linha);
--      lote          criação do lote → registro do retorno (por linha);
--      conferencia   registro do Excel → fechamento da execução (por linha);
--      atendimento   envio → conclusão (por solicitação; o tempo total).
-- 3. painel_situacao_atual: uma linha com o que está em cada etapa agora e o
--    valor em aberto.
-- 4. painel_rotas_por_mes: por mês do envio e rota, o solicitado e o
--    transferido (só execuções fechadas).
-- 5. painel_processado_por_mes: por mês do fechamento da execução, as linhas
--    processadas, a quantidade e o valor transferidos.
--
-- Sem escrita, sem RPC nova. Solicitações inativas ficam fora de tudo.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Funções puras
-- -----------------------------------------------------------------------------

-- Primeiro dia do mês do instante, no horário do sistema.
create function public.calcular_mes_no_sistema(momento timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc(
    'month',
    momento at time zone public.obter_constante_texto('fuso_horario_do_sistema')
  )::date;
$$;

-- Horas entre dois instantes (nunca negativas).
create function public.calcular_horas_entre(inicio timestamptz, fim timestamptz)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select greatest(extract(epoch from (fim - inicio)), 0) / extract(epoch from interval '1 hour');
$$;


-- -----------------------------------------------------------------------------
-- 2. Tempo das etapas
-- -----------------------------------------------------------------------------

create view public.painel_tempo_das_etapas
with (security_invoker = true)
as
with linhas as (
  select
    public.calcular_mes_no_sistema(solicitacao.enviada_em) as mes,
    solicitacao.enviada_em,
    lote.created_at as entrou_no_lote_em,
    execucao.created_at as registrada_em,
    execucao.fechada_em,
    execucao.origem
  from public.solicitacao_item item
  join public.solicitacao on solicitacao.id = item.solicitacao_id
  left join public.lote on lote.id = item.lote_id
  left join public.execucao on execucao.id = item.execucao_id
  where solicitacao.enviada_em is not null
    and solicitacao.inativada_em is null
),
tempos as (
  select
    public.calcular_mes_no_sistema(solicitacao.enviada_em) as mes,
    'rascunho'::text as etapa,
    public.calcular_horas_entre(solicitacao.created_at, solicitacao.enviada_em) as horas
  from public.solicitacao
  where solicitacao.enviada_em is not null
    and solicitacao.inativada_em is null

  union all
  select linhas.mes, 'fila',
    public.calcular_horas_entre(linhas.enviada_em, coalesce(linhas.entrou_no_lote_em, linhas.registrada_em))
  from linhas
  where coalesce(linhas.entrou_no_lote_em, linhas.registrada_em) is not null

  union all
  select linhas.mes, 'lote',
    public.calcular_horas_entre(linhas.entrou_no_lote_em, linhas.registrada_em)
  from linhas
  where linhas.entrou_no_lote_em is not null
    and linhas.registrada_em is not null

  union all
  select linhas.mes, 'conferencia',
    public.calcular_horas_entre(linhas.registrada_em, linhas.fechada_em)
  from linhas
  where linhas.origem = 'excel'
    and linhas.fechada_em is not null

  union all
  select public.calcular_mes_no_sistema(solicitacao.enviada_em), 'atendimento',
    public.calcular_horas_entre(solicitacao.enviada_em, solicitacao.concluida_em)
  from public.solicitacao
  where solicitacao.concluida_em is not null
    and solicitacao.inativada_em is null
)
select
  tempos.mes,
  tempos.etapa,
  count(*) as quantidade,
  round(sum(tempos.horas), 4) as soma_das_horas
from tempos
group by tempos.mes, tempos.etapa;


-- -----------------------------------------------------------------------------
-- 3. Situação atual
-- -----------------------------------------------------------------------------

create view public.painel_situacao_atual
with (security_invoker = true)
as
with linhas_abertas as (
  select
    item.status,
    execucao.status as status_da_execucao,
    public.calcular_valor_da_linha(item.quantidade_solicitada, item.cmv_unitario) as valor
  from public.solicitacao_item item
  join public.solicitacao on solicitacao.id = item.solicitacao_id
  left join public.execucao on execucao.id = item.execucao_id
  where solicitacao.status in ('enviada', 'em_execucao')
)
select
  (select count(*) from public.solicitacao where solicitacao.status = 'rascunho') as solicitacoes_em_rascunho,
  (select count(*) from linhas_abertas where linhas_abertas.status = 'pendente') as linhas_na_fila,
  (select count(*) from linhas_abertas where linhas_abertas.status = 'em_processamento') as linhas_em_lote,
  (select count(*) from linhas_abertas where linhas_abertas.status_da_execucao = 'em_conferencia') as linhas_em_conferencia,
  (select count(*) from public.solicitacao
    where solicitacao.status in ('concluida', 'concluida_com_pendencias')) as solicitacoes_concluidas,
  (select count(*) from public.solicitacao
    where solicitacao.status in ('enviada', 'em_execucao')) as solicitacoes_em_aberto,
  -- Em aberto = ainda sem resultado definitivo: pendente, em lote ou em conferência.
  (select count(*) from linhas_abertas
    where linhas_abertas.status in ('pendente', 'em_processamento')
       or linhas_abertas.status_da_execucao = 'em_conferencia') as linhas_em_aberto,
  (select coalesce(sum(linhas_abertas.valor), 0) from linhas_abertas
    where linhas_abertas.status in ('pendente', 'em_processamento')
       or linhas_abertas.status_da_execucao = 'em_conferencia') as valor_em_aberto;


-- -----------------------------------------------------------------------------
-- 4. Rotas por mês
-- -----------------------------------------------------------------------------

create view public.painel_rotas_por_mes
with (security_invoker = true)
as
select
  public.calcular_mes_no_sistema(solicitacao.enviada_em) as mes,
  item.origem_cd,
  origem.nome as origem_nome,
  item.destino_cd,
  destino.nome as destino_nome,
  count(*) as linhas_solicitadas,
  sum(item.quantidade_solicitada) as quantidade_solicitada,
  coalesce(sum(public.calcular_valor_da_linha(item.quantidade_solicitada, item.cmv_unitario)), 0)
    as valor_solicitado,
  coalesce(sum(item.quantidade_executada) filter (where execucao.status = 'fechada'), 0)
    as quantidade_transferida,
  coalesce(sum(public.calcular_valor_da_linha(item.quantidade_executada, item.cmv_unitario))
    filter (where execucao.status = 'fechada'), 0) as valor_transferido
from public.solicitacao_item item
join public.solicitacao on solicitacao.id = item.solicitacao_id
join public.cd origem on origem.codigo = item.origem_cd
join public.cd destino on destino.codigo = item.destino_cd
left join public.execucao on execucao.id = item.execucao_id
where solicitacao.enviada_em is not null
  and solicitacao.inativada_em is null
group by 1, item.origem_cd, origem.nome, item.destino_cd, destino.nome;


-- -----------------------------------------------------------------------------
-- 5. Processado por mês
-- -----------------------------------------------------------------------------

create view public.painel_processado_por_mes
with (security_invoker = true)
as
select
  public.calcular_mes_no_sistema(execucao.fechada_em) as mes,
  count(*) as linhas_processadas,
  count(*) filter (where item.status in ('transferido', 'transferido_parcial')) as linhas_transferidas,
  count(*) filter (where item.status = 'nao_realizado') as linhas_nao_realizadas,
  coalesce(sum(item.quantidade_executada), 0) as quantidade_transferida,
  coalesce(sum(public.calcular_valor_da_linha(item.quantidade_executada, item.cmv_unitario)), 0)
    as valor_transferido
from public.solicitacao_item item
join public.solicitacao on solicitacao.id = item.solicitacao_id
join public.execucao on execucao.id = item.execucao_id
where execucao.status = 'fechada'
  and solicitacao.inativada_em is null
group by 1;


-- -----------------------------------------------------------------------------
-- 6. Permissões
-- -----------------------------------------------------------------------------

revoke all on function public.calcular_mes_no_sistema(timestamptz) from public, anon;
revoke all on function public.calcular_horas_entre(timestamptz, timestamptz) from public, anon;
grant execute on function public.calcular_mes_no_sistema(timestamptz) to authenticated;
grant execute on function public.calcular_horas_entre(timestamptz, timestamptz) to authenticated;

revoke all on table
  public.painel_tempo_das_etapas, public.painel_situacao_atual,
  public.painel_rotas_por_mes, public.painel_processado_por_mes
from anon, authenticated;
grant select on table
  public.painel_tempo_das_etapas, public.painel_situacao_atual,
  public.painel_rotas_por_mes, public.painel_processado_por_mes
to authenticated;
