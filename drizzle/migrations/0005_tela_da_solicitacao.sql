-- =============================================================================
-- 0006_tela_da_solicitacao.sql: apoio à tela de criar e editar solicitação (T8)
--
-- 1. Correção: a view solicitacao_resumo (security invoker) fazia join com
--    usuario, cujo RLS só deixa cada um ler a si mesmo. Quem não é admin não
--    via as solicitações dos outros (o join descartava a linha). O nome passa a
--    vir de calcular_nome_do_usuario(), que expõe só o nome.
-- 2. A view ganha, no fim, aceita_alteracao e pode_ser_inativada, para a tela
--    não repetir as regras do banco.
-- 3. A regra "pode ser inativada" vira uma função pura, usada pela view e pela
--    validação de inativar_solicitacao (uma regra em um lugar só).
-- 4. simular_itens: valida linhas sem gravar (prévia da importação por CSV).
-- 5. listar_historico_da_solicitacao: histórico da solicitação e das linhas,
--    com o nome de quem fez. Roda com o RLS de quem consulta.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Nome do usuário (só o nome; só para quem tem perfil)
-- -----------------------------------------------------------------------------

create function public.calcular_nome_do_usuario(id_do_usuario uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select usuario.nome
  from public.usuario
  where usuario.id = id_do_usuario
    and public.perfil_atual() is not null;
$$;


-- -----------------------------------------------------------------------------
-- 2. Regra pura: a solicitação pode ser inativada?
--    Aceita alteração (rascunho, enviada, em execução) e nenhuma linha saiu de
--    pendente.
-- -----------------------------------------------------------------------------

create function public.calcular_solicitacao_pode_ser_inativada(
  status public.status_solicitacao,
  quantidade_de_linhas_fora_de_pendente bigint
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select public.calcular_solicitacao_aceita_alteracao_de_linhas(status)
     and quantidade_de_linhas_fora_de_pendente = 0;
$$;

create or replace function public.validar_solicitacao_pode_ser_inativada(registro public.solicitacao, motivo text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  quantidade_de_linhas_fora_de_pendente bigint;
begin
  perform public.validar_texto_obrigatorio(motivo, 'SOL_MOTIVO_OBRIGATORIO', 'Informe o motivo da inativação.');
  if not public.calcular_solicitacao_pode_ser_inativada(registro.status, 0) then
    perform public.lancar_erro_de_negocio('SOL_NAO_ACEITA_ALTERACAO', 'Esta solicitação não pode mais ser inativada.');
  end if;

  select count(*) into quantidade_de_linhas_fora_de_pendente
  from public.solicitacao_item
  where solicitacao_item.solicitacao_id = registro.id and solicitacao_item.status <> 'pendente';

  if not public.calcular_solicitacao_pode_ser_inativada(registro.status, quantidade_de_linhas_fora_de_pendente) then
    perform public.lancar_erro_de_negocio(
      'SOL_INATIVACAO_BLOQUEADA',
      'Há linhas em processamento ou finalizadas. Peça à operação para cancelar o lote antes.'
    );
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. View de resumo: mesmas colunas, na mesma ordem, mais duas no fim
-- -----------------------------------------------------------------------------

create or replace view public.solicitacao_resumo
with (security_invoker = true)
as
select
  solicitacao.*,
  public.calcular_nome_do_usuario(solicitacao.criado_por) as criado_por_nome,
  coalesce(linhas.quantidade_de_linhas, 0) as quantidade_de_linhas,
  coalesce(linhas.quantidade_de_linhas_finalizadas, 0) as quantidade_de_linhas_finalizadas,
  coalesce(linhas.valor_total, 0) as valor_total,
  case
    when solicitacao.status in ('enviada', 'em_execucao') then
      (now() at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
      - (solicitacao.enviada_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
  end as dias_em_aberto,
  public.calcular_solicitacao_aceita_alteracao_de_linhas(solicitacao.status) as aceita_alteracao,
  public.calcular_solicitacao_pode_ser_inativada(
    solicitacao.status,
    coalesce(linhas.quantidade_de_linhas_fora_de_pendente, 0)
  ) as pode_ser_inativada
from public.solicitacao
left join lateral (
  select
    count(*) as quantidade_de_linhas,
    count(*) filter (where public.calcular_status_e_final(item.status)) as quantidade_de_linhas_finalizadas,
    sum(item.quantidade_solicitada * item.cmv_unitario) as valor_total,
    count(*) filter (where item.status <> 'pendente') as quantidade_de_linhas_fora_de_pendente
  from public.solicitacao_item item
  where item.solicitacao_id = solicitacao.id
) linhas on true;


-- -----------------------------------------------------------------------------
-- 4. Simular linhas (sem gravar)
--    Retorno: { "ok": bool, "erros": [{indice, codigo, mensagem}] }
-- -----------------------------------------------------------------------------

create function public.simular_itens(id_da_solicitacao uuid, itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
  erros jsonb;
begin
  perform public.validar_solicitacao_aceita_alteracao(registro);
  erros := public.calcular_erros_dos_itens(id_da_solicitacao, itens);
  return jsonb_build_object('ok', jsonb_array_length(erros) = 0, 'erros', erros);
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Histórico da solicitação (security invoker: o RLS de historico decide)
-- -----------------------------------------------------------------------------

create function public.listar_historico_da_solicitacao(id_da_solicitacao uuid)
returns table (
  id bigint,
  tabela text,
  acao text,
  antes jsonb,
  depois jsonb,
  usuario_id uuid,
  usuario_nome text,
  created_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    historico.id,
    historico.tabela,
    historico.acao,
    historico.antes,
    historico.depois,
    historico.usuario_id,
    public.calcular_nome_do_usuario(historico.usuario_id),
    historico.created_at
  from public.historico
  where (historico.tabela = 'solicitacao' and historico.registro_id = id_da_solicitacao::text)
     or (historico.tabela = 'solicitacao_item'
         and coalesce(historico.depois, historico.antes) ->> 'solicitacao_id' = id_da_solicitacao::text)
  order by historico.created_at desc, historico.id desc;
$$;


-- -----------------------------------------------------------------------------
-- 6. Grants
-- -----------------------------------------------------------------------------

-- Usadas pela view de resumo (security invoker): o usuário logado executa.
revoke all on function public.calcular_nome_do_usuario(uuid) from public, anon;
revoke all on function public.calcular_solicitacao_pode_ser_inativada(public.status_solicitacao, bigint) from public, anon;
revoke all on function public.calcular_solicitacao_aceita_alteracao_de_linhas(public.status_solicitacao) from public, anon;
grant execute on function public.calcular_nome_do_usuario(uuid) to authenticated;
grant execute on function public.calcular_solicitacao_pode_ser_inativada(public.status_solicitacao, bigint) to authenticated;
grant execute on function public.calcular_solicitacao_aceita_alteracao_de_linhas(public.status_solicitacao) to authenticated;

-- create or replace mantém os grants; repetidos aqui por clareza.
revoke all on function public.validar_solicitacao_pode_ser_inativada(public.solicitacao, text) from public, anon, authenticated;
revoke all on table public.solicitacao_resumo from anon, authenticated;
grant select on table public.solicitacao_resumo to authenticated;

-- Públicas (API do front).
revoke all on function public.simular_itens(uuid, jsonb) from public, anon;
revoke all on function public.listar_historico_da_solicitacao(uuid) from public, anon;
grant execute on function public.simular_itens(uuid, jsonb) to authenticated;
grant execute on function public.listar_historico_da_solicitacao(uuid) to authenticated;
