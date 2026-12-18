-- =============================================================================
-- 0009_telas_da_operacao.sql: leitura para as telas da operação (T11)
--
-- Só views e regras puras; nenhuma escrita nova.
--
-- 1. Regra "linha disponível para a operação" (pendente, sem lote, de
--    solicitação enviada ou em execução) vira uma função, usada pelo motor de
--    lotes e pela view do Lake (uma regra em um lugar só).
-- 2. Regras de lote e execução como funções, usadas pelas validações da 0008
--    e pelas views (a tela não repete regra do banco):
--    pode ser cancelado, pode ser fechado, pode ser desfeita.
-- 3. Views (security invoker: respeitam o RLS de quem consulta):
--    - linha_disponivel_da_operacao: linhas do Lake e da fila, com solicitação,
--      produto, CDs e valor;
--    - indicadores_da_operacao: os cards da fila (uma linha);
--    - lote_resumo e execucao_resumo: listas da tela de lotes, com os nomes e
--      as flags.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Linha disponível para a operação
-- -----------------------------------------------------------------------------

create function public.calcular_linha_esta_disponivel_para_a_operacao(
  status_da_linha public.status_item,
  lote_id uuid,
  status_da_solicitacao public.status_solicitacao
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status_da_linha = 'pendente'
    and lote_id is null
    and status_da_solicitacao in ('enviada', 'em_execucao');
$$;

-- Motor de lotes (0008), agora com a regra acima.
create or replace function public.calcular_linhas_candidatas_aos_lotes(origem text, destino text, filtros jsonb)
returns table (
  item_id uuid,
  solicitacao_numero text,
  linha smallint,
  produto_codigo integer,
  produto_descricao text,
  quantidade_solicitada integer,
  cmv_unitario numeric,
  valor numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    item.id,
    solicitacao.numero,
    item.linha,
    item.produto_codigo,
    produto.descricao,
    item.quantidade_solicitada,
    item.cmv_unitario,
    public.calcular_valor_da_linha(item.quantidade_solicitada, item.cmv_unitario)
  from public.solicitacao_item item
  join public.solicitacao on solicitacao.id = item.solicitacao_id
  join public.produto on produto.codigo = item.produto_codigo
  where item.origem_cd = public.calcular_codigo_do_cd_cadastrado(origem)
    and item.destino_cd = public.calcular_codigo_do_cd_cadastrado(destino)
    and public.calcular_linha_esta_disponivel_para_a_operacao(item.status, item.lote_id, solicitacao.status)
    and public.calcular_valor_passa_no_filtro(produto.tipo_de_conservacao, filtros -> 'conservacao')
    and public.calcular_valor_passa_no_filtro(produto.tributacao, filtros -> 'tributacao')
    and public.calcular_valor_passa_no_filtro(produto.laboratorio, filtros -> 'fornecedor')
    and public.calcular_valor_passa_no_filtro(produto.comprador, filtros -> 'comprador')
  order by solicitacao.enviada_em, solicitacao.numero, item.linha;
$$;


-- -----------------------------------------------------------------------------
-- 2. Regras de lote e execução
-- -----------------------------------------------------------------------------

create function public.calcular_lote_pode_ser_cancelado(
  status public.status_lote,
  possui_linha_com_resultado boolean
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status = 'aberto' and not possui_linha_com_resultado;
$$;

create function public.calcular_lote_pode_ser_fechado(status public.status_lote)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status = 'importado';
$$;

-- Execução de lote: é a mais recente não estornada do lote? (Da tela: sempre.)
create function public.calcular_execucao_e_a_ultima_do_lote(id_da_execucao uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select execucao.lote_id is null or execucao.id = (
    select ultima.id from public.execucao ultima
    where ultima.lote_id = execucao.lote_id and ultima.status <> 'estornada'
    order by ultima.created_at desc, ultima.numero desc
    limit 1
  )
  from public.execucao
  where execucao.id = id_da_execucao;
$$;

create function public.calcular_execucao_pode_ser_desfeita(
  id_da_execucao uuid,
  status public.status_execucao
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select status = 'em_conferencia' and coalesce(public.calcular_execucao_e_a_ultima_do_lote(id_da_execucao), false);
$$;

-- Validações da 0008 passam a usar as regras acima (mesmos códigos de erro).
create or replace function public.validar_lote_pode_ser_cancelado(registro public.lote)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  possui_linha_com_resultado boolean := exists (
    select 1 from public.solicitacao_item
    where solicitacao_item.lote_id = registro.id and solicitacao_item.execucao_id is not null
  );
begin
  if public.calcular_lote_pode_ser_cancelado(registro.status, possui_linha_com_resultado) then
    return;
  end if;
  if registro.status <> 'aberto' then
    perform public.lancar_erro_de_negocio('LOTE_NAO_PODE_SER_CANCELADO', 'Só um lote aberto pode ser cancelado.');
  end if;
  perform public.lancar_erro_de_negocio(
    'LOTE_COM_RESULTADO',
    'Há linhas com resultado neste lote. Desfaça a importação antes de cancelar.'
  );
end;
$$;

create or replace function public.validar_lote_pode_ser_fechado(registro public.lote)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if public.calcular_lote_pode_ser_fechado(registro.status) then
    return;
  end if;
  if registro.status = 'aberto' then
    perform public.lancar_erro_de_negocio(
      'LOTE_NAO_PODE_SER_FECHADO',
      'O lote só fecha quando todas as linhas têm resultado.'
    );
  end if;
  perform public.lancar_erro_de_negocio('LOTE_NAO_PODE_SER_FECHADO', 'Este lote já está fechado ou cancelado.');
end;
$$;

create or replace function public.validar_execucao_pode_ser_desfeita(registro public.execucao, motivo text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.validar_texto_obrigatorio(motivo, 'EXE_MOTIVO_DO_ESTORNO_OBRIGATORIO', 'Informe o motivo para desfazer.');
  if public.calcular_execucao_pode_ser_desfeita(registro.id, registro.status) then
    return;
  end if;
  if registro.status <> 'em_conferencia' then
    perform public.lancar_erro_de_negocio(
      'EXE_NAO_PODE_SER_DESFEITA',
      'Só uma execução em conferência pode ser desfeita.'
    );
  end if;
  perform public.lancar_erro_de_negocio('EXE_NAO_E_A_ULTIMA', 'Só a última importação do lote pode ser desfeita.');
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Views
-- -----------------------------------------------------------------------------

-- Linhas que a operação pode processar (Lake, fila e motor usam a mesma regra).
create view public.linha_disponivel_da_operacao
with (security_invoker = true)
as
select
  item.id,
  item.solicitacao_id,
  solicitacao.numero as solicitacao_numero,
  solicitacao.titulo as solicitacao_titulo,
  solicitacao.enviada_em as solicitacao_enviada_em,
  public.calcular_nome_do_usuario(solicitacao.criado_por) as solicitante_nome,
  item.linha,
  item.produto_codigo,
  produto.descricao as produto_descricao,
  produto.laboratorio as produto_laboratorio,
  produto.comprador as produto_comprador,
  produto.tributacao as produto_tributacao,
  produto.tipo_de_conservacao as produto_tipo_de_conservacao,
  item.origem_cd,
  origem.nome as origem_nome,
  item.destino_cd,
  destino.nome as destino_nome,
  item.quantidade_solicitada,
  item.cmv_unitario,
  public.calcular_valor_da_linha(item.quantidade_solicitada, item.cmv_unitario) as valor,
  public.calcular_linha_possui_cmv(item.cmv_unitario) as possui_cmv
from public.solicitacao_item item
join public.solicitacao on solicitacao.id = item.solicitacao_id
join public.produto on produto.codigo = item.produto_codigo
join public.cd origem on origem.codigo = item.origem_cd
join public.cd destino on destino.codigo = item.destino_cd
where public.calcular_linha_esta_disponivel_para_a_operacao(item.status, item.lote_id, solicitacao.status);

-- Cards da fila da operação (sempre uma linha).
create view public.indicadores_da_operacao
with (security_invoker = true)
as
select
  (select count(*) from public.linha_disponivel_da_operacao) as linhas_pendentes,
  (select coalesce(sum(linha.valor), 0) from public.linha_disponivel_da_operacao linha) as valor_pendente,
  (select count(*) from public.lote where lote.status = 'aberto') as lotes_abertos,
  (select count(*) from public.lote where lote.status = 'importado') as lotes_importados,
  mais_antiga.numero as mais_antiga_numero,
  mais_antiga.dias_em_aberto as mais_antiga_dias_em_aberto
from (select 1) unica_linha
left join lateral (
  select resumo.numero, resumo.dias_em_aberto
  from public.solicitacao_resumo resumo
  where resumo.status in ('enviada', 'em_execucao')
  order by resumo.dias_em_aberto desc nulls last, resumo.enviada_em
  limit 1
) mais_antiga on true;

create view public.lote_resumo
with (security_invoker = true)
as
select
  lote.id,
  lote.numero,
  lote.origem_cd,
  origem.nome as origem_nome,
  lote.destino_cd,
  destino.nome as destino_nome,
  lote.filtros,
  lote.teto_valor,
  lote.valor_total,
  lote.quantidade_de_linhas,
  lote.status,
  lote.criado_por,
  public.calcular_nome_do_usuario(lote.criado_por) as criado_por_nome,
  lote.created_at,
  lote.fechado_em,
  lote.cancelado_em,
  coalesce(linhas.com_resultado, 0) as quantidade_de_linhas_com_resultado,
  public.calcular_lote_pode_ser_cancelado(lote.status, coalesce(linhas.com_resultado, 0) > 0) as pode_ser_cancelado,
  public.calcular_lote_pode_ser_fechado(lote.status) as pode_ser_fechado
from public.lote
join public.cd origem on origem.codigo = lote.origem_cd
join public.cd destino on destino.codigo = lote.destino_cd
left join lateral (
  select count(*) filter (where item.execucao_id is not null) as com_resultado
  from public.solicitacao_item item
  where item.lote_id = lote.id
) linhas on true;

create view public.execucao_resumo
with (security_invoker = true)
as
select
  execucao.id,
  execucao.numero,
  execucao.lote_id,
  lote.numero as lote_numero,
  execucao.origem,
  execucao.status,
  execucao.arquivo_nome,
  execucao.arquivo_caminho,
  execucao.quantidade_de_linhas,
  execucao.resumo,
  execucao.criado_por,
  public.calcular_nome_do_usuario(execucao.criado_por) as criado_por_nome,
  execucao.created_at,
  execucao.fechada_em,
  execucao.estornada_em,
  execucao.motivo_estorno,
  public.calcular_execucao_pode_ser_desfeita(execucao.id, execucao.status) as pode_ser_desfeita
from public.execucao
left join public.lote on lote.id = execucao.lote_id;


-- -----------------------------------------------------------------------------
-- 4. Grants
-- -----------------------------------------------------------------------------

-- Usadas pelas views (security invoker): o usuário logado executa.
revoke all on function public.calcular_linha_esta_disponivel_para_a_operacao(public.status_item, uuid, public.status_solicitacao) from public, anon;
revoke all on function public.calcular_lote_pode_ser_cancelado(public.status_lote, boolean) from public, anon;
revoke all on function public.calcular_lote_pode_ser_fechado(public.status_lote) from public, anon;
revoke all on function public.calcular_execucao_e_a_ultima_do_lote(uuid) from public, anon;
revoke all on function public.calcular_execucao_pode_ser_desfeita(uuid, public.status_execucao) from public, anon;
revoke all on function public.calcular_valor_da_linha(integer, numeric) from public, anon;
revoke all on function public.calcular_linha_possui_cmv(numeric) from public, anon;
grant execute on function public.calcular_linha_esta_disponivel_para_a_operacao(public.status_item, uuid, public.status_solicitacao) to authenticated;
grant execute on function public.calcular_lote_pode_ser_cancelado(public.status_lote, boolean) to authenticated;
grant execute on function public.calcular_lote_pode_ser_fechado(public.status_lote) to authenticated;
grant execute on function public.calcular_execucao_e_a_ultima_do_lote(uuid) to authenticated;
grant execute on function public.calcular_execucao_pode_ser_desfeita(uuid, public.status_execucao) to authenticated;
grant execute on function public.calcular_valor_da_linha(integer, numeric) to authenticated;
grant execute on function public.calcular_linha_possui_cmv(numeric) to authenticated;

-- create or replace mantém os grants; repetidos aqui por clareza.
revoke all on function public.calcular_linhas_candidatas_aos_lotes(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.validar_lote_pode_ser_cancelado(public.lote) from public, anon, authenticated;
revoke all on function public.validar_lote_pode_ser_fechado(public.lote) from public, anon, authenticated;
revoke all on function public.validar_execucao_pode_ser_desfeita(public.execucao, text) from public, anon, authenticated;

revoke all on table
  public.linha_disponivel_da_operacao, public.indicadores_da_operacao,
  public.lote_resumo, public.execucao_resumo
from anon, authenticated;
grant select on table
  public.linha_disponivel_da_operacao, public.indicadores_da_operacao,
  public.lote_resumo, public.execucao_resumo
to authenticated;
