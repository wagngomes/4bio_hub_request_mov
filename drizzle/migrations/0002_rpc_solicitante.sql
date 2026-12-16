-- =============================================================================
-- 0003_rpc_solicitante.sql: RPCs do solicitante e do admin
--
-- Objetivo: toda escrita do front passa por estas funções (security definer).
-- Cada RPC pública é um orquestrador fino:
--   exigir_*   → autorização
--   validar_*  → regras de negócio (lança erro "CODIGO: mensagem")
--   calcular_* → regras puras / leituras, sem escrita
--   gravar_*, marcar_* → persistência
--   enfileirar_* → efeitos colaterais (e-mail)
--
-- RPCs públicas (grant execute para authenticated):
--   criar_solicitacao, atualizar_solicitacao, salvar_itens, remover_item,
--   enviar_solicitacao, inativar_solicitacao,
--   simular_importacao_produtos, upsert_produtos, salvar_produto,
--   definir_perfil, definir_ativo, salvar_cd,
--   salvar_config_notificacao, salvar_config_app
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 0. Índices de apoio aos filtros da operação
-- -----------------------------------------------------------------------------

create index solicitacao_item_por_destino on public.solicitacao_item (destino_cd);
create index lote_por_destino on public.lote (destino_cd);
create index solicitacao_item_por_solicitacao_e_status on public.solicitacao_item (solicitacao_id, status);


-- -----------------------------------------------------------------------------
-- 1. Utilitários
-- -----------------------------------------------------------------------------

