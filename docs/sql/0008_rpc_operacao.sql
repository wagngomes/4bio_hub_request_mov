-- =============================================================================
-- 0008_rpc_operacao.sql: RPCs da operação (T10)
--
-- Motor de lotes, execuções (Excel do lote ou tela), desfazer e fechamento.
-- As tabelas lote e execucao nasceram na 0002; o bucket e as policies, na 0005.
--
-- Camadas (B5):
--   exigir_*   → autorização (exigir_perfil, da 0003)
--   validar_*  → regras que lançam erro de negócio
--   calcular_* → funções sem efeito colateral (motor, erros por linha, resumo)
--   marcar_*   → persistência
--   enfileirar_* → e-mails de retorno (só no fechamento)
--
-- RPCs públicas (operação e admin):
--   simular_lotes, criar_lotes, cancelar_lote,
--   simular_execucao, registrar_execucao, desfazer_execucao, fechar_lote.
-- Service role (rodada agendada): fechar_execucoes_pendentes.
--
-- Regras (PRD A6 + CLAUDE.md, decisões 4 a 6):
--   - Motor: linhas pendentes sem lote, de solicitações enviadas ou em
--     execução, na origem → destino e nos filtros. valor = quantidade ×
--     cmv_unitario (foto da inclusão). Sem CMV (null ou 0) fica fora, com
--     aviso. Ordem: enviada_em, número, linha. First-fit; a linha nunca é
--     dividida; a que sozinha passa do teto vai para um lote próprio, com aviso.
--   - Cancelar lote: só aberto e sem nenhuma linha com resultado.
--   - Linha em lote não é processada na tela (só pelo Excel do lote).
--   - Todo resultado nasce em conferência; desfazer só a última execução do
--     lote (ou a execução da tela), enquanto está em conferência.
--   - Lote só fecha quando todas as linhas têm resultado (lote importado).
--   - E-mails de retorno só no fechamento: solicitação concluída ou, se ainda
--     não concluiu, linha não realizada.
--   - O fechamento automático fecha as execuções em conferência de dias
--     anteriores (horário de Brasília) e os lotes que ficarem completos. A
--     rodada roda logo depois da meia-noite: equivale ao fechamento das 23h59.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Regras puras
-- -----------------------------------------------------------------------------

create function public.calcular_valor_da_linha(quantidade integer, cmv_unitario numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select round(quantidade * cmv_unitario, 2);
$$;

-- Linha sem CMV não entra no motor.
create function public.calcular_linha_possui_cmv(cmv_unitario numeric)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cmv_unitario, 0) > 0;
$$;

-- Status final pela quantidade executada.
create function public.calcular_status_do_resultado(
  quantidade_solicitada integer,
  quantidade_executada integer
)
returns public.status_item
language sql
immutable
set search_path = ''
as $$
  select case
    when quantidade_executada = quantidade_solicitada then 'transferido'::public.status_item
    when quantidade_executada = 0 then 'nao_realizado'::public.status_item
    else 'transferido_parcial'::public.status_item
  end;
$$;

