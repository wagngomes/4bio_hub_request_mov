-- =============================================================================
-- 0015: rotas entre CDs (habilitação e SLA)
--
-- Cada rota origem → destino tem "habilitada" (sim/não) e o SLA em dias úteis.
-- O admin cadastra pela tela ou sobe um CSV (códigos ou siglas dos CDs).
--
-- Regras:
--   - Linha nova ou alterada na solicitação só passa se a rota estiver
--     cadastrada E habilitada (rota sem cadastro = bloqueada). Linhas já gravadas
--     continuam como estão; o processamento não confere a rota.
--   - Previsão de entrega da linha = data de execução + SLA em dias úteis
--     (segunda a sexta; feriados não entram). Só para transferido e parcial.
--     É gravada na linha quando o resultado entra (trigger), com o SLA daquele
--     momento: mudar o SLA depois não altera previsões já dadas. Desfazer o
--     resultado apaga a previsão.
--   - SLA obrigatório quando a rota está habilitada; opcional quando não está.
--
-- 1. Constante do SLA máximo.
-- 2. Tabela rota (RLS: todo perfil lê; histórico).
-- 3. Regras puras: rota habilitada, soma de dias úteis, previsão.
-- 4. Coluna solicitacao_item.previsao_de_entrega + trigger; view
--    solicitacao_item_detalhado passa a mostrá-la.
-- 5. calcular_erro_do_item passa a conferir a rota.
-- 6. RPCs do admin: simular_importacao_de_rotas, importar_rotas, salvar_rota.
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
    'tamanho_maximo_da_mensagem', 2000,
    'sla_maximo_em_dias_uteis', 90
  );
$$;


-- -----------------------------------------------------------------------------
-- 2. Rotas
-- -----------------------------------------------------------------------------

create table public.rota (
  id uuid primary key default gen_random_uuid(),
  origem_cd text not null references public.cd (codigo),
  destino_cd text not null references public.cd (codigo),
  esta_habilitada boolean not null,
  sla_em_dias_uteis smallint check (sla_em_dias_uteis is null or sla_em_dias_uteis >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rota_unica unique (origem_cd, destino_cd),
  constraint rota_origem_diferente_do_destino check (origem_cd <> destino_cd),
  constraint rota_habilitada_tem_sla check (not esta_habilitada or sla_em_dias_uteis is not null)
);

create trigger atualizar_rota
before update on public.rota
for each row execute function public.marcar_data_de_alteracao();

create trigger auditar_rota
after insert or update or delete on public.rota
for each row execute function public.gravar_historico('id');

alter table public.rota enable row level security;

-- Todo perfil lê (a tela da solicitação pode mostrar as rotas e o SLA).
create policy rota_leitura on public.rota
for select to authenticated
using ((select public.perfil_atual()) is not null);

revoke all on table public.rota from anon, authenticated;
grant select on table public.rota to authenticated;


-- -----------------------------------------------------------------------------
-- 3. Regras puras
-- -----------------------------------------------------------------------------

create function public.calcular_rota_esta_habilitada(origem text, destino text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select rota.esta_habilitada from public.rota
    where rota.origem_cd = origem and rota.destino_cd = destino
  ), false);
$$;