create function public.montar_erro(codigo text, mensagem text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('codigo', codigo, 'mensagem', mensagem);
$$;

create function public.validar_texto_obrigatorio(valor text, codigo text, mensagem text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if nullif(trim(valor), '') is null then
    perform public.lancar_erro_de_negocio(codigo, mensagem);
  end if;
end;
$$;

create function public.calcular_email_e_valido(email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
$$;

-- Lista de e-mails normalizada: minúsculas, sem espaços, sem vazios, sem repetidos.
create function public.calcular_lista_de_emails(emails text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct lower(trim(email)) order by lower(trim(email))), '{}')
  from unnest(coalesce(emails, '{}')) email
  where trim(email) <> '';
$$;

create function public.validar_lista_de_emails(emails text[])
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  email text;
begin
  foreach email in array coalesce(emails, '{}') loop
    if not public.calcular_email_e_valido(email) then
      perform public.lancar_erro_de_negocio('CONFIG_EMAIL_INVALIDO', format('E-mail inválido: %s.', email));
    end if;
  end loop;
end;
$$;

-- "VAR-SP" ou "1" → "1". Só CDs ativos; null se não encontrar.
create function public.calcular_codigo_do_cd(codigo_ou_sigla text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select cd.codigo
  from public.cd
  where cd.esta_ativo
    and (cd.codigo = upper(trim(codigo_ou_sigla)) or cd.sigla = upper(trim(codigo_ou_sigla)))
  limit 1;
$$;


-- -----------------------------------------------------------------------------
-- 2. Autorização
-- -----------------------------------------------------------------------------

create function public.exigir_perfil(perfis_permitidos public.perfil_usuario[])
returns public.perfil_usuario
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  perfil public.perfil_usuario := public.perfil_atual();
begin
  if perfil is null or not perfil = any (perfis_permitidos) then
    perform public.lancar_erro_de_negocio('AUTH_SEM_PERMISSAO', 'Você não tem permissão para esta ação.');
  end if;
  return perfil;
end;
$$;

-- Dono, planejamento ou admin. Trava a solicitação até o fim da transação.
create function public.exigir_acesso_a_solicitacao(id_da_solicitacao uuid)
returns public.solicitacao
language plpgsql
security definer
set search_path = ''
as $$
declare
  perfil public.perfil_usuario := public.exigir_perfil(array['planejamento', 'comercial', 'admin']::public.perfil_usuario[]);
  registro public.solicitacao;
begin
  select * into registro
  from public.solicitacao
  where solicitacao.id = id_da_solicitacao
  for update;

  if not found then
    perform public.lancar_erro_de_negocio('SOL_INEXISTENTE', 'Solicitação não encontrada.');
  end if;
  if perfil = 'comercial' and registro.criado_por <> auth.uid() then
    perform public.lancar_erro_de_negocio('AUTH_SEM_PERMISSAO', 'Você só pode alterar as próprias solicitações.');
  end if;
  return registro;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. E-mail (fila)
-- -----------------------------------------------------------------------------

-- E-mails configurados para o evento; null se o evento estiver desligado.
create function public.calcular_destinatarios_configurados(evento text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select case when configuracao.esta_ativo then configuracao.emails end
  from public.config_notificacao configuracao
  where configuracao.evento = calcular_destinatarios_configurados.evento;
$$;

-- Enfileira um e-mail; não faz nada (devolve null) se não houver destinatário.
create function public.enfileirar_email(evento text, destinatarios text[], payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  lista text[];
  id_do_email uuid;
begin
  lista := public.calcular_lista_de_emails(destinatarios);
  if cardinality(lista) = 0 then
    return null;
  end if;

  insert into public.fila_email (evento, destinatarios, payload)
  values (enfileirar_email.evento, lista, coalesce(payload, '{}'))
  returning id into id_do_email;
  return id_do_email;
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Solicitação: criar e atualizar o cabeçalho
-- -----------------------------------------------------------------------------

create function public.validar_solicitacao_aceita_alteracao(registro public.solicitacao)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if not public.calcular_solicitacao_aceita_alteracao_de_linhas(registro.status) then
    perform public.lancar_erro_de_negocio(
      'SOL_NAO_ACEITA_ALTERACAO',
      'Esta solicitação não aceita mais alterações.'
    );
  end if;
end;
$$;

create function public.criar_solicitacao(titulo text, observacao text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  id_da_solicitacao uuid;
begin
  perform public.exigir_perfil(array['planejamento', 'comercial', 'admin']::public.perfil_usuario[]);
  perform public.validar_texto_obrigatorio(titulo, 'SOL_TITULO_OBRIGATORIO', 'Informe o título da solicitação.');

  insert into public.solicitacao (titulo, observacao, criado_por)
  values (trim(titulo), nullif(trim(observacao), ''), auth.uid())
  returning id into id_da_solicitacao;
  return id_da_solicitacao;
end;
$$;

create function public.atualizar_solicitacao(id_da_solicitacao uuid, titulo text, observacao text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
begin
  perform public.validar_solicitacao_aceita_alteracao(registro);
  perform public.validar_texto_obrigatorio(titulo, 'SOL_TITULO_OBRIGATORIO', 'Informe o título da solicitação.');

  update public.solicitacao
  set titulo = trim(atualizar_solicitacao.titulo),
      observacao = nullif(trim(atualizar_solicitacao.observacao), '')
  where id = id_da_solicitacao;
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Linhas: salvar e remover
--    itens = [{ "id"?: uuid, "produto_codigo": int, "origem": "1" | "VAR-SP",
--               "destino": ..., "quantidade_solicitada": int,
--               "confirmar_produto_inativo"?: bool }]
-- -----------------------------------------------------------------------------

-- Primeiro erro da linha (ou null). Não olha as outras linhas do mesmo envio.
create function public.calcular_erro_do_item(id_da_solicitacao uuid, item jsonb)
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

-- Erros de todas as linhas: [{ indice (1..n | null), codigo, mensagem }].
create function public.calcular_erros_dos_itens(id_da_solicitacao uuid, itens jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  limite integer := public.obter_constante_inteira('limite_de_linhas_por_solicitacao');
  erros jsonb := '[]';
  item record;
  erro jsonb;
  chave text;
  chaves_vistas text[] := '{}';
  quantidade_de_linhas_novas integer := 0;
  quantidade_de_linhas_existentes integer;
begin
  if itens is null or jsonb_typeof(itens) <> 'array' or jsonb_array_length(itens) = 0 then
    return jsonb_build_array(
      public.montar_erro('SOL_ITENS_VAZIOS', 'Informe pelo menos uma linha.') || jsonb_build_object('indice', null)
    );
  end if;

  for item in select valor, indice from jsonb_array_elements(itens) with ordinality as linha(valor, indice) loop
    erro := public.calcular_erro_do_item(id_da_solicitacao, item.valor);

    chave := concat_ws('|',
      trim(item.valor ->> 'produto_codigo'),
      public.calcular_codigo_do_cd(item.valor ->> 'origem'),
      public.calcular_codigo_do_cd(item.valor ->> 'destino'));
    if erro is null and chave = any (chaves_vistas) then
      erro := public.montar_erro('SOL_LINHA_DUPLICADA', 'Produto, origem e destino repetidos neste envio.');
    end if;
    chaves_vistas := chaves_vistas || chave;

    if nullif(trim(item.valor ->> 'id'), '') is null then
      quantidade_de_linhas_novas := quantidade_de_linhas_novas + 1;
    end if;

    if erro is not null then
      erros := erros || jsonb_build_array(erro || jsonb_build_object('indice', item.indice));
    end if;
  end loop;

  select count(*) into quantidade_de_linhas_existentes
  from public.solicitacao_item
  where solicitacao_item.solicitacao_id = id_da_solicitacao;

  if quantidade_de_linhas_existentes + quantidade_de_linhas_novas > limite then
    erros := erros || jsonb_build_array(
      public.montar_erro(
        'SOL_LIMITE_LINHAS',
        format('A solicitação pode ter no máximo %s linhas (já tem %s).', limite, quantidade_de_linhas_existentes)
      ) || jsonb_build_object('indice', null)
    );
  end if;

  return erros;
end;
$$;

create function public.calcular_proxima_linha_livre(id_da_solicitacao uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select min(numero)::smallint
  from generate_series(1, public.obter_constante_inteira('limite_de_linhas_por_solicitacao')) numero
  where not exists (
    select 1 from public.solicitacao_item
    where solicitacao_item.solicitacao_id = id_da_solicitacao and solicitacao_item.linha = numero
  );
$$;

-- Grava as linhas já validadas. O CMV é o do momento da inclusão (snapshot);
-- só muda se o produto da linha mudar.
create function public.gravar_itens_da_solicitacao(id_da_solicitacao uuid, itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  id_do_item uuid;
  codigo_do_produto integer;
  ids_gravados jsonb := '[]';
begin
  for item in select valor from jsonb_array_elements(itens) as linha(valor) loop
    id_do_item := nullif(trim(item ->> 'id'), '')::uuid;
    codigo_do_produto := trim(item ->> 'produto_codigo')::integer;

    if id_do_item is null then
      insert into public.solicitacao_item (
        solicitacao_id, linha, produto_codigo, origem_cd, destino_cd, quantidade_solicitada, cmv_unitario
      )
      values (
        id_da_solicitacao,
        public.calcular_proxima_linha_livre(id_da_solicitacao),
        codigo_do_produto,
        public.calcular_codigo_do_cd(item ->> 'origem'),
        public.calcular_codigo_do_cd(item ->> 'destino'),
        trim(item ->> 'quantidade_solicitada')::integer,
        (select produto.cmv from public.produto where produto.codigo = codigo_do_produto)
      )
      returning id into id_do_item;
    else
      update public.solicitacao_item
      set produto_codigo = codigo_do_produto,
          origem_cd = public.calcular_codigo_do_cd(item ->> 'origem'),
          destino_cd = public.calcular_codigo_do_cd(item ->> 'destino'),
          quantidade_solicitada = trim(item ->> 'quantidade_solicitada')::integer,
          cmv_unitario = case
            when solicitacao_item.produto_codigo = codigo_do_produto then solicitacao_item.cmv_unitario
            else (select produto.cmv from public.produto where produto.codigo = codigo_do_produto)
          end
      where solicitacao_item.id = id_do_item;
    end if;

    ids_gravados := ids_gravados || to_jsonb(id_do_item);
  end loop;
  return ids_gravados;
end;
$$;

-- Tudo ou nada: com qualquer erro, nada é gravado e os erros voltam por linha.
-- Retorno: { "ok": bool, "ids": [uuid...], "erros": [{indice, codigo, mensagem}] }
create function public.salvar_itens(id_da_solicitacao uuid, itens jsonb)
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
  if jsonb_array_length(erros) > 0 then
    return jsonb_build_object('ok', false, 'ids', '[]'::jsonb, 'erros', erros);
  end if;

  return jsonb_build_object(
    'ok', true,
    'ids', public.gravar_itens_da_solicitacao(id_da_solicitacao, itens),
    'erros', '[]'::jsonb
  );
end;
$$;

create function public.remover_item(id_do_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  id_da_solicitacao uuid;
  registro public.solicitacao;
begin
  select solicitacao_item.solicitacao_id into id_da_solicitacao
  from public.solicitacao_item
  where solicitacao_item.id = id_do_item;
  if not found then
    perform public.lancar_erro_de_negocio('SOL_LINHA_INEXISTENTE', 'Linha não encontrada.');
  end if;

  registro := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
  perform public.validar_solicitacao_aceita_alteracao(registro);

  -- O trigger da linha recusa remover linha que já está com a operação.
  delete from public.solicitacao_item where solicitacao_item.id = id_do_item;
end;
$$;


-- -----------------------------------------------------------------------------
-- 6. Enviar e inativar
-- -----------------------------------------------------------------------------

create function public.validar_solicitacao_pode_ser_enviada(registro public.solicitacao)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if registro.status <> 'rascunho' then
    perform public.lancar_erro_de_negocio('SOL_JA_ENVIADA', 'Esta solicitação já foi enviada.');
  end if;
  if not exists (select 1 from public.solicitacao_item where solicitacao_item.solicitacao_id = registro.id) then
    perform public.lancar_erro_de_negocio('SOL_SEM_LINHAS', 'Inclua pelo menos uma linha antes de enviar.');
  end if;
end;
$$;

create function public.marcar_solicitacao_como_enviada(id_da_solicitacao uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  numero_gerado text := public.gerar_proximo_numero('SOL');
begin
  update public.solicitacao
  set enviada_em = now(), numero = numero_gerado
  where id = id_da_solicitacao;
  return numero_gerado;
end;
$$;

create function public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao uuid)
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
    'motivo_inativacao', solicitacao.motivo_inativacao
  )
  from public.solicitacao
  join public.usuario on usuario.id = solicitacao.criado_por
  where solicitacao.id = id_da_solicitacao;
$$;

-- E-mail para o solicitante e para a lista configurada (se o evento estiver ligado).
create function public.enfileirar_email_de_solicitacao_enviada(id_da_solicitacao uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinatarios_configurados text[] := public.calcular_destinatarios_configurados('solicitacao_enviada');
  dados jsonb := public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao);
begin
  if destinatarios_configurados is null then
    return null;
  end if;
  return public.enfileirar_email(
    'solicitacao_enviada',
    destinatarios_configurados || (dados ->> 'solicitante_email'),
    dados
  );
end;
$$;

-- Retorno: { "numero": "SOL-AAAA-NNNN", "fila_email_id": uuid | null }
create function public.enviar_solicitacao(id_da_solicitacao uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
  numero_gerado text;
begin
  perform public.validar_solicitacao_pode_ser_enviada(registro);
  numero_gerado := public.marcar_solicitacao_como_enviada(id_da_solicitacao);
  return jsonb_build_object(
    'numero', numero_gerado,
    'fila_email_id', public.enfileirar_email_de_solicitacao_enviada(id_da_solicitacao)
  );
end;
$$;

create function public.validar_solicitacao_pode_ser_inativada(registro public.solicitacao, motivo text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.validar_texto_obrigatorio(motivo, 'SOL_MOTIVO_OBRIGATORIO', 'Informe o motivo da inativação.');
  if registro.status in ('inativa', 'concluida', 'concluida_com_pendencias') then
    perform public.lancar_erro_de_negocio('SOL_NAO_ACEITA_ALTERACAO', 'Esta solicitação não pode mais ser inativada.');
  end if;
  if exists (
    select 1 from public.solicitacao_item
    where solicitacao_item.solicitacao_id = registro.id and solicitacao_item.status <> 'pendente'
  ) then
    perform public.lancar_erro_de_negocio(
      'SOL_INATIVACAO_BLOQUEADA',
      'Há linhas em processamento ou finalizadas. Peça à operação para cancelar o lote antes.'
    );
  end if;
end;
$$;

create function public.marcar_solicitacao_como_inativa(id_da_solicitacao uuid, motivo text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.solicitacao
  set inativada_em = now(), inativada_por = auth.uid(), motivo_inativacao = trim(motivo)
  where id = id_da_solicitacao;
$$;

-- Retorno: { "fila_email_id": uuid | null }. Rascunho não avisa ninguém
-- (a operação nunca o viu).
create function public.inativar_solicitacao(id_da_solicitacao uuid, motivo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.solicitacao := public.exigir_acesso_a_solicitacao(id_da_solicitacao);
  id_do_email uuid;
begin
  perform public.validar_solicitacao_pode_ser_inativada(registro, motivo);
  perform public.marcar_solicitacao_como_inativa(id_da_solicitacao, motivo);

  if registro.status <> 'rascunho' then
    id_do_email := public.enfileirar_email(
      'solicitacao_inativada',
      public.calcular_destinatarios_configurados('solicitacao_inativada'),
      public.calcular_dados_do_email_da_solicitacao(id_da_solicitacao)
    );
  end if;
  return jsonb_build_object('fila_email_id', id_do_email);
end;
$$;


-- -----------------------------------------------------------------------------
-- 7. Produtos (admin)
--    Cada item é um objeto com as colunas de public.produto (snake_case),
--    já normalizado pelo front (normalizar-produto.ts).
-- -----------------------------------------------------------------------------

create function public.calcular_erro_do_produto(item jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  produto public.produto;
begin
  begin
    produto := jsonb_populate_record(null::public.produto, item);
  exception when others then
    return public.montar_erro('PROD_FORMATO_INVALIDO', format('Valor em formato inválido: %s', sqlerrm));
  end;

  if produto.codigo is null or produto.codigo <= 0 then
    return public.montar_erro('PROD_CODIGO_OBRIGATORIO', 'Informe o código do produto.');
  end if;
  if nullif(trim(produto.descricao), '') is null then
    return public.montar_erro('PROD_DESCRICAO_OBRIGATORIA', 'Informe a descrição do produto.');
  end if;
  if produto.situacao_do_produto is null or produto.situacao_do_produto not in ('ATIVO', 'INATIVO') then
    return public.montar_erro('PROD_SITUACAO_INVALIDA', 'A situação deve ser ATIVO ou INATIVO.');
  end if;
  if produto.cmv < 0 then
    return public.montar_erro('PROD_CMV_INVALIDO', 'O CMV não pode ser negativo.');
  end if;
  return null;
end;
$$;

-- Colunas que mudam entre dois registros de produto (ignora as datas).
create function public.calcular_colunas_alteradas(antes jsonb, depois jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(coluna.key order by coluna.key), '{}')
  from jsonb_each(depois) coluna
  where coluna.key not in ('created_at', 'updated_at')
    and coluna.value is distinct from antes -> coluna.key;
$$;

create function public.validar_tamanho_do_lote_de_importacao(itens jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  tamanho_maximo integer := public.obter_constante_inteira('tamanho_do_lote_de_importacao');
begin
  if itens is null or jsonb_typeof(itens) <> 'array' or jsonb_array_length(itens) = 0 then
    perform public.lancar_erro_de_negocio('PROD_LOTE_VAZIO', 'Nenhum produto enviado.');
  end if;
  if jsonb_array_length(itens) > tamanho_maximo then
    perform public.lancar_erro_de_negocio(
      'PROD_LOTE_GRANDE',
      format('Envie no máximo %s produtos por vez.', tamanho_maximo)
    );
  end if;
end;
$$;

-- Prévia por linha: { indice, codigo, situacao: novo|alterado|sem_alteracao|erro,
-- colunas_alteradas, erro }. Também devolve o resumo das contagens.
create function public.calcular_previa_dos_produtos(itens jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  item record;
  erro jsonb;
  novo public.produto;
  existente public.produto;
  colunas_alteradas text[];
  codigos_vistos integer[] := '{}';
  linhas jsonb := '[]';
  situacao text;
begin
  for item in select valor, indice from jsonb_array_elements(itens) with ordinality as linha(valor, indice) loop
    colunas_alteradas := '{}';
    erro := public.calcular_erro_do_produto(item.valor);

    if erro is null then
      novo := jsonb_populate_record(null::public.produto, item.valor);
      if novo.codigo = any (codigos_vistos) then
        erro := public.montar_erro('PROD_CODIGO_DUPLICADO', format('Código %s repetido no arquivo.', novo.codigo));
      end if;
      codigos_vistos := codigos_vistos || novo.codigo;
    end if;

    if erro is not null then
      situacao := 'erro';
    else
      select * into existente from public.produto where produto.codigo = novo.codigo;
      if not found then
        situacao := 'novo';
      else
        colunas_alteradas := public.calcular_colunas_alteradas(
          to_jsonb(existente),
          to_jsonb(novo) - 'created_at' - 'updated_at'
        );
        situacao := case when cardinality(colunas_alteradas) = 0 then 'sem_alteracao' else 'alterado' end;
      end if;
    end if;

    linhas := linhas || jsonb_build_array(jsonb_build_object(
      'indice', item.indice,
      'codigo', item.valor -> 'codigo',
      'situacao', situacao,
      'colunas_alteradas', to_jsonb(colunas_alteradas),
      'erro', erro
    ));
  end loop;

  return jsonb_build_object(
    'linhas', linhas,
    'resumo', jsonb_build_object(
      'novos', (select count(*) from jsonb_array_elements(linhas) as l(valor) where l.valor ->> 'situacao' = 'novo'),
      'alterados', (select count(*) from jsonb_array_elements(linhas) as l(valor) where l.valor ->> 'situacao' = 'alterado'),
      'sem_alteracao', (select count(*) from jsonb_array_elements(linhas) as l(valor) where l.valor ->> 'situacao' = 'sem_alteracao'),
      'erros', (select count(*) from jsonb_array_elements(linhas) as l(valor) where l.valor ->> 'situacao' = 'erro')
    )
  );
end;
$$;

-- Upsert dos produtos já validados. Só grava (e audita) o que mudou.
-- Retorno: { inseridos, alterados, sem_alteracao }
create function public.gravar_produtos(itens jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with gravados as (
    insert into public.produto as atual (
      codigo, descricao, situacao_do_produto, ean, codigo_tuss, ncm,
      tipo_registro_anvisa, descricao_tipo_registro_anvisa,
      referencia_tributaria, descricao_referencia_tributaria,
      uf, secao, grupo, sub_grupo, tipo_de_conservacao, via_de_administracao,
      aplicacao, laboratorio, preco_venda, desconto_padrao, preco_fabrica, preco_maximo,
      tipo_de_icms, convenio_icms, tributacao, cmv, comprador
    )
    select
      codigo, trim(descricao), situacao_do_produto, ean, codigo_tuss, ncm,
      tipo_registro_anvisa, descricao_tipo_registro_anvisa,
      referencia_tributaria, descricao_referencia_tributaria,
      uf, secao, grupo, sub_grupo, tipo_de_conservacao, via_de_administracao,
      aplicacao, laboratorio, preco_venda, desconto_padrao, preco_fabrica, preco_maximo,
      tipo_de_icms, convenio_icms, tributacao, cmv, comprador
    from jsonb_populate_recordset(null::public.produto, itens)
    on conflict (codigo) do update set
      descricao = excluded.descricao,
      situacao_do_produto = excluded.situacao_do_produto,
      ean = excluded.ean,
      codigo_tuss = excluded.codigo_tuss,
      ncm = excluded.ncm,
      tipo_registro_anvisa = excluded.tipo_registro_anvisa,
      descricao_tipo_registro_anvisa = excluded.descricao_tipo_registro_anvisa,
      referencia_tributaria = excluded.referencia_tributaria,
      descricao_referencia_tributaria = excluded.descricao_referencia_tributaria,
      uf = excluded.uf,
      secao = excluded.secao,
      grupo = excluded.grupo,
      sub_grupo = excluded.sub_grupo,
      tipo_de_conservacao = excluded.tipo_de_conservacao,
      via_de_administracao = excluded.via_de_administracao,
      aplicacao = excluded.aplicacao,
      laboratorio = excluded.laboratorio,
      preco_venda = excluded.preco_venda,
      desconto_padrao = excluded.desconto_padrao,
      preco_fabrica = excluded.preco_fabrica,
      preco_maximo = excluded.preco_maximo,
      tipo_de_icms = excluded.tipo_de_icms,
      convenio_icms = excluded.convenio_icms,
      tributacao = excluded.tributacao,
      cmv = excluded.cmv,
      comprador = excluded.comprador
    where (
      atual.descricao, atual.situacao_do_produto, atual.ean, atual.codigo_tuss, atual.ncm,
      atual.tipo_registro_anvisa, atual.descricao_tipo_registro_anvisa,
      atual.referencia_tributaria, atual.descricao_referencia_tributaria,
      atual.uf, atual.secao, atual.grupo, atual.sub_grupo, atual.tipo_de_conservacao,
      atual.via_de_administracao, atual.aplicacao, atual.laboratorio, atual.preco_venda,
      atual.desconto_padrao, atual.preco_fabrica, atual.preco_maximo, atual.tipo_de_icms,
      atual.convenio_icms, atual.tributacao, atual.cmv, atual.comprador
    ) is distinct from (
      excluded.descricao, excluded.situacao_do_produto, excluded.ean, excluded.codigo_tuss, excluded.ncm,
      excluded.tipo_registro_anvisa, excluded.descricao_tipo_registro_anvisa,
      excluded.referencia_tributaria, excluded.descricao_referencia_tributaria,
      excluded.uf, excluded.secao, excluded.grupo, excluded.sub_grupo, excluded.tipo_de_conservacao,
      excluded.via_de_administracao, excluded.aplicacao, excluded.laboratorio, excluded.preco_venda,
      excluded.desconto_padrao, excluded.preco_fabrica, excluded.preco_maximo, excluded.tipo_de_icms,
      excluded.convenio_icms, excluded.tributacao, excluded.cmv, excluded.comprador
    )
    returning (atual.xmax = 0) as foi_inserido
  )
  select jsonb_build_object(
    'inseridos', count(*) filter (where foi_inserido),
    'alterados', count(*) filter (where not foi_inserido),
    'sem_alteracao', jsonb_array_length(itens) - count(*)
  )
  from gravados;
$$;

create function public.validar_previa_sem_erros(previa jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  primeiro_erro jsonb;
begin
  select linha.valor into primeiro_erro
  from jsonb_array_elements(previa -> 'linhas') as linha(valor)
  where linha.valor ->> 'situacao' = 'erro'
  limit 1;

  if primeiro_erro is not null then
    perform public.lancar_erro_de_negocio(
      'PROD_IMPORTACAO_INVALIDA',
      format('Linha %s: %s', primeiro_erro ->> 'indice', primeiro_erro -> 'erro' ->> 'mensagem')
    );
  end if;
end;
$$;

create function public.simular_importacao_produtos(itens jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_tamanho_do_lote_de_importacao(itens);
  return public.calcular_previa_dos_produtos(itens);
end;
$$;

-- Tudo ou nada por chamada (o front envia lotes de 500).
create function public.upsert_produtos(itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_tamanho_do_lote_de_importacao(itens);
  perform public.validar_previa_sem_erros(public.calcular_previa_dos_produtos(itens));
  return public.gravar_produtos(itens);
end;
$$;

-- Cadastro (e_novo = true) ou edição (false). O código é a chave e não muda.
create function public.salvar_produto(produto jsonb, e_novo boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  erro jsonb;
  codigo_do_produto integer;
  ja_existe boolean;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);

  erro := public.calcular_erro_do_produto(produto);
  if erro is not null then
    perform public.lancar_erro_de_negocio(erro ->> 'codigo', erro ->> 'mensagem');
  end if;

  codigo_do_produto := (produto ->> 'codigo')::integer;
  ja_existe := exists (select 1 from public.produto atual where atual.codigo = codigo_do_produto);

  if e_novo and ja_existe then
    perform public.lancar_erro_de_negocio(
      'PROD_CODIGO_EXISTENTE',
      format('Já existe um produto com o código %s.', codigo_do_produto)
    );
  end if;
  if not e_novo and not ja_existe then
    perform public.lancar_erro_de_negocio('PROD_INEXISTENTE', 'Produto não encontrado.');
  end if;

  perform public.gravar_produtos(jsonb_build_array(produto));
  return codigo_do_produto;
end;
$$;


-- -----------------------------------------------------------------------------
-- 8. Usuários (admin). As travas (autoalteração e último admin) ficam no
--    trigger da tabela usuario.
-- -----------------------------------------------------------------------------

create function public.exigir_usuario_existente(id_do_usuario uuid)
returns public.usuario
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.usuario;
begin
  select * into registro from public.usuario where usuario.id = id_do_usuario for update;
  if not found then
    perform public.lancar_erro_de_negocio('USUARIO_INEXISTENTE', 'Usuário não encontrado.');
  end if;
  return registro;
end;
$$;

-- Avisa os outros admins ativos de que alguém foi promovido.
create function public.enfileirar_email_de_promocao_a_admin(id_do_usuario uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  promovido public.usuario;
  outros_admins text[];
begin
  select * into promovido from public.usuario where usuario.id = id_do_usuario;
  select array_agg(usuario.email) into outros_admins
  from public.usuario
  where usuario.perfil = 'admin' and usuario.esta_ativo and usuario.id <> id_do_usuario;

  return public.enfileirar_email(
    'usuario_promovido_a_admin',
    outros_admins,
    jsonb_build_object(
      'usuario_id', promovido.id,
      'usuario_nome', promovido.nome,
      'usuario_email', promovido.email,
      'promovido_por_nome', (select usuario.nome from public.usuario where usuario.id = auth.uid())
    )
  );
end;
$$;

-- novo_perfil = null tira o acesso (volta para "aguardando liberação").
create function public.definir_perfil(id_do_usuario uuid, novo_perfil public.perfil_usuario)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro public.usuario;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  registro := public.exigir_usuario_existente(id_do_usuario);

  if novo_perfil = 'admin' and not registro.esta_ativo then
    perform public.lancar_erro_de_negocio('USUARIO_INATIVO', 'Reative o usuário antes de promovê-lo a admin.');
  end if;

  update public.usuario set perfil = novo_perfil where usuario.id = id_do_usuario;

  if novo_perfil = 'admin' and registro.perfil is distinct from 'admin' then
    perform public.enfileirar_email_de_promocao_a_admin(id_do_usuario);
  end if;
end;
$$;

create function public.definir_ativo(id_do_usuario uuid, novo_esta_ativo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.exigir_usuario_existente(id_do_usuario);
  update public.usuario set esta_ativo = novo_esta_ativo where usuario.id = id_do_usuario;
end;
$$;


-- -----------------------------------------------------------------------------
-- 9. CDs e configurações (admin)
-- -----------------------------------------------------------------------------

create function public.salvar_cd(
  codigo text, sigla text, nome text, uf text, esta_ativo boolean, e_novo boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  codigo_normalizado text := upper(trim(salvar_cd.codigo));
  sigla_normalizada text := nullif(upper(trim(salvar_cd.sigla)), '');
  uf_normalizada text := upper(trim(salvar_cd.uf));
  ja_existe boolean;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_texto_obrigatorio(codigo_normalizado, 'CD_CODIGO_OBRIGATORIO', 'Informe o código do CD.');
  perform public.validar_texto_obrigatorio(nome, 'CD_NOME_OBRIGATORIO', 'Informe o nome do CD.');
  if uf_normalizada !~ '^[A-Z]{2}$' then
    perform public.lancar_erro_de_negocio('CD_UF_INVALIDA', 'Informe a UF com 2 letras.');
  end if;

  ja_existe := exists (select 1 from public.cd where cd.codigo = codigo_normalizado);
  if e_novo and ja_existe then
    perform public.lancar_erro_de_negocio('CD_CODIGO_EXISTENTE', format('Já existe um CD com o código %s.', codigo_normalizado));
  end if;
  if not e_novo and not ja_existe then
    perform public.lancar_erro_de_negocio('CD_INEXISTENTE', 'CD não encontrado.');
  end if;
  if sigla_normalizada is not null and exists (
    select 1 from public.cd where cd.sigla = sigla_normalizada and cd.codigo <> codigo_normalizado
  ) then
    perform public.lancar_erro_de_negocio('CD_SIGLA_EXISTENTE', format('A sigla %s já está em uso.', sigla_normalizada));
  end if;

  insert into public.cd as atual (codigo, sigla, nome, uf, esta_ativo)
  values (codigo_normalizado, sigla_normalizada, trim(nome), uf_normalizada, coalesce(salvar_cd.esta_ativo, true))
  on conflict on constraint cd_pkey do update set
    sigla = excluded.sigla,
    nome = excluded.nome,
    uf = excluded.uf,
    esta_ativo = excluded.esta_ativo;

  return codigo_normalizado;
end;
$$;

create function public.salvar_config_notificacao(evento text, emails text[], esta_ativo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lista text[] := public.calcular_lista_de_emails(emails);
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);
  perform public.validar_lista_de_emails(lista);

  update public.config_notificacao
  set emails = lista, esta_ativo = coalesce(salvar_config_notificacao.esta_ativo, true)
  where config_notificacao.evento = salvar_config_notificacao.evento;

  if not found then
    perform public.lancar_erro_de_negocio('CONFIG_EVENTO_INEXISTENTE', 'Evento de notificação desconhecido.');
  end if;
end;
$$;

create function public.salvar_config_app(dominios_permitidos text[], emails_admin_iniciais text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  dominios text[] := public.calcular_lista_de_emails(dominios_permitidos);   -- mesma normalização
  emails text[] := public.calcular_lista_de_emails(emails_admin_iniciais);
  dominio text;
begin
  perform public.exigir_perfil(array['admin']::public.perfil_usuario[]);

  if cardinality(dominios) = 0 then
    perform public.lancar_erro_de_negocio('CONFIG_SEM_DOMINIO', 'Informe pelo menos um domínio permitido.');
  end if;
  foreach dominio in array dominios loop
    if dominio !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' then
      perform public.lancar_erro_de_negocio('CONFIG_DOMINIO_INVALIDO', format('Domínio inválido: %s.', dominio));
    end if;
  end loop;
  perform public.validar_lista_de_emails(emails);

  update public.config_app
  set dominios_permitidos = dominios, emails_admin_iniciais = emails;
end;
$$;


-- -----------------------------------------------------------------------------
-- 10. Grants
-- -----------------------------------------------------------------------------

-- Internas: ninguém de fora executa.
revoke all on function public.montar_erro(text, text) from public, anon, authenticated;
revoke all on function public.validar_texto_obrigatorio(text, text, text) from public, anon, authenticated;
revoke all on function public.calcular_email_e_valido(text) from public, anon, authenticated;
revoke all on function public.calcular_lista_de_emails(text[]) from public, anon, authenticated;
revoke all on function public.validar_lista_de_emails(text[]) from public, anon, authenticated;
revoke all on function public.calcular_codigo_do_cd(text) from public, anon, authenticated;
revoke all on function public.exigir_perfil(public.perfil_usuario[]) from public, anon, authenticated;
revoke all on function public.exigir_acesso_a_solicitacao(uuid) from public, anon, authenticated;
revoke all on function public.calcular_destinatarios_configurados(text) from public, anon, authenticated;
revoke all on function public.enfileirar_email(text, text[], jsonb) from public, anon, authenticated;
revoke all on function public.validar_solicitacao_aceita_alteracao(public.solicitacao) from public, anon, authenticated;
revoke all on function public.calcular_erro_do_item(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_erros_dos_itens(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.calcular_proxima_linha_livre(uuid) from public, anon, authenticated;
revoke all on function public.gravar_itens_da_solicitacao(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.validar_solicitacao_pode_ser_enviada(public.solicitacao) from public, anon, authenticated;
revoke all on function public.marcar_solicitacao_como_enviada(uuid) from public, anon, authenticated;
revoke all on function public.calcular_dados_do_email_da_solicitacao(uuid) from public, anon, authenticated;
revoke all on function public.enfileirar_email_de_solicitacao_enviada(uuid) from public, anon, authenticated;
revoke all on function public.validar_solicitacao_pode_ser_inativada(public.solicitacao, text) from public, anon, authenticated;
revoke all on function public.marcar_solicitacao_como_inativa(uuid, text) from public, anon, authenticated;
revoke all on function public.calcular_erro_do_produto(jsonb) from public, anon, authenticated;
revoke all on function public.calcular_colunas_alteradas(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.validar_tamanho_do_lote_de_importacao(jsonb) from public, anon, authenticated;
revoke all on function public.calcular_previa_dos_produtos(jsonb) from public, anon, authenticated;
revoke all on function public.gravar_produtos(jsonb) from public, anon, authenticated;
revoke all on function public.validar_previa_sem_erros(jsonb) from public, anon, authenticated;
revoke all on function public.exigir_usuario_existente(uuid) from public, anon, authenticated;
revoke all on function public.enfileirar_email_de_promocao_a_admin(uuid) from public, anon, authenticated;

-- Públicas (API do front).
revoke all on function public.criar_solicitacao(text, text) from public, anon;
revoke all on function public.atualizar_solicitacao(uuid, text, text) from public, anon;
revoke all on function public.salvar_itens(uuid, jsonb) from public, anon;
revoke all on function public.remover_item(uuid) from public, anon;
revoke all on function public.enviar_solicitacao(uuid) from public, anon;
revoke all on function public.inativar_solicitacao(uuid, text) from public, anon;
revoke all on function public.simular_importacao_produtos(jsonb) from public, anon;
revoke all on function public.upsert_produtos(jsonb) from public, anon;
revoke all on function public.salvar_produto(jsonb, boolean) from public, anon;
revoke all on function public.definir_perfil(uuid, public.perfil_usuario) from public, anon;
revoke all on function public.definir_ativo(uuid, boolean) from public, anon;
revoke all on function public.salvar_cd(text, text, text, text, boolean, boolean) from public, anon;
revoke all on function public.salvar_config_notificacao(text, text[], boolean) from public, anon;
revoke all on function public.salvar_config_app(text[], text[]) from public, anon;

grant execute on function public.criar_solicitacao(text, text) to authenticated;
grant execute on function public.atualizar_solicitacao(uuid, text, text) to authenticated;
grant execute on function public.salvar_itens(uuid, jsonb) to authenticated;
grant execute on function public.remover_item(uuid) to authenticated;
grant execute on function public.enviar_solicitacao(uuid) to authenticated;
grant execute on function public.inativar_solicitacao(uuid, text) to authenticated;
grant execute on function public.simular_importacao_produtos(jsonb) to authenticated;
grant execute on function public.upsert_produtos(jsonb) to authenticated;
grant execute on function public.salvar_produto(jsonb, boolean) to authenticated;
grant execute on function public.definir_perfil(uuid, public.perfil_usuario) to authenticated;
grant execute on function public.definir_ativo(uuid, boolean) to authenticated;
grant execute on function public.salvar_cd(text, text, text, text, boolean, boolean) to authenticated;
grant execute on function public.salvar_config_notificacao(text, text[], boolean) to authenticated;
grant execute on function public.salvar_config_app(text[], text[]) to authenticated;