-- Filtro vazio (null ou []) deixa passar tudo; com valores, só os listados.
create function public.calcular_valor_passa_no_filtro(valor text, valores_permitidos jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select valores_permitidos is null
    or jsonb_typeof(valores_permitidos) <> 'array'
    or jsonb_array_length(valores_permitidos) = 0
    or valor in (select jsonb_array_elements_text(valores_permitidos));
$$;

-- Data de hoje no horário de Brasília.
create function public.calcular_data_de_hoje()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date;
$$;

-- Código do CD (pelo código ou pela sigla), ativo ou não: um CD inativado
-- ainda pode ter linhas pendentes para a operação.
create function public.calcular_codigo_do_cd_cadastrado(codigo_ou_sigla text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select cd.codigo
  from public.cd
  where cd.codigo = upper(trim(codigo_ou_sigla)) or cd.sigla = upper(trim(codigo_ou_sigla))
  limit 1;
$$;


-- -----------------------------------------------------------------------------
-- 2. Motor de lotes
-- -----------------------------------------------------------------------------

-- Chaves aceitas em filtros: conservacao, tributacao, fornecedor, comprador.
-- Cada uma é uma lista de textos (vazia = todos).
create function public.validar_parametros_dos_lotes(
  origem text,
  destino text,
  filtros jsonb,
  teto numeric
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  chave text;
  valores jsonb;
begin
  if public.calcular_codigo_do_cd_cadastrado(origem) is null
     or public.calcular_codigo_do_cd_cadastrado(destino) is null then
    perform public.lancar_erro_de_negocio('LOTE_CD_INVALIDO', 'Escolha a origem e o destino.');
  end if;
  if public.calcular_codigo_do_cd_cadastrado(origem) = public.calcular_codigo_do_cd_cadastrado(destino) then
    perform public.lancar_erro_de_negocio('LOTE_CD_INVALIDO', 'A origem e o destino precisam ser diferentes.');
  end if;
  if teto is null or teto <= 0 then
    perform public.lancar_erro_de_negocio('LOTE_TETO_INVALIDO', 'Informe um teto maior que zero.');
  end if;

  if filtros is null or filtros = 'null'::jsonb then
    return;
  end if;
  if jsonb_typeof(filtros) <> 'object' then
    perform public.lancar_erro_de_negocio('LOTE_FILTROS_INVALIDOS', 'Filtros em formato inválido.');
  end if;
  for chave, valores in select * from jsonb_each(filtros) loop
    if chave not in ('conservacao', 'tributacao', 'fornecedor', 'comprador') then
      perform public.lancar_erro_de_negocio('LOTE_FILTROS_INVALIDOS', format('Filtro desconhecido: %s.', chave));
    end if;
    if jsonb_typeof(valores) not in ('array', 'null')
       or exists (
         select 1 from jsonb_array_elements(case when jsonb_typeof(valores) = 'array' then valores else '[]' end) elemento
         where jsonb_typeof(elemento) <> 'string'
       ) then
      perform public.lancar_erro_de_negocio('LOTE_FILTROS_INVALIDOS', format('O filtro %s deve ser uma lista de textos.', chave));
    end if;
  end loop;
end;
$$;

-- Candidatas, na ordem do motor (mais antigas primeiro).
create function public.calcular_linhas_candidatas_aos_lotes(origem text, destino text, filtros jsonb)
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
    and item.status = 'pendente'
    and item.lote_id is null
    and solicitacao.status in ('enviada', 'em_execucao')
    and public.calcular_valor_passa_no_filtro(produto.tipo_de_conservacao, filtros -> 'conservacao')
    and public.calcular_valor_passa_no_filtro(produto.tributacao, filtros -> 'tributacao')
    and public.calcular_valor_passa_no_filtro(produto.laboratorio, filtros -> 'fornecedor')
    and public.calcular_valor_passa_no_filtro(produto.comprador, filtros -> 'comprador')
  order by solicitacao.enviada_em, solicitacao.numero, item.linha;
$$;

-- O motor (first-fit). Não grava nada.
-- Retorno:
-- {
--   "lotes": [{ "indice", "valor_total", "quantidade_de_linhas", "acima_do_teto",
--               "linhas": [{ item_id, solicitacao_numero, linha, produto_codigo,
--                            produto_descricao, quantidade_solicitada, valor }] }],
--   "sem_cmv": [{ item_id, solicitacao_numero, linha, produto_codigo,
--                 produto_descricao, quantidade_solicitada }],
--   "avisos": [{ "codigo", "mensagem" }],
--   "valor_total", "quantidade_de_linhas"
-- }
create function public.calcular_lotes(origem text, destino text, filtros jsonb, teto numeric)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  candidata record;
  valores_dos_lotes numeric[] := '{}';
  linhas_dos_lotes jsonb[] := '{}';
  lotes_acima_do_teto boolean[] := '{}';
  sem_cmv jsonb := '[]';
  avisos jsonb := '[]';
  lotes jsonb := '[]';
  linha_do_lote jsonb;
  posicao integer;
  posicao_escolhida integer;
begin
  for candidata in select * from public.calcular_linhas_candidatas_aos_lotes(origem, destino, filtros) loop
    if not public.calcular_linha_possui_cmv(candidata.cmv_unitario) then
      sem_cmv := sem_cmv || jsonb_build_array(jsonb_build_object(
        'item_id', candidata.item_id,
        'solicitacao_numero', candidata.solicitacao_numero,
        'linha', candidata.linha,
        'produto_codigo', candidata.produto_codigo,
        'produto_descricao', candidata.produto_descricao,
        'quantidade_solicitada', candidata.quantidade_solicitada
      ));
      continue;
    end if;

    linha_do_lote := jsonb_build_object(
      'item_id', candidata.item_id,
      'solicitacao_numero', candidata.solicitacao_numero,
      'linha', candidata.linha,
      'produto_codigo', candidata.produto_codigo,
      'produto_descricao', candidata.produto_descricao,
      'quantidade_solicitada', candidata.quantidade_solicitada,
      'valor', candidata.valor
    );

    posicao_escolhida := null;
    if candidata.valor <= teto then
      for posicao in 1 .. coalesce(array_length(valores_dos_lotes, 1), 0) loop
        if valores_dos_lotes[posicao] + candidata.valor <= teto then
          posicao_escolhida := posicao;
          exit;
        end if;
      end loop;
    end if;

    if posicao_escolhida is null then
      valores_dos_lotes := valores_dos_lotes || candidata.valor;
      linhas_dos_lotes := linhas_dos_lotes || jsonb_build_array(linha_do_lote);
      lotes_acima_do_teto := lotes_acima_do_teto || (candidata.valor > teto);
      if candidata.valor > teto then
        avisos := avisos || jsonb_build_array(public.montar_erro(
          'LOTE_ACIMA_DO_TETO',
          format('A linha %s da %s passa do teto sozinha e ficou num lote próprio.',
                 candidata.linha, candidata.solicitacao_numero)
        ));
      end if;
    else
      valores_dos_lotes[posicao_escolhida] := valores_dos_lotes[posicao_escolhida] + candidata.valor;
      linhas_dos_lotes[posicao_escolhida] := linhas_dos_lotes[posicao_escolhida] || jsonb_build_array(linha_do_lote);
    end if;
  end loop;

  for posicao in 1 .. coalesce(array_length(valores_dos_lotes, 1), 0) loop
    lotes := lotes || jsonb_build_array(jsonb_build_object(
      'indice', posicao,
      'valor_total', valores_dos_lotes[posicao],
      'quantidade_de_linhas', jsonb_array_length(linhas_dos_lotes[posicao]),
      'acima_do_teto', lotes_acima_do_teto[posicao],
      'linhas', linhas_dos_lotes[posicao]
    ));
  end loop;

  if jsonb_array_length(sem_cmv) > 0 then
    avisos := avisos || jsonb_build_array(public.montar_erro(
      'LOTE_SEM_CMV',
      format('%s linha(s) sem CMV ficaram fora dos lotes: processe manualmente.', jsonb_array_length(sem_cmv))
    ));
  end if;

  return jsonb_build_object(
    'lotes', lotes,
    'sem_cmv', sem_cmv,
    'avisos', avisos,
    'valor_total', coalesce((select sum(valor) from unnest(valores_dos_lotes) valor), 0),
    'quantidade_de_linhas', coalesce((select sum(jsonb_array_length(linhas)) from unnest(linhas_dos_lotes) linhas), 0)
  );
end;
$$;

create function public.simular_lotes(origem text, destino text, filtros jsonb, teto numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  perform public.validar_parametros_dos_lotes(origem, destino, filtros, teto);
  return public.calcular_lotes(origem, destino, filtros, teto);
end;
$$;

-- Trava as candidatas da rota: dois "criar lotes" ao mesmo tempo esperam um
-- pelo outro, e o segundo recalcula sem as linhas que o primeiro já pegou.
create function public.marcar_candidatas_da_rota_como_travadas(origem text, destino text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1
  from public.solicitacao_item item
  where item.origem_cd = public.calcular_codigo_do_cd_cadastrado(origem)
    and item.destino_cd = public.calcular_codigo_do_cd_cadastrado(destino)
    and item.status = 'pendente'
    and item.lote_id is null
  for update;
end;
$$;

create function public.marcar_linhas_no_lote(id_do_lote uuid, ids_dos_itens uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao_item
  set status = 'em_processamento', lote_id = id_do_lote
  where solicitacao_item.id = any (ids_dos_itens)
    and solicitacao_item.status = 'pendente'
    and solicitacao_item.lote_id is null;
$$;

-- Retorno: { "lotes": [{ id, numero, valor_total, quantidade_de_linhas }],
--            "sem_cmv": n, "avisos": [...] }
create function public.criar_lotes(origem text, destino text, filtros jsonb, teto numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  calculo jsonb;
  lote_calculado jsonb;
  novo_lote public.lote;
  lotes_criados jsonb := '[]';
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  perform public.validar_parametros_dos_lotes(origem, destino, filtros, teto);
  perform public.marcar_candidatas_da_rota_como_travadas(origem, destino);

  calculo := public.calcular_lotes(origem, destino, filtros, teto);
  if jsonb_array_length(calculo -> 'lotes') = 0 then
    perform public.lancar_erro_de_negocio('LOTE_SEM_LINHAS', 'Nenhuma linha com CMV para formar lotes nesta rota e filtros.');
  end if;

  for lote_calculado in select * from jsonb_array_elements(calculo -> 'lotes') loop
    insert into public.lote (origem_cd, destino_cd, filtros, teto_valor, valor_total, quantidade_de_linhas, criado_por)
    values (
      public.calcular_codigo_do_cd_cadastrado(origem),
      public.calcular_codigo_do_cd_cadastrado(destino),
      coalesce(nullif(filtros, 'null'::jsonb), '{}'),
      teto,
      (lote_calculado ->> 'valor_total')::numeric,
      (lote_calculado ->> 'quantidade_de_linhas')::integer,
      auth.uid()
    )
    returning * into novo_lote;

    perform public.marcar_linhas_no_lote(
      novo_lote.id,
      array(select (linha ->> 'item_id')::uuid from jsonb_array_elements(lote_calculado -> 'linhas') linha)
    );

    lotes_criados := lotes_criados || jsonb_build_array(jsonb_build_object(
      'id', novo_lote.id,
      'numero', novo_lote.numero,
      'valor_total', novo_lote.valor_total,
      'quantidade_de_linhas', novo_lote.quantidade_de_linhas
    ));
  end loop;

  return jsonb_build_object(
    'lotes', lotes_criados,
    'sem_cmv', jsonb_array_length(calculo -> 'sem_cmv'),
    'avisos', calculo -> 'avisos'
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Cancelar lote
-- -----------------------------------------------------------------------------

-- Trava e devolve o lote (erro se não existir).
create function public.exigir_lote_existente(id_do_lote uuid)
returns public.lote
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.lote;
begin
  select * into registro from public.lote where lote.id = id_do_lote for update;
  if registro.id is null then
    perform public.lancar_erro_de_negocio('LOTE_NAO_ENCONTRADO', 'Lote não encontrado.');
  end if;
  return registro;
end;
$$;

create function public.validar_lote_pode_ser_cancelado(registro public.lote)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if registro.status <> 'aberto' then
    perform public.lancar_erro_de_negocio('LOTE_NAO_PODE_SER_CANCELADO', 'Só um lote aberto pode ser cancelado.');
  end if;
  if exists (
    select 1 from public.solicitacao_item
    where solicitacao_item.lote_id = registro.id and solicitacao_item.execucao_id is not null
  ) then
    perform public.lancar_erro_de_negocio(
      'LOTE_COM_RESULTADO',
      'Há linhas com resultado neste lote. Desfaça a importação antes de cancelar.'
    );
  end if;
end;
$$;

create function public.marcar_lote_como_cancelado(id_do_lote uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao_item
  set status = 'pendente', lote_id = null
  where solicitacao_item.lote_id = id_do_lote and solicitacao_item.status = 'em_processamento';

  update public.lote
  set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
  where lote.id = id_do_lote;
$$;

create function public.cancelar_lote(id_do_lote uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.lote;
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  registro := public.exigir_lote_existente(id_do_lote);
  perform public.validar_lote_pode_ser_cancelado(registro);
  perform public.marcar_lote_como_cancelado(id_do_lote);
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Registrar execução (Excel do lote ou tela)
-- -----------------------------------------------------------------------------

-- Excel: lote aberto. Tela: sem lote.
create function public.validar_lote_da_execucao(origem public.origem_execucao, id_do_lote uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  status_do_lote public.status_lote;
begin
  if origem is null then
    perform public.lancar_erro_de_negocio('EXE_ORIGEM_INVALIDA', 'Origem da execução inválida.');
  end if;
  if origem = 'tela' then
    if id_do_lote is not null then
      perform public.lancar_erro_de_negocio('EXE_TELA_SEM_LOTE', 'Resultado de lote é registrado pelo Excel do lote.');
    end if;
    return;
  end if;

  if id_do_lote is null then
    perform public.lancar_erro_de_negocio('EXE_LOTE_OBRIGATORIO', 'Informe o lote do arquivo.');
  end if;
  select lote.status into status_do_lote from public.lote where lote.id = id_do_lote;
  if status_do_lote is null then
    perform public.lancar_erro_de_negocio('LOTE_NAO_ENCONTRADO', 'Lote não encontrado.');
  end if;
  if status_do_lote <> 'aberto' then
    perform public.lancar_erro_de_negocio(
      'EXE_LOTE_NAO_ACEITA_IMPORTACAO',
      'Este lote não aceita importação: só lote aberto recebe resultados.'
    );
  end if;
end;
$$;

create function public.validar_arquivo_da_execucao(
  origem public.origem_execucao,
  arquivo_nome text,
  arquivo_caminho text
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if origem = 'excel' and (
    nullif(trim(arquivo_nome), '') is null
    or nullif(trim(arquivo_caminho), '') is null
    or arquivo_caminho not like 'execucoes/%'
  ) then
    perform public.lancar_erro_de_negocio('EXE_ARQUIVO_INVALIDO', 'O arquivo da importação não foi informado.');
  end if;
end;
$$;

-- Erro de um resultado (ou null). item = { item_id, quantidade_executada, motivo, executado_em }.
create function public.calcular_erro_do_resultado(
  origem public.origem_execucao,
  id_do_lote uuid,
  item jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  texto_do_id text := trim(item ->> 'item_id');
  texto_da_quantidade text := trim(item ->> 'quantidade_executada');
  texto_da_data text := trim(item ->> 'executado_em');
  linha_do_resultado public.solicitacao_item;
  solicitacao_da_linha public.solicitacao;
  numero_do_lote text;
  quantidade integer;
  data_executada date;
begin
  if texto_do_id is null
     or texto_do_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return public.montar_erro('EXE_LINHA_NAO_ENCONTRADA', 'Linha não encontrada (id_linha inválido).');
  end if;

  select * into linha_do_resultado from public.solicitacao_item where solicitacao_item.id = texto_do_id::uuid;
  if linha_do_resultado.id is null then
    return public.montar_erro('EXE_LINHA_NAO_ENCONTRADA', 'Linha não encontrada.');
  end if;

  select * into solicitacao_da_linha from public.solicitacao where solicitacao.id = linha_do_resultado.solicitacao_id;
  if solicitacao_da_linha.status not in ('enviada', 'em_execucao') then
    return public.montar_erro('EXE_SOLICITACAO_ENCERRADA', 'A solicitação desta linha não está em aberto.');
  end if;

  if origem = 'excel' then
    if linha_do_resultado.lote_id is distinct from id_do_lote then
      return public.montar_erro('EXE_LINHA_FORA_DO_LOTE', 'A linha não pertence a este lote.');
    end if;
    if linha_do_resultado.status <> 'em_processamento' then
      return public.montar_erro('EXE_LINHA_JA_TEM_RESULTADO', 'A linha já tem resultado registrado.');
    end if;
  else
    if linha_do_resultado.lote_id is not null then
      select lote.numero into numero_do_lote from public.lote where lote.id = linha_do_resultado.lote_id;
      return public.montar_erro(
        'EXE_LINHA_EM_LOTE',
        format('A linha está no lote %s: registre o resultado pelo Excel do lote.', numero_do_lote)
      );
    end if;
    if linha_do_resultado.status <> 'pendente' then
      return public.montar_erro('EXE_LINHA_JA_TEM_RESULTADO', 'A linha já tem resultado registrado.');
    end if;
  end if;

  if texto_da_quantidade is null or texto_da_quantidade !~ '^\d{1,9}$' then
    return public.montar_erro('EXE_QUANTIDADE_INVALIDA', 'Informe a quantidade executada (número inteiro, 0 ou mais).');
  end if;
  quantidade := texto_da_quantidade::integer;
  if quantidade > linha_do_resultado.quantidade_solicitada then
    return public.montar_erro(
      'EXE_QUANTIDADE_INVALIDA',
      format('A quantidade executada (%s) passa da solicitada (%s).', quantidade, linha_do_resultado.quantidade_solicitada)
    );
  end if;
  if quantidade < linha_do_resultado.quantidade_solicitada and nullif(trim(item ->> 'motivo'), '') is null then
    return public.montar_erro('EXE_MOTIVO_OBRIGATORIO', 'Informe o motivo da transferência parcial ou não realizada.');
  end if;

  if texto_da_data is null or texto_da_data !~ '^\d{4}-\d{2}-\d{2}$' then
    return public.montar_erro('EXE_DATA_INVALIDA', 'Informe a data da execução.');
  end if;
  begin
    data_executada := texto_da_data::date;
  exception when others then
    return public.montar_erro('EXE_DATA_INVALIDA', 'Data da execução inválida.');
  end;
  if data_executada > public.calcular_data_de_hoje() then
    return public.montar_erro('EXE_DATA_INVALIDA', 'A data da execução não pode ser no futuro.');
  end if;
  if data_executada < (solicitacao_da_linha.enviada_em at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date then
    return public.montar_erro('EXE_DATA_INVALIDA', 'A data da execução é anterior ao envio da solicitação.');
  end if;

  return null;
end;
$$;

-- Erros de todos os resultados: [{ indice (1 = primeiro item), codigo, mensagem }].
create function public.calcular_erros_dos_resultados(
  origem public.origem_execucao,
  id_do_lote uuid,
  itens jsonb
)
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
  ids_vistos text[] := '{}';
begin
  if itens is null or jsonb_typeof(itens) <> 'array' or jsonb_array_length(itens) = 0 then
    return jsonb_build_array(
      public.montar_erro('EXE_ITENS_VAZIOS', 'Informe pelo menos uma linha com resultado.') || jsonb_build_object('indice', null)
    );
  end if;

  for item in select valor, indice from jsonb_array_elements(itens) with ordinality as linha(valor, indice) loop
    erro := public.calcular_erro_do_resultado(origem, id_do_lote, item.valor);
    if erro is null and lower(trim(item.valor ->> 'item_id')) = any (ids_vistos) then
      erro := public.montar_erro('EXE_LINHA_DUPLICADA', 'A mesma linha aparece mais de uma vez.');
    end if;
    ids_vistos := ids_vistos || lower(trim(item.valor ->> 'item_id'));
    if erro is not null then
      erros := erros || jsonb_build_array(erro || jsonb_build_object('indice', item.indice));
    end if;
  end loop;
  return erros;
end;
$$;

-- { "transferidas", "parciais", "nao_realizadas" } dos itens válidos.
create function public.calcular_resumo_dos_resultados(itens jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with resultados as (
    select public.calcular_status_do_resultado(linha.quantidade_solicitada, (item ->> 'quantidade_executada')::integer) as status
    from jsonb_array_elements(coalesce(itens, '[]')) item
    join public.solicitacao_item linha
      on linha.id::text = lower(trim(item ->> 'item_id'))
    where trim(item ->> 'quantidade_executada') ~ '^\d{1,9}$'
  )
  select jsonb_build_object(
    'transferidas', count(*) filter (where status = 'transferido'),
    'parciais', count(*) filter (where status = 'transferido_parcial'),
    'nao_realizadas', count(*) filter (where status = 'nao_realizado')
  )
  from resultados;
$$;

-- Prévia: valida sem gravar. { ok, erros, resumo }.
create function public.simular_execucao(origem public.origem_execucao, id_do_lote uuid, itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  erros jsonb;
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  perform public.validar_lote_da_execucao(origem, id_do_lote);
  erros := public.calcular_erros_dos_resultados(origem, id_do_lote, itens);
  return jsonb_build_object(
    'ok', jsonb_array_length(erros) = 0,
    'erros', erros,
    'resumo', public.calcular_resumo_dos_resultados(itens)
  );
end;
$$;

create function public.marcar_resultados_das_linhas(id_da_execucao uuid, itens jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao_item linha
  set status = public.calcular_status_do_resultado(linha.quantidade_solicitada, resultado.quantidade_executada),
      quantidade_executada = resultado.quantidade_executada,
      motivo = nullif(trim(resultado.motivo), ''),
      executado_em = resultado.executado_em,
      executado_por = auth.uid(),
      execucao_id = id_da_execucao
  from (
    select
      lower(trim(item ->> 'item_id'))::uuid as item_id,
      (item ->> 'quantidade_executada')::integer as quantidade_executada,
      item ->> 'motivo' as motivo,
      (item ->> 'executado_em')::date as executado_em
    from jsonb_array_elements(itens) item
  ) resultado
  where linha.id = resultado.item_id;
$$;

-- Lote aberto sem nenhuma linha em processamento vira importado.
create function public.marcar_lote_como_importado_se_completo(id_do_lote uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.lote
  set status = 'importado'
  where lote.id = id_do_lote
    and lote.status = 'aberto'
    and not exists (
      select 1 from public.solicitacao_item
      where solicitacao_item.lote_id = id_do_lote and solicitacao_item.status = 'em_processamento'
    );
$$;

-- Tudo ou nada. Não envia e-mail (só no fechamento).
-- id_da_execucao: o front gera o id para usar no caminho do arquivo
-- (execucoes/AAAA/MM/{id}.xlsx); null = o banco gera.
-- Retorno: { "execucao_id", "numero", "resumo" }.
create function public.registrar_execucao(
  origem public.origem_execucao,
  id_do_lote uuid,
  arquivo_nome text,
  arquivo_caminho text,
  itens jsonb,
  id_da_execucao uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  erros jsonb;
  nova_execucao public.execucao;
  resumo jsonb;
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  if id_do_lote is not null then
    perform public.exigir_lote_existente(id_do_lote);
  end if;
  perform public.validar_lote_da_execucao(origem, id_do_lote);
  perform public.validar_arquivo_da_execucao(origem, arquivo_nome, arquivo_caminho);

  -- Trava as linhas antes de validar (duas importações ao mesmo tempo).
  perform 1
  from public.solicitacao_item
  where solicitacao_item.id::text in (
    select lower(trim(item ->> 'item_id')) from jsonb_array_elements(
      case when jsonb_typeof(itens) = 'array' then itens else '[]' end
    ) item
  )
  for update;

  erros := public.calcular_erros_dos_resultados(origem, id_do_lote, itens);
  if jsonb_array_length(erros) > 0 then
    perform public.lancar_erro_de_negocio(
      'EXE_ITENS_INVALIDOS',
      format('%s linha(s) com erro. Revise a prévia antes de confirmar.', jsonb_array_length(erros))
    );
  end if;

  resumo := public.calcular_resumo_dos_resultados(itens);
  insert into public.execucao (
    id, lote_id, origem, arquivo_nome, arquivo_caminho, quantidade_de_linhas, resumo, criado_por
  )
  values (
    coalesce(id_da_execucao, gen_random_uuid()),
    id_do_lote,
    origem,
    nullif(trim(arquivo_nome), ''),
    nullif(trim(arquivo_caminho), ''),
    jsonb_array_length(itens),
    resumo,
    auth.uid()
  )
  returning * into nova_execucao;

  perform public.marcar_resultados_das_linhas(nova_execucao.id, itens);
  if id_do_lote is not null then
    perform public.marcar_lote_como_importado_se_completo(id_do_lote);
  end if;

  return jsonb_build_object(
    'execucao_id', nova_execucao.id,
    'numero', nova_execucao.numero,
    'resumo', resumo
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Desfazer execução
-- -----------------------------------------------------------------------------

create function public.exigir_execucao_existente(id_da_execucao uuid)
returns public.execucao
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.execucao;
begin
  select * into registro from public.execucao where execucao.id = id_da_execucao for update;
  if registro.id is null then
    perform public.lancar_erro_de_negocio('EXE_NAO_ENCONTRADA', 'Execução não encontrada.');
  end if;
  return registro;
end;
$$;

create function public.validar_execucao_pode_ser_desfeita(registro public.execucao, motivo text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.validar_texto_obrigatorio(motivo, 'EXE_MOTIVO_DO_ESTORNO_OBRIGATORIO', 'Informe o motivo para desfazer.');
  if registro.status <> 'em_conferencia' then
    perform public.lancar_erro_de_negocio(
      'EXE_NAO_PODE_SER_DESFEITA',
      'Só uma execução em conferência pode ser desfeita.'
    );
  end if;
  if registro.lote_id is not null and registro.id <> (
    select execucao.id from public.execucao
    where execucao.lote_id = registro.lote_id and execucao.status <> 'estornada'
    order by execucao.created_at desc, execucao.numero desc
    limit 1
  ) then
    perform public.lancar_erro_de_negocio(
      'EXE_NAO_E_A_ULTIMA',
      'Só a última importação do lote pode ser desfeita.'
    );
  end if;
end;
$$;

-- As linhas voltam (com lote → em processamento; sem lote → pendente) e a
-- execução fica estornada; o lote volta a aberto.
create function public.marcar_execucao_como_estornada(registro public.execucao, motivo text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao_item
  set status = case when solicitacao_item.lote_id is null then 'pendente' else 'em_processamento' end::public.status_item,
      quantidade_executada = null,
      motivo = null,
      executado_em = null,
      executado_por = null,
      execucao_id = null
  where solicitacao_item.execucao_id = registro.id;

  update public.execucao
  set status = 'estornada', estornada_em = now(), estornada_por = auth.uid(),
      motivo_estorno = trim(marcar_execucao_como_estornada.motivo)
  where execucao.id = registro.id;

  update public.lote
  set status = 'aberto'
  where lote.id = registro.lote_id and lote.status = 'importado';
$$;

create function public.desfazer_execucao(id_da_execucao uuid, motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.execucao;
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  registro := public.exigir_execucao_existente(id_da_execucao);
  if registro.lote_id is not null then
    perform public.exigir_lote_existente(registro.lote_id);
  end if;
  perform public.validar_execucao_pode_ser_desfeita(registro, motivo);
  perform public.marcar_execucao_como_estornada(registro, motivo);
end;
$$;


-- -----------------------------------------------------------------------------
-- 6. Fechamento e e-mails de retorno
-- -----------------------------------------------------------------------------

-- fechada_por null = fechamento automático. Devolve as execuções fechadas.
-- Fechar dispara o recálculo do status das solicitações (trigger da 0002).
create function public.marcar_execucoes_como_fechadas(ids_das_execucoes uuid[], fechada_por uuid)
returns uuid[]
language sql
security definer
set search_path = ''
as $$
  with fechadas as (
    update public.execucao
    set status = 'fechada', fechada_em = now(), fechada_por = marcar_execucoes_como_fechadas.fechada_por
    where execucao.id = any (ids_das_execucoes) and execucao.status = 'em_conferencia'
    returning execucao.id
  )
  select coalesce(array_agg(fechadas.id), '{}') from fechadas;
$$;

-- Lote importado sem execução em conferência vira fechado.
create function public.marcar_lotes_completos_como_fechados(ids_dos_lotes uuid[])
returns integer
language sql
security definer
set search_path = ''
as $$
  with fechados as (
    update public.lote
    set status = 'fechado', fechado_em = now()
    where lote.id = any (ids_dos_lotes)
      and lote.status = 'importado'
      and not exists (
        select 1 from public.execucao
        where execucao.lote_id = lote.id and execucao.status = 'em_conferencia'
      )
    returning lote.id
  )
  select count(*)::integer from fechados;
$$;

-- E-mail de uma solicitação para o solicitante + a lista do evento
-- (nada, se o evento estiver desligado), com as linhas e os resultados.
create function public.enfileirar_email_da_solicitacao(evento text, id_da_solicitacao uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinatarios_configurados text[] := public.calcular_destinatarios_configurados(evento);
  dados jsonb := public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao);
begin
  if destinatarios_configurados is null then
    return null;
  end if;
  return public.enfileirar_email(evento, destinatarios_configurados || (dados ->> 'solicitante_email'), dados);
end;
$$;

-- Por solicitação afetada: "concluída" se terminou; senão, "linha não
-- realizada" se alguma linha destas execuções não foi realizada.
create function public.enfileirar_emails_de_retorno(ids_das_execucoes uuid[])
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  afetada record;
  id_do_email uuid;
  ids_dos_emails uuid[] := '{}';
begin
  for afetada in
    select
      solicitacao.id,
      solicitacao.status,
      bool_or(item.status = 'nao_realizado') as possui_linha_nao_realizada
    from public.solicitacao_item item
    join public.solicitacao on solicitacao.id = item.solicitacao_id
    where item.execucao_id = any (ids_das_execucoes)
    group by solicitacao.id, solicitacao.status
  loop
    id_do_email := null;
    if afetada.status in ('concluida', 'concluida_com_pendencias') then
      id_do_email := public.enfileirar_email_da_solicitacao('solicitacao_concluida', afetada.id);
    elsif afetada.possui_linha_nao_realizada then
      id_do_email := public.enfileirar_email_da_solicitacao('linha_nao_realizada', afetada.id);
    end if;
    if id_do_email is not null then
      ids_dos_emails := ids_dos_emails || id_do_email;
    end if;
  end loop;
  return ids_dos_emails;
end;
$$;

create function public.validar_lote_pode_ser_fechado(registro public.lote)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if registro.status = 'aberto' then
    perform public.lancar_erro_de_negocio(
      'LOTE_NAO_PODE_SER_FECHADO',
      'O lote só fecha quando todas as linhas têm resultado.'
    );
  end if;
  if registro.status <> 'importado' then
    perform public.lancar_erro_de_negocio('LOTE_NAO_PODE_SER_FECHADO', 'Este lote já está fechado ou cancelado.');
  end if;
end;
$$;

-- Retorno: { "fila_email_ids": [uuid] } para o envio na hora.
create function public.fechar_lote(id_do_lote uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.lote;
  execucoes_fechadas uuid[];
begin
  perform public.exigir_perfil(array['operacao', 'admin']::public.perfil_usuario[]);
  registro := public.exigir_lote_existente(id_do_lote);
  perform public.validar_lote_pode_ser_fechado(registro);

  execucoes_fechadas := public.marcar_execucoes_como_fechadas(
    array(select execucao.id from public.execucao
          where execucao.lote_id = id_do_lote and execucao.status = 'em_conferencia'),
    auth.uid()
  );
  perform public.marcar_lotes_completos_como_fechados(array[id_do_lote]);

  return jsonb_build_object(
    'fila_email_ids', to_jsonb(public.enfileirar_emails_de_retorno(execucoes_fechadas))
  );
end;
$$;

-- Rodada agendada (service role), logo depois da meia-noite de Brasília:
-- fecha as execuções em conferência de dias anteriores e os lotes completos.
-- Retorno: { "execucoes", "lotes", "emails" } (quantidades).
create function public.fechar_execucoes_pendentes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  execucoes_fechadas uuid[];
  lotes_fechados integer;
  emails uuid[];
begin
  execucoes_fechadas := public.marcar_execucoes_como_fechadas(
    array(
      select execucao.id from public.execucao
      where execucao.status = 'em_conferencia'
        and (execucao.created_at at time zone public.obter_constante_texto('fuso_horario_do_sistema'))::date
            < public.calcular_data_de_hoje()
    ),
    null
  );
  lotes_fechados := public.marcar_lotes_completos_como_fechados(
    array(select distinct execucao.lote_id from public.execucao
          where execucao.id = any (execucoes_fechadas) and execucao.lote_id is not null)
  );
  emails := public.enfileirar_emails_de_retorno(execucoes_fechadas);

  return jsonb_build_object(
    'execucoes', cardinality(execucoes_fechadas),
    'lotes', lotes_fechados,
    'emails', cardinality(emails)
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 7. Grants
-- -----------------------------------------------------------------------------

-- Internas.
revoke all on function public.calcular_valor_da_linha(integer, numeric) from public, anon, authenticated;
revoke all on function public.calcular_linha_possui_cmv(numeric) from public, anon, authenticated;
revoke all on function public.calcular_status_do_resultado(integer, integer) from public, anon, authenticated;
revoke all on function public.calcular_valor_passa_no_filtro(text, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_data_de_hoje() from public, anon, authenticated;
revoke all on function public.calcular_codigo_do_cd_cadastrado(text) from public, anon, authenticated;
revoke all on function public.validar_parametros_dos_lotes(text, text, jsonb, numeric) from public, anon, authenticated;
revoke all on function public.calcular_linhas_candidatas_aos_lotes(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_lotes(text, text, jsonb, numeric) from public, anon, authenticated;
revoke all on function public.marcar_candidatas_da_rota_como_travadas(text, text) from public, anon, authenticated;
revoke all on function public.marcar_linhas_no_lote(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.exigir_lote_existente(uuid) from public, anon, authenticated;
revoke all on function public.validar_lote_pode_ser_cancelado(public.lote) from public, anon, authenticated;
revoke all on function public.marcar_lote_como_cancelado(uuid) from public, anon, authenticated;
revoke all on function public.validar_lote_da_execucao(public.origem_execucao, uuid) from public, anon, authenticated;
revoke all on function public.validar_arquivo_da_execucao(public.origem_execucao, text, text) from public, anon, authenticated;
revoke all on function public.calcular_erro_do_resultado(public.origem_execucao, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_erros_dos_resultados(public.origem_execucao, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_resumo_dos_resultados(jsonb) from public, anon, authenticated;
revoke all on function public.marcar_resultados_das_linhas(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.marcar_lote_como_importado_se_completo(uuid) from public, anon, authenticated;
revoke all on function public.exigir_execucao_existente(uuid) from public, anon, authenticated;
revoke all on function public.validar_execucao_pode_ser_desfeita(public.execucao, text) from public, anon, authenticated;
revoke all on function public.marcar_execucao_como_estornada(public.execucao, text) from public, anon, authenticated;
revoke all on function public.marcar_execucoes_como_fechadas(uuid[], uuid) from public, anon, authenticated;
revoke all on function public.marcar_lotes_completos_como_fechados(uuid[]) from public, anon, authenticated;
revoke all on function public.enfileirar_email_da_solicitacao(text, uuid) from public, anon, authenticated;
revoke all on function public.enfileirar_emails_de_retorno(uuid[]) from public, anon, authenticated;
revoke all on function public.validar_lote_pode_ser_fechado(public.lote) from public, anon, authenticated;

-- Públicas (operação e admin; o perfil é validado dentro).
revoke all on function public.simular_lotes(text, text, jsonb, numeric) from public, anon;
revoke all on function public.criar_lotes(text, text, jsonb, numeric) from public, anon;
revoke all on function public.cancelar_lote(uuid) from public, anon;
revoke all on function public.simular_execucao(public.origem_execucao, uuid, jsonb) from public, anon;
revoke all on function public.registrar_execucao(public.origem_execucao, uuid, text, text, jsonb, uuid) from public, anon;
revoke all on function public.desfazer_execucao(uuid, text) from public, anon;
revoke all on function public.fechar_lote(uuid) from public, anon;
grant execute on function public.simular_lotes(text, text, jsonb, numeric) to authenticated;
grant execute on function public.criar_lotes(text, text, jsonb, numeric) to authenticated;
grant execute on function public.cancelar_lote(uuid) to authenticated;
grant execute on function public.simular_execucao(public.origem_execucao, uuid, jsonb) to authenticated;
grant execute on function public.registrar_execucao(public.origem_execucao, uuid, text, text, jsonb, uuid) to authenticated;
grant execute on function public.desfazer_execucao(uuid, text) to authenticated;
grant execute on function public.fechar_lote(uuid) to authenticated;

-- Só a rodada agendada (service role).
revoke all on function public.fechar_execucoes_pendentes() from public, anon, authenticated;
grant execute on function public.fechar_execucoes_pendentes() to service_role;