-- Data + N dias úteis (segunda a sexta). 0 dias = a própria data.
create function public.calcular_data_somando_dias_uteis(data_inicial date, dias integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when data_inicial is null or dias is null then null
    when dias <= 0 then data_inicial
    else (
      select dia::date
      from generate_series((data_inicial + 1)::timestamp, (data_inicial + dias * 2 + 7)::timestamp, interval '1 day') dia
      where extract(isodow from dia) < 6
      order by dia
      offset dias - 1
      limit 1
    )
  end;
$$;

-- Só linhas transferidas (total ou parcial) com data de execução e rota com SLA.
create function public.calcular_previsao_de_entrega(
  status public.status_item,
  executado_em date,
  origem text,
  destino text
)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when status in ('transferido', 'transferido_parcial') and executado_em is not null then
      public.calcular_data_somando_dias_uteis(
        executado_em,
        (select rota.sla_em_dias_uteis from public.rota
         where rota.origem_cd = origem and rota.destino_cd = destino)
      )
  end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Previsão de entrega na linha
-- -----------------------------------------------------------------------------

-- Sem preenchimento retroativo: a tabela de rotas nasce vazia, então as linhas
-- já processadas não teriam SLA para calcular.
alter table public.solicitacao_item add column previsao_de_entrega date;

-- Invariante: a previsão acompanha o resultado (entra com ele, sai com ele).
create function public.marcar_previsao_de_entrega()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.previsao_de_entrega := public.calcular_previsao_de_entrega(
    new.status, new.executado_em, new.origem_cd, new.destino_cd
  );
  return new;
end;
$$;

create trigger marcar_previsao_de_entrega
before insert or update of status, executado_em, origem_cd, destino_cd on public.solicitacao_item
for each row execute function public.marcar_previsao_de_entrega();

-- Mesmas colunas, na mesma ordem, com a previsão no fim (create or replace não
-- aceita reordenar; item.* agora traria a coluna nova no meio).
create or replace view public.solicitacao_item_detalhado
with (security_invoker = true)
as
select
  item.id,
  item.solicitacao_id,
  item.linha,
  item.produto_codigo,
  item.origem_cd,
  item.destino_cd,
  item.quantidade_solicitada,
  item.cmv_unitario,
  item.quantidade_executada,
  item.status,
  item.motivo,
  item.executado_em,
  item.executado_por,
  item.lote_id,
  item.execucao_id,
  item.created_at,
  item.updated_at,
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
  execucao.numero as execucao_numero,
  item.previsao_de_entrega
from public.solicitacao_item item
join public.produto on produto.codigo = item.produto_codigo
left join public.lote on lote.id = item.lote_id
left join public.execucao on execucao.id = item.execucao_id;


-- -----------------------------------------------------------------------------
-- 5. A linha da solicitação confere a rota
-- -----------------------------------------------------------------------------

create or replace function public.calcular_erro_do_item(id_da_solicitacao uuid, item jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  texto_do_id text := nullif(trim(item ->> 'id'), '');
  texto_do_produto text := trim(item ->> 'produto_codigo');
  texto_da_quantidade text := trim(item ->> 'quantidade_solicitada');
  origem text := public.calcular_codigo_do_cd(item ->> 'origem');
  destino text := public.calcular_codigo_do_cd(item ->> 'destino');
  id_do_item uuid;
  linha_existente public.solicitacao_item;
  produto_encontrado public.produto;
begin
  if texto_do_id is not null then
    if texto_do_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return public.montar_erro('SOL_LINHA_INEXISTENTE', 'Linha não encontrada.');
    end if;
    id_do_item := texto_do_id::uuid;
    select * into linha_existente
    from public.solicitacao_item
    where solicitacao_item.id = id_do_item and solicitacao_item.solicitacao_id = id_da_solicitacao;
    if not found then
      return public.montar_erro('SOL_LINHA_INEXISTENTE', 'Linha não encontrada nesta solicitação.');
    end if;
    if not public.calcular_linha_pode_ser_editada(linha_existente.status, linha_existente.lote_id) then
      return public.montar_erro('SOL_LINHA_TRAVADA', 'A linha já está com a operação e não pode ser alterada.');
    end if;
  end if;

  if texto_do_produto is null or texto_do_produto !~ '^\d{1,9}$' then
    return public.montar_erro('SOL_PRODUTO_INEXISTENTE', 'Informe um código de produto válido.');
  end if;
  select * into produto_encontrado from public.produto where codigo = texto_do_produto::integer;
  if not found then
    return public.montar_erro('SOL_PRODUTO_INEXISTENTE', format('Produto %s não encontrado.', texto_do_produto));
  end if;
  if produto_encontrado.situacao_do_produto = 'INATIVO'
     and coalesce((item ->> 'confirmar_produto_inativo')::boolean, false) is not true then
    return public.montar_erro('SOL_PRODUTO_INATIVO', format('O produto %s está INATIVO. Confirme para incluir.', texto_do_produto));
  end if;

  if origem is null then
    return public.montar_erro('SOL_CD_INVALIDO', 'CD de origem inexistente ou inativo.');
  end if;
  if destino is null then
    return public.montar_erro('SOL_CD_INVALIDO', 'CD de destino inexistente ou inativo.');
  end if;
  if origem = destino then
    return public.montar_erro('SOL_ORIGEM_IGUAL_DESTINO', 'A origem deve ser diferente do destino.');
  end if;

  -- 0015: só rotas cadastradas como habilitadas (rota sem cadastro = bloqueada).
  if not public.calcular_rota_esta_habilitada(origem, destino) then
    return public.montar_erro(
      'SOL_ROTA_NAO_HABILITADA',
      format('A rota %s → %s não está habilitada para transferência.', origem, destino)
    );
  end if;

  if texto_da_quantidade is null or texto_da_quantidade !~ '^\d{1,9}$' or texto_da_quantidade::integer <= 0 then
    return public.montar_erro('SOL_QUANTIDADE_INVALIDA', 'A quantidade deve ser um número inteiro maior que zero.');
  end if;

  if exists (
    select 1 from public.solicitacao_item
    where solicitacao_item.solicitacao_id = id_da_solicitacao
      and solicitacao_item.produto_codigo = texto_do_produto::integer
      and solicitacao_item.origem_cd = origem
      and solicitacao_item.destino_cd = destino
      and solicitacao_item.id is distinct from id_do_item
  ) then
    return public.montar_erro('SOL_LINHA_DUPLICADA', 'Já existe uma linha com este produto, origem e destino.');
  end if;

  return null;
end;
$$;


-- -----------------------------------------------------------------------------
-- 6. RPCs do admin
--    rotas = [{ "origem": "1" | "VAR-SP", "destino": ..., "esta_habilitada": bool,
--               "sla_em_dias_uteis": int | null }]
--    Retorno das RPCs de lista: { ok, erros: [{indice, codigo, mensagem}], novas, alteradas }
-- -----------------------------------------------------------------------------

create function public.calcular_erro_da_rota(rota jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  origem text := public.calcular_codigo_do_cd(rota ->> 'origem');
  destino text := public.calcular_codigo_do_cd(rota ->> 'destino');
  texto_do_sla text := nullif(trim(rota ->> 'sla_em_dias_uteis'), '');
  sla_maximo integer := public.obter_constante_inteira('sla_maximo_em_dias_uteis');
begin
  if origem is null then
    return public.montar_erro('ROTA_CD_INVALIDO', format('CD de origem %s inexistente ou inativo.', coalesce(rota ->> 'origem', '')));
  end if;
  if destino is null then
    return public.montar_erro('ROTA_CD_INVALIDO', format('CD de destino %s inexistente ou inativo.', coalesce(rota ->> 'destino', '')));
  end if;
  if origem = destino then
    return public.montar_erro('ROTA_ORIGEM_IGUAL_DESTINO', 'A origem deve ser diferente do destino.');
  end if;
  if jsonb_typeof(rota -> 'esta_habilitada') is distinct from 'boolean' then
    return public.montar_erro('ROTA_HABILITADA_INVALIDA', 'Informe se a rota está habilitada (sim ou não).');
  end if;
  if texto_do_sla is not null and (texto_do_sla !~ '^\d{1,4}$' or texto_do_sla::integer > sla_maximo) then
    return public.montar_erro('ROTA_SLA_INVALIDO', format('O SLA deve ser um número inteiro de 0 a %s dias úteis.', sla_maximo));
  end if;
  if (rota ->> 'esta_habilitada')::boolean and texto_do_sla is null then
    return public.montar_erro('ROTA_SLA_OBRIGATORIO', 'Rota habilitada precisa de SLA.');
  end if;
  return null;
end;
$$;

create function public.calcular_erros_das_rotas(rotas jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  erros jsonb := '[]';
  item record;
  erro jsonb;
  chave text;
  chaves_vistas text[] := '{}';
begin
  if rotas is null or jsonb_typeof(rotas) <> 'array' or jsonb_array_length(rotas) = 0 then
    return jsonb_build_array(
      public.montar_erro('ROTA_VAZIA', 'Informe pelo menos uma rota.') || jsonb_build_object('indice', null)
    );
  end if;
  for item in select valor, indice from jsonb_array_elements(rotas) with ordinality as linha(valor, indice) loop
    erro := public.calcular_erro_da_rota(item.valor);
    chave := concat_ws('|',
      public.calcular_codigo_do_cd(item.valor ->> 'origem'),
      public.calcular_codigo_do_cd(item.valor ->> 'destino'));
    if erro is null and chave = any (chaves_vistas) then
      erro := public.montar_erro('ROTA_DUPLICADA', 'Origem e destino repetidos neste arquivo.');
    end if;
    chaves_vistas := chaves_vistas || chave;
    if erro is not null then
      erros := erros || jsonb_build_array(erro || jsonb_build_object('indice', item.indice));
    end if;
  end loop;
  return erros;
end;
$$;

-- Quantas rotas da lista são novas e quantas já existem (e serão alteradas).
create function public.calcular_contagem_das_rotas(rotas jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'novas', count(*) filter (where rota.id is null),
    'alteradas', count(*) filter (where rota.id is not null)
  )
  from jsonb_array_elements(rotas) as linha(valor)
  left join public.rota
    on rota.origem_cd = public.calcular_codigo_do_cd(linha.valor ->> 'origem')
    and rota.destino_cd = public.calcular_codigo_do_cd(linha.valor ->> 'destino');
$$;

create function public.gravar_rotas(rotas jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.rota (origem_cd, destino_cd, esta_habilitada, sla_em_dias_uteis)
  select
    public.calcular_codigo_do_cd(linha.valor ->> 'origem'),
    public.calcular_codigo_do_cd(linha.valor ->> 'destino'),
    (linha.valor ->> 'esta_habilitada')::boolean,
    nullif(trim(linha.valor ->> 'sla_em_dias_uteis'), '')::smallint
  from jsonb_array_elements(rotas) as linha(valor)
  on conflict (origem_cd, destino_cd) do update
  set esta_habilitada = excluded.esta_habilitada,
      sla_em_dias_uteis = excluded.sla_em_dias_uteis
  where (rota.esta_habilitada, rota.sla_em_dias_uteis)
        is distinct from (excluded.esta_habilitada, excluded.sla_em_dias_uteis);
$$;

-- Prévia do upload (nada é gravado).
create function public.simular_importacao_de_rotas(rotas jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  erros jsonb;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  erros := public.calcular_erros_das_rotas(rotas);
  return jsonb_build_object('ok', jsonb_array_length(erros) = 0, 'erros', erros)
    || case when jsonb_array_length(erros) = 0 then public.calcular_contagem_das_rotas(rotas)
            else jsonb_build_object('novas', 0, 'alteradas', 0) end;
end;
$$;

-- Tudo ou nada: com qualquer erro, nada é gravado e os erros voltam por linha.
create function public.importar_rotas(rotas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  erros jsonb;
  contagem jsonb;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  erros := public.calcular_erros_das_rotas(rotas);
  if jsonb_array_length(erros) > 0 then
    return jsonb_build_object('ok', false, 'erros', erros, 'novas', 0, 'alteradas', 0);
  end if;
  contagem := public.calcular_contagem_das_rotas(rotas);
  perform public.gravar_rotas(rotas);
  return jsonb_build_object('ok', true, 'erros', '[]'::jsonb) || contagem;
end;
$$;

-- Uma rota pela tela (cria ou altera).
create function public.salvar_rota(origem text, destino text, esta_habilitada boolean, sla_em_dias_uteis integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rota jsonb := jsonb_build_object(
    'origem', origem, 'destino', destino,
    'esta_habilitada', esta_habilitada, 'sla_em_dias_uteis', sla_em_dias_uteis
  );
  erro jsonb;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  erro := public.calcular_erro_da_rota(rota);
  if erro is not null then
    perform public.lancar_erro_de_negocio(erro ->> 'codigo', erro ->> 'mensagem');
  end if;
  perform public.gravar_rotas(jsonb_build_array(rota));
end;
$$;


-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function public.calcular_rota_esta_habilitada(text, text) from public, anon, authenticated;
revoke all on function public.calcular_data_somando_dias_uteis(date, integer) from public, anon, authenticated;
revoke all on function public.calcular_previsao_de_entrega(public.status_item, date, text, text) from public, anon, authenticated;
revoke all on function public.marcar_previsao_de_entrega() from public, anon, authenticated;
revoke all on function public.calcular_erro_da_rota(jsonb) from public, anon, authenticated;
revoke all on function public.calcular_erros_das_rotas(jsonb) from public, anon, authenticated;
revoke all on function public.calcular_contagem_das_rotas(jsonb) from public, anon, authenticated;
revoke all on function public.gravar_rotas(jsonb) from public, anon, authenticated;

revoke all on function public.simular_importacao_de_rotas(jsonb) from public, anon;
revoke all on function public.importar_rotas(jsonb) from public, anon;
revoke all on function public.salvar_rota(text, text, boolean, integer) from public, anon;
grant execute on function public.simular_importacao_de_rotas(jsonb) to authenticated;
grant execute on function public.importar_rotas(jsonb) to authenticated;
grant execute on function public.salvar_rota(text, text, boolean, integer) to authenticated;
