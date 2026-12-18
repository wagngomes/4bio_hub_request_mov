-- =============================================================================
-- 0010_execucao_da_tela_fecha_na_hora.sql
--
-- O resultado registrado pela tela (fila e Lake) passa a ser definitivo na
-- hora: a execução nasce fechada, a solicitação atualiza o status (ex.:
-- "concluída com pendências") e o e-mail de retorno é enfileirado na mesma
-- transação.
--
-- A conferência (desfazer até o fechamento) continua só para o Excel do lote,
-- onde o risco de importar o arquivo errado é real.
--
-- 1. calcular_execucao_fecha_ao_registrar(origem): a regra num lugar só.
-- 2. registrar_execucao: mesma assinatura; fecha a da tela e devolve
--    fila_email_ids (vazio para o Excel).
-- 3. Acerto único: fecha as execuções da tela que ficaram em conferência antes
--    desta migration e enfileira os e-mails de retorno delas.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Regra
-- -----------------------------------------------------------------------------

create function public.calcular_execucao_fecha_ao_registrar(origem public.origem_execucao)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select origem = 'tela';
$$;


-- -----------------------------------------------------------------------------
-- 2. registrar_execucao
-- -----------------------------------------------------------------------------

-- Tudo ou nada. Pela tela, fecha na hora e enfileira o retorno; pelo Excel,
-- fica em conferência até o fechamento do lote (ou o automático).
-- id_da_execucao: o front gera o id para usar no caminho do arquivo
-- (execucoes/AAAA/MM/{id}.xlsx); null = o banco gera.
-- Retorno: { "execucao_id", "numero", "resumo", "fila_email_ids" }.
create or replace function public.registrar_execucao(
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
  fila_email_ids uuid[] := '{}';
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

  -- Pela tela, o resultado já nasce definitivo: fecha e enfileira o retorno.
  if public.calcular_execucao_fecha_ao_registrar(origem) then
    fila_email_ids := public.enfileirar_emails_de_retorno(
      public.marcar_execucoes_como_fechadas(array[nova_execucao.id], auth.uid())
    );
  end if;

  return jsonb_build_object(
    'execucao_id', nova_execucao.id,
    'numero', nova_execucao.numero,
    'resumo', resumo,
    'fila_email_ids', to_jsonb(fila_email_ids)
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Acerto das execuções da tela já registradas
-- -----------------------------------------------------------------------------

do $$
begin
  perform public.enfileirar_emails_de_retorno(
    public.marcar_execucoes_como_fechadas(
      array(
        select execucao.id from public.execucao
        where public.calcular_execucao_fecha_ao_registrar(execucao.origem)
          and execucao.status = 'em_conferencia'
      ),
      null
    )
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Grants
-- -----------------------------------------------------------------------------

revoke all on function public.calcular_execucao_fecha_ao_registrar(public.origem_execucao) from public, anon, authenticated;

-- create or replace mantém os grants; repetidos aqui por clareza.
revoke all on function public.registrar_execucao(public.origem_execucao, uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function public.registrar_execucao(public.origem_execucao, uuid, text, text, jsonb, uuid) to authenticated;
