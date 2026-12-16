-- =============================================================================
-- 0002_solicitacoes.sql: Solicitações, linhas, lotes e execuções
--
-- Objetivo:
--   - numeração anual sem buracos (SOL-AAAA-NNNN, LOT-AAAA-NNNN, EXE-AAAA-NNNN);
--   - tabelas solicitacao, lote, execucao e solicitacao_item;
--   - invariantes por trigger: limite de linhas, trava de edição da linha,
--     status da solicitação sempre calculado, auditoria;
--   - views de leitura para o front (linhas detalhadas e resumo);
--   - RLS e grants.
--
-- Regras:
--   - O status da solicitação NUNCA é gravado diretamente: ele é calculado a
--     partir de enviada_em, inativada_em e das linhas (com o status das
--     execuções). As RPCs só gravam os fatos (enviada_em, inativada_em...).
--   - O número SOL-AAAA-NNNN nasce no envio; o rascunho não tem número.
--   - Escrita só por RPC (próximas migrations). O front só lê.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Constantes (acrescenta o fuso horário)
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
    'digitos_da_numeracao', 4
  );
$$;

-- security definer: é usada pela view de resumo, que roda com o usuário logado.
create function public.obter_constante_texto(nome_da_constante text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select public.constantes_do_sistema() ->> nome_da_constante;
$$;


-- -----------------------------------------------------------------------------
-- 2. Numeração anual
-- -----------------------------------------------------------------------------

create table public.numeracao (
  prefixo text not null,
  ano integer not null,
  ultimo_numero integer not null check (ultimo_numero > 0),
  constraint numeracao_pkey primary key (prefixo, ano)
);

-- "SOL" → "SOL-2026-0001". O upsert trava a linha do contador até o fim da
-- transação, então dois envios simultâneos nunca recebem o mesmo número.
create function public.gerar_proximo_numero(prefixo_do_numero text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  ano_atual integer := extract(
    year from now() at time zone public.obter_constante_texto('fuso_horario_do_sistema')
  )::integer;
  digitos integer := public.obter_constante_inteira('digitos_da_numeracao');
  proximo_numero integer;
begin
  insert into public.numeracao as contador (prefixo, ano, ultimo_numero)
  values (prefixo_do_numero, ano_atual, 1)
  on conflict on constraint numeracao_pkey
  do update set ultimo_numero = contador.ultimo_numero + 1
  returning contador.ultimo_numero into proximo_numero;

  return format(
    '%s-%s-%s',
    prefixo_do_numero,
    ano_atual,
    lpad(proximo_numero::text, greatest(digitos, length(proximo_numero::text)), '0')
  );
end;
$$;

-- Trigger before insert: preenche "numero" com o prefixo do argumento, se vier vazio.
create function public.atribuir_numero()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.numero is null then
    new.numero := public.gerar_proximo_numero(tg_argv[0]);
  end if;
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Regras puras de status (uma regra em um lugar só)
-- -----------------------------------------------------------------------------

create function public.calcular_status_e_final(status public.status_item)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status in ('transferido', 'transferido_parcial', 'nao_realizado');
$$;

-- A linha pode ter produto, CDs e quantidade alterados (ou ser removida)?
create function public.calcular_linha_pode_ser_editada(status public.status_item, lote_id uuid)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status = 'pendente' and lote_id is null;
$$;

-- A solicitação aceita incluir, alterar ou remover linhas?
create function public.calcular_solicitacao_aceita_alteracao_de_linhas(
  status public.status_solicitacao
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select status in ('rascunho', 'enviada', 'em_execucao');
$$;


-- -----------------------------------------------------------------------------
-- 4. Solicitação
-- -----------------------------------------------------------------------------

create table public.solicitacao (
  id uuid primary key default gen_random_uuid(),
  numero text unique,
  titulo text not null check (trim(titulo) <> ''),
  observacao text,
  status public.status_solicitacao not null default 'rascunho',
  criado_por uuid not null references public.usuario (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  enviada_em timestamptz,
  concluida_em timestamptz,
  inativada_em timestamptz,
  inativada_por uuid references public.usuario (id),
  motivo_inativacao text,

  constraint numero_nasce_no_envio check ((numero is null) = (enviada_em is null)),
  constraint inativacao_exige_motivo check (
    (inativada_em is null and motivo_inativacao is null)
    or (inativada_em is not null and nullif(trim(motivo_inativacao), '') is not null)
  )
);

create index solicitacao_por_status on public.solicitacao (status);
create index solicitacao_por_criador on public.solicitacao (criado_por);
create index solicitacao_por_envio on public.solicitacao (enviada_em);


-- -----------------------------------------------------------------------------
-- 5. Lote
-- -----------------------------------------------------------------------------

create table public.lote (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  origem_cd text not null references public.cd (codigo),
  destino_cd text not null references public.cd (codigo),
  filtros jsonb not null default '{}',
  teto_valor numeric(16, 2) not null check (teto_valor > 0),
  valor_total numeric(16, 2) not null default 0 check (valor_total >= 0),
  quantidade_de_linhas integer not null default 0 check (quantidade_de_linhas >= 0),
  status public.status_lote not null default 'aberto',
  criado_por uuid not null references public.usuario (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fechado_em timestamptz,
  cancelado_em timestamptz,
  cancelado_por uuid references public.usuario (id),

  constraint lote_origem_diferente_do_destino check (origem_cd <> destino_cd),
  constraint lote_fechado_tem_data check ((status = 'fechado') = (fechado_em is not null)),
  constraint lote_cancelado_tem_data check ((status = 'cancelado') = (cancelado_em is not null))
);

create index lote_por_status on public.lote (status);
create index lote_por_rota on public.lote (origem_cd, destino_cd);

create trigger numerar_lote
before insert on public.lote
for each row execute function public.atribuir_numero('LOT');


-- -----------------------------------------------------------------------------
-- 6. Execução (cada confirmação de resultado, por Excel ou pela tela)
-- -----------------------------------------------------------------------------

create table public.execucao (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  lote_id uuid references public.lote (id),
  origem public.origem_execucao not null,
  status public.status_execucao not null default 'em_conferencia',
  arquivo_nome text,
  arquivo_caminho text,
  quantidade_de_linhas integer not null default 0 check (quantidade_de_linhas >= 0),
  resumo jsonb not null default '{}',
  criado_por uuid not null references public.usuario (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fechada_em timestamptz,
  fechada_por uuid references public.usuario (id),   -- null = fechamento automático
  estornada_em timestamptz,
  estornada_por uuid references public.usuario (id),
  motivo_estorno text,

  constraint excel_exige_lote_e_arquivo check (
    origem <> 'excel'
    or (lote_id is not null and arquivo_nome is not null and arquivo_caminho is not null)
  ),
  constraint execucao_fechada_tem_data check ((status = 'fechada') = (fechada_em is not null)),
  constraint estorno_exige_motivo check (
    (status = 'estornada') = (estornada_em is not null)
    and (status <> 'estornada' or nullif(trim(motivo_estorno), '') is not null)
  )
);

create index execucao_por_lote on public.execucao (lote_id, created_at desc);
create index execucao_em_conferencia on public.execucao (created_at) where status = 'em_conferencia';

create trigger numerar_execucao
before insert on public.execucao
for each row execute function public.atribuir_numero('EXE');


-- -----------------------------------------------------------------------------
-- 7. Linha da solicitação
-- -----------------------------------------------------------------------------

create table public.solicitacao_item (
  id uuid primary key default gen_random_uuid(),          -- chave usada no Excel
  solicitacao_id uuid not null references public.solicitacao (id),
  linha smallint not null check (linha >= 1),
  produto_codigo integer not null references public.produto (codigo),
  origem_cd text not null references public.cd (codigo),
  destino_cd text not null references public.cd (codigo),
  quantidade_solicitada integer not null check (quantidade_solicitada > 0),
  cmv_unitario numeric(14, 2) check (cmv_unitario is null or cmv_unitario >= 0),  -- snapshot na inclusão
  quantidade_executada integer,
  status public.status_item not null default 'pendente',
  motivo text,
  executado_em date,
  executado_por uuid references public.usuario (id),
  lote_id uuid references public.lote (id),
  execucao_id uuid references public.execucao (id),         -- execução do resultado atual
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint linha_unica_na_solicitacao unique (solicitacao_id, linha),
  constraint produto_e_rota_unicos_na_solicitacao
    unique (solicitacao_id, produto_codigo, origem_cd, destino_cd),
  constraint item_origem_diferente_do_destino check (origem_cd <> destino_cd),
  constraint resultado_coerente_com_o_status check (
    case status
      when 'pendente' then
        lote_id is null and quantidade_executada is null and execucao_id is null
        and executado_em is null and motivo is null
      when 'em_processamento' then
        lote_id is not null and quantidade_executada is null and execucao_id is null
        and executado_em is null and motivo is null
      when 'transferido' then
        quantidade_executada = quantidade_solicitada
        and execucao_id is not null and executado_em is not null
      when 'transferido_parcial' then
        quantidade_executada > 0 and quantidade_executada < quantidade_solicitada
        and nullif(trim(motivo), '') is not null
        and execucao_id is not null and executado_em is not null
      when 'nao_realizado' then
        quantidade_executada = 0
        and nullif(trim(motivo), '') is not null
        and execucao_id is not null and executado_em is not null
    end
  )
);

create index solicitacao_item_por_rota_e_status on public.solicitacao_item (origem_cd, destino_cd, status);
create index solicitacao_item_por_lote on public.solicitacao_item (lote_id);
create index solicitacao_item_por_execucao on public.solicitacao_item (execucao_id);
create index solicitacao_item_por_produto on public.solicitacao_item (produto_codigo);


-- -----------------------------------------------------------------------------
-- 8. Invariantes da linha: limite e trava de edição
-- -----------------------------------------------------------------------------

create function public.validar_alteracao_da_linha()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  limite_de_linhas integer := public.obter_constante_inteira('limite_de_linhas_por_solicitacao');
  id_da_solicitacao uuid;
  status_da_solicitacao public.status_solicitacao;
  alterou_dados_da_linha boolean;
begin
  if tg_op = 'DELETE' then
    id_da_solicitacao := old.solicitacao_id;
  else
    id_da_solicitacao := new.solicitacao_id;
  end if;

  -- Trava a solicitação: serializa inclusões simultâneas (limite de linhas).
  select solicitacao.status into status_da_solicitacao
  from public.solicitacao
  where solicitacao.id = id_da_solicitacao
  for update;

  if tg_op = 'UPDATE' then
    alterou_dados_da_linha :=
      (new.solicitacao_id, new.linha, new.produto_codigo, new.origem_cd, new.destino_cd,
       new.quantidade_solicitada, new.cmv_unitario)
      is distinct from
      (old.solicitacao_id, old.linha, old.produto_codigo, old.origem_cd, old.destino_cd,
       old.quantidade_solicitada, old.cmv_unitario);
    -- Mudanças só de resultado (operação) não passam pelas travas do solicitante.
    if not alterou_dados_da_linha then
      return new;
    end if;
    if new.solicitacao_id <> old.solicitacao_id then
      perform public.lancar_erro_de_negocio('SOL_LINHA_TRAVADA', 'A linha não pode mudar de solicitação.');
    end if;
  end if;

  if not public.calcular_solicitacao_aceita_alteracao_de_linhas(status_da_solicitacao) then
    perform public.lancar_erro_de_negocio(
      'SOL_NAO_ACEITA_ALTERACAO',
      'Esta solicitação não aceita mais alterações nas linhas.'
    );
  end if;

  if tg_op in ('UPDATE', 'DELETE')
     and not public.calcular_linha_pode_ser_editada(old.status, old.lote_id) then
    perform public.lancar_erro_de_negocio(
      'SOL_LINHA_TRAVADA',
      'A linha já está com a operação e não pode ser alterada.'
    );
  end if;

  if tg_op = 'INSERT' and (
    select count(*) from public.solicitacao_item where solicitacao_id = id_da_solicitacao
  ) >= limite_de_linhas then
    perform public.lancar_erro_de_negocio(
      'SOL_LIMITE_LINHAS',
      format('A solicitação já tem %s linhas.', limite_de_linhas)
    );
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger validar_linha
before insert or update or delete on public.solicitacao_item
for each row execute function public.validar_alteracao_da_linha();


-- -----------------------------------------------------------------------------
-- 9. Status da solicitação (sempre calculado)
-- -----------------------------------------------------------------------------

-- Status pelas linhas, para uma solicitação já enviada e não inativada.
create function public.calcular_status_pelas_linhas(id_da_solicitacao uuid)
returns public.status_solicitacao
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  total integer;
  pendentes integer;
  finais_fechadas integer;
  transferidas_fechadas integer;
begin
  select
    count(*),
    count(*) filter (where item.status = 'pendente'),
    count(*) filter (where public.calcular_status_e_final(item.status) and execucao.status = 'fechada'),
    count(*) filter (where item.status = 'transferido' and execucao.status = 'fechada')
  into total, pendentes, finais_fechadas, transferidas_fechadas
  from public.solicitacao_item item
  left join public.execucao on execucao.id = item.execucao_id
  where item.solicitacao_id = id_da_solicitacao;

  if pendentes = total then
    return 'enviada';
  end if;
  if finais_fechadas = total then
    if transferidas_fechadas = total then
      return 'concluida';
    end if;
    return 'concluida_com_pendencias';
  end if;
  return 'em_execucao';
end;
$$;

-- before insert/update em solicitacao: aplica o status calculado e a data de conclusão.
create function public.aplicar_status_calculado_da_solicitacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.status := case
    when new.inativada_em is not null then 'inativa'::public.status_solicitacao
    when new.enviada_em is null then 'rascunho'::public.status_solicitacao
    else public.calcular_status_pelas_linhas(new.id)
  end;

  if new.status in ('concluida', 'concluida_com_pendencias') then
    new.concluida_em := coalesce(new.concluida_em, now());
  else
    new.concluida_em := null;
  end if;

  return new;
end;
$$;

create trigger aplicar_status_calculado
before insert or update on public.solicitacao
for each row execute function public.aplicar_status_calculado_da_solicitacao();

-- Força o recálculo (o trigger acima faz o trabalho).
create function public.recalcular_status_da_solicitacao(id_da_solicitacao uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao set status = status where id = id_da_solicitacao;
$$;

create function public.recalcular_status_apos_mudanca_na_linha()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.recalcular_status_da_solicitacao(new.solicitacao_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.solicitacao_id <> new.solicitacao_id) then
    perform public.recalcular_status_da_solicitacao(old.solicitacao_id);
  end if;
  return null;
end;
$$;

create trigger recalcular_status_da_solicitacao
after insert or update or delete on public.solicitacao_item
for each row execute function public.recalcular_status_apos_mudanca_na_linha();

-- Fechar ou estornar uma execução muda o status das solicitações das linhas dela.
create function public.recalcular_status_apos_mudanca_na_execucao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalcular_status_da_solicitacao(solicitacao_afetada.solicitacao_id)
  from (
    select distinct item.solicitacao_id
    from public.solicitacao_item item
    where item.execucao_id = new.id
  ) solicitacao_afetada;
  return null;
end;
$$;

create trigger recalcular_status_das_solicitacoes
after update of status on public.execucao
for each row
when (old.status is distinct from new.status)
execute function public.recalcular_status_apos_mudanca_na_execucao();


-- -----------------------------------------------------------------------------
-- 10. Datas de alteração e auditoria
-- -----------------------------------------------------------------------------

create trigger atualizar_solicitacao
before update on public.solicitacao
for each row execute function public.marcar_data_de_alteracao();

create trigger atualizar_lote
before update on public.lote
for each row execute function public.marcar_data_de_alteracao();

create trigger atualizar_execucao
before update on public.execucao
for each row execute function public.marcar_data_de_alteracao();

create trigger atualizar_solicitacao_item
before update on public.solicitacao_item
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_solicitacao
after insert or update on public.solicitacao
for each row execute function public.gravar_historico('id');

create trigger auditar_lote
after insert or update on public.lote
for each row execute function public.gravar_historico('id');

create trigger auditar_execucao
after insert or update on public.execucao
for each row execute function public.gravar_historico('id');

create trigger auditar_solicitacao_item
after insert or update or delete on public.solicitacao_item
for each row execute function public.gravar_historico('id');

-- Histórico das linhas consultado pela solicitação.
create index historico_por_solicitacao_da_linha
on public.historico (((coalesce(depois, antes) ->> 'solicitacao_id')))
where tabela = 'solicitacao_item';


-- -----------------------------------------------------------------------------
-- 11. Views de leitura (security invoker: respeitam o RLS de quem consulta)
-- -----------------------------------------------------------------------------

create view public.solicitacao_item_detalhado
with (security_invoker = true)
as
select
  item.*,
  produto.descricao as produto_descricao,
  produto.laboratorio as produto_laboratorio,
  produto.comprador as produto_comprador,
  produto.tributacao as produto_tributacao,
  produto.tipo_de_conservacao as produto_tipo_de_conservacao,
  produto.situacao_do_produto as produto_situacao,
  item.quantidade_solicitada * item.cmv_unitario as valor,
  public.calcular_linha_pode_ser_editada(item.status, item.lote_id) as pode_ser_editada,
  coalesce(execucao.status = 'em_conferencia', false) as esta_em_conferencia,
  lote.numero as lote_numero,
  execucao.numero as execucao_numero
from public.solicitacao_item item
join public.produto on produto.codigo = item.produto_codigo
left join public.lote on lote.id = item.lote_id
left join public.execucao on execucao.id = item.execucao_id;

create view public.solicitacao_resumo
with (security_invoker = true)
as
select
  solicitacao.*,
  usuario.nome as criado_por_nome,
  coalesce(linhas.quantidade_de_linhas, 0) as quantidade_de_linhas,
  coalesce(linhas.quantidade_de_linhas_finalizadas, 0) as quantidade_de_linhas_finalizadas,
  coalesce(linhas.valor_total, 0) as valor_total,
  case
    when solicitacao.status in ('enviada', 'em_execucao') then
      (now() at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
      - (solicitacao.enviada_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
  end as dias_em_aberto
from public.solicitacao
join public.usuario on usuario.id = solicitacao.criado_por
left join lateral (
  select
    count(*) as quantidade_de_linhas,
    count(*) filter (where public.calcular_status_e_final(item.status)) as quantidade_de_linhas_finalizadas,
    sum(item.quantidade_solicitada * item.cmv_unitario) as valor_total
  from public.solicitacao_item item
  where item.solicitacao_id = solicitacao.id
) linhas on true;


-- -----------------------------------------------------------------------------
-- 12. RLS
-- -----------------------------------------------------------------------------

alter table public.numeracao enable row level security;      -- sem policy: ninguém lê
alter table public.solicitacao enable row level security;
alter table public.solicitacao_item enable row level security;
alter table public.lote enable row level security;
alter table public.execucao enable row level security;

-- Dono vê as próprias (inclusive rascunho). Planejamento, operação e admin veem
-- todas as enviadas. Comercial só vê as próprias.
create policy solicitacao_leitura on public.solicitacao
for select to authenticated
using (
  (criado_por = (select auth.uid()) and (select public.perfil_atual()) is not null)
  or ((select public.perfil_atual()) in ('planejamento', 'operacao', 'admin') and status <> 'rascunho')
);

-- A linha segue a visibilidade da solicitação (o RLS da subconsulta se aplica).
create policy solicitacao_item_leitura on public.solicitacao_item
for select to authenticated
using (exists (select 1 from public.solicitacao where solicitacao.id = solicitacao_item.solicitacao_id));

create policy lote_leitura on public.lote
for select to authenticated
using (
  (select public.perfil_atual()) in ('operacao', 'admin')
  or exists (select 1 from public.solicitacao_item item where item.lote_id = lote.id)
);

create policy execucao_leitura on public.execucao
for select to authenticated
using (
  (select public.perfil_atual()) in ('operacao', 'admin')
  or exists (select 1 from public.solicitacao_item item where item.execucao_id = execucao.id)
);

create policy historico_leitura_das_solicitacoes on public.historico
for select to authenticated
using (
  (tabela = 'solicitacao'
    and exists (select 1 from public.solicitacao where solicitacao.id::text = historico.registro_id))
  or (tabela = 'solicitacao_item'
    and exists (
      select 1 from public.solicitacao
      where solicitacao.id::text = coalesce(historico.depois, historico.antes) ->> 'solicitacao_id'
    ))
  or (tabela in ('lote', 'execucao') and (select public.perfil_atual()) in ('operacao', 'admin'))
);


-- -----------------------------------------------------------------------------
-- 13. Grants explícitos
-- -----------------------------------------------------------------------------

revoke all on table
  public.numeracao, public.solicitacao, public.solicitacao_item, public.lote, public.execucao,
  public.solicitacao_item_detalhado, public.solicitacao_resumo
from anon, authenticated;

grant select on table
  public.solicitacao, public.solicitacao_item, public.lote, public.execucao,
  public.solicitacao_item_detalhado, public.solicitacao_resumo
to authenticated;

revoke all on function public.obter_constante_texto(text) from public, anon, authenticated;
revoke all on function public.gerar_proximo_numero(text) from public, anon, authenticated;
revoke all on function public.atribuir_numero() from public, anon, authenticated;
revoke all on function public.calcular_solicitacao_aceita_alteracao_de_linhas(public.status_solicitacao) from public, anon, authenticated;
revoke all on function public.validar_alteracao_da_linha() from public, anon, authenticated;
revoke all on function public.calcular_status_pelas_linhas(uuid) from public, anon, authenticated;
revoke all on function public.aplicar_status_calculado_da_solicitacao() from public, anon, authenticated;
revoke all on function public.recalcular_status_da_solicitacao(uuid) from public, anon, authenticated;
revoke all on function public.recalcular_status_apos_mudanca_na_linha() from public, anon, authenticated;
revoke all on function public.recalcular_status_apos_mudanca_na_execucao() from public, anon, authenticated;

-- Funções puras usadas pelas views (security invoker): leitura liberada.
revoke all on function public.calcular_status_e_final(public.status_item) from public, anon;
revoke all on function public.calcular_linha_pode_ser_editada(public.status_item, uuid) from public, anon;
grant execute on function public.calcular_status_e_final(public.status_item) to authenticated;
grant execute on function public.calcular_linha_pode_ser_editada(public.status_item, uuid) to authenticated;
-- obter_constante_texto é usada pela view de resumo.
grant execute on function public.obter_constante_texto(text) to authenticated;
