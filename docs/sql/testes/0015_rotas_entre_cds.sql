-- =============================================================================
-- Testes da 0015 (rotas entre CDs). Rodar no SQL editor do Cloud depois de
-- aplicar a 0015. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0015 PASSARAM".
--
-- Rotas de teste: T15A → T15B habilitada (SLA 2), T15B → T15A desabilitada,
-- T15A → T15C habilitada (SLA 0). T15C → T15A não existe (bloqueada).
-- =============================================================================

begin;

-- ---------------------------------------------------------------- utilitários

create function pg_temp.esperar_erro(comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  begin
    execute comando;
  exception when others then
    if sqlerrm like codigo_esperado || ':%' or sqlstate = codigo_esperado then
      raise notice 'ok: recusado com % → %', codigo_esperado, left(comando, 80);
      return;
    end if;
    raise exception 'TESTE FALHOU: esperado %, veio "%" (%)', codigo_esperado, sqlerrm, sqlstate;
  end;
  raise exception 'TESTE FALHOU: esperado %, mas o comando passou: %', codigo_esperado, comando;
end $$;

create function pg_temp.garantir(condicao boolean, descricao text)
returns void language plpgsql as $$
begin
  if condicao is not true then
    raise exception 'TESTE FALHOU: %', descricao;
  end if;
  raise notice 'ok: %', descricao;
end $$;

create function pg_temp.guardar(nome text, valor text)
returns void language sql as $$
  select set_config('teste.' || nome, coalesce(valor, ''), true);
$$;

create function pg_temp.texto(nome text)
returns text language sql as $$
  select current_setting('teste.' || nome);
$$;

create function pg_temp.id(nome text)
returns uuid language sql as $$
  select nullif(current_setting('teste.' || nome), '')::uuid;
$$;

create function pg_temp.agir_como(usuario_id uuid)
returns void language sql as $$
  select set_config(
    'request.jwt.claims',
    coalesce(jsonb_build_object('sub', usuario_id, 'role', 'authenticated')::text, ''),
    true
  );
$$;

create function pg_temp.criar_conta(email text, nome text, perfil public.perfil_usuario)
returns uuid language plpgsql as $$
declare
  novo_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (novo_id, email, jsonb_build_object('nome', nome));
  update public.usuario set perfil = criar_conta.perfil where id = novo_id;
  return novo_id;
end $$;

create function pg_temp.como(quem text, comando text)
returns jsonb language plpgsql as $$
declare
  resposta jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  execute comando into resposta;
  reset role;
  return resposta;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.executar_como(quem text, comando text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  execute comando;
  reset role;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.esperar_erro_como(quem text, comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id(quem));
  set local role authenticated;
  perform pg_temp.esperar_erro(comando, codigo_esperado);
  reset role;
end $$;

create function pg_temp.item(produto integer, origem text, destino text, quantidade integer)
returns jsonb language sql as $$
  select jsonb_build_object('produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', quantidade);
$$;

create function pg_temp.enviar(titulo text, itens jsonb)
returns uuid language plpgsql as $$
declare
  novo_id uuid;
  resultado jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id('comercial'));
  set local role authenticated;
  novo_id := public.criar_solicitacao(titulo);
  resultado := public.salvar_itens(novo_id, itens);
  if not (resultado ->> 'ok')::boolean then
    raise exception 'TESTE FALHOU: salvar_itens recusou: %', resultado;
  end if;
  perform public.enviar_solicitacao(novo_id);
  reset role;
  return novo_id;
end $$;

create function pg_temp.linha(id_da_solicitacao uuid, numero_da_linha integer)
returns uuid language sql as $$
  select id from public.solicitacao_item where solicitacao_id = id_da_solicitacao and linha = numero_da_linha;
$$;

create function pg_temp.resultado(id_da_linha uuid, quantidade integer, motivo text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'item_id', id_da_linha, 'quantidade_executada', quantidade, 'motivo', motivo,
    'executado_em', to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD')
  );
$$;

create function pg_temp.salvar(id_da_solicitacao uuid, itens jsonb)
returns jsonb language sql as $$
  select pg_temp.como('comercial', format($q$ select public.salvar_itens(%L, %L) $q$, id_da_solicitacao, itens));
$$;

create function pg_temp.rota(origem text, destino text, habilitada jsonb, sla jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('origem', origem, 'destino', destino, 'esta_habilitada', habilitada, 'sla_em_dias_uteis', sla);
$$;

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t15@4bio.com.br', 'Admin T15', 'admin')::text);
select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t15@4bio.com.br', 'Comercial T15', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t15@4bio.com.br', 'Operacao T15', 'operacao')::text);

insert into public.cd (codigo, nome, uf) values
  ('T15A', 'CD TESTE A', 'SP'), ('T15B', 'CD TESTE B', 'SP'), ('T15C', 'CD TESTE C', 'RJ');
insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao) values
  (999999151, 'PRODUTO T15', 'ATIVO', 10, 'FORNECEDOR T15', 'AMBIENTE');

select pg_temp.guardar('rascunho', pg_temp.como('comercial', $$ select to_jsonb(public.criar_solicitacao('T15')) $$) #>> '{}');

-- ---------------------------------------------------------------- dias úteis

select pg_temp.garantir(public.calcular_data_somando_dias_uteis('2026-12-18', 2) = '2026-12-22', 'sexta + 2 dias úteis = terça');
select pg_temp.garantir(public.calcular_data_somando_dias_uteis('2026-12-19', 1) = '2026-12-21', 'sábado + 1 = segunda');
select pg_temp.garantir(public.calcular_data_somando_dias_uteis('2026-12-16', 5) = '2026-12-23', 'quarta + 5 = quarta seguinte');
select pg_temp.garantir(public.calcular_data_somando_dias_uteis('2026-12-18', 0) = '2026-12-18', 'SLA 0 = a própria data');
select pg_temp.garantir(public.calcular_data_somando_dias_uteis('2026-12-18', null) is null, 'sem SLA, sem previsão');

-- ---------------------------------------------------------------- sem rota = bloqueada

select pg_temp.garantir(
  pg_temp.salvar(pg_temp.id('rascunho'), jsonb_build_array(pg_temp.item(999999151, 'T15A', 'T15B', 1))) #>> '{erros,0,codigo}'
    = 'SOL_ROTA_NAO_HABILITADA',
  'rota sem cadastro recusa a linha'
);

-- ---------------------------------------------------------------- importação

select pg_temp.guardar('rotas', jsonb_build_array(
  pg_temp.rota('T15A', 'T15B', 'true', '2'),
  pg_temp.rota('t15b', 'T15A', 'false', 'null'),
  pg_temp.rota('T15A', 'T15C', 'true', '0'))::text);

select pg_temp.esperar_erro_como('comercial',
  format($$ select public.importar_rotas(%L) $$, pg_temp.texto('rotas')), 'AUTH_SEM_PERMISSAO');

select pg_temp.garantir(
  pg_temp.como('admin', format($$ select public.simular_importacao_de_rotas(%L) $$, pg_temp.texto('rotas')))
    = jsonb_build_object('ok', true, 'erros', '[]'::jsonb, 'novas', 3, 'alteradas', 0),
  'a prévia conta 3 rotas novas'
);
select pg_temp.garantir((select count(*) from public.rota where origem_cd like 'T15%') = 0, 'a prévia não grava');

select pg_temp.garantir(
  (pg_temp.como('admin', format($$ select public.importar_rotas(%L) $$, pg_temp.texto('rotas'))) ->> 'ok')::boolean,
  'a importação grava'
);
select pg_temp.garantir(
  (select sla_em_dias_uteis from public.rota where origem_cd = 'T15A' and destino_cd = 'T15B') = 2
  and (select not esta_habilitada from public.rota where origem_cd = 'T15B' and destino_cd = 'T15A'),
  'rotas gravadas com código em maiúsculas, habilitação e SLA'
);

-- Tudo ou nada, com o erro de cada linha.
select pg_temp.guardar('com_erros', pg_temp.como('admin', format($$ select public.importar_rotas(%L) $$, jsonb_build_array(
  pg_temp.rota('T15A', 'T15B', 'true', '5'),
  pg_temp.rota('T15A', 'XXXX', 'true', '1'),
  pg_temp.rota('T15A', 'T15A', 'true', '1'),
  pg_temp.rota('T15C', 'T15A', '"sim"', '1'),
  pg_temp.rota('T15C', 'T15B', 'true', 'null'),
  pg_temp.rota('T15C', 'T15A', 'true', '9999'),
  pg_temp.rota('T15A', 'T15B', 'false', 'null'))))::text);
select pg_temp.garantir(
  (select jsonb_agg(erro ->> 'codigo' order by (erro ->> 'indice')::int)
   from jsonb_array_elements(pg_temp.texto('com_erros')::jsonb -> 'erros') erro)
  = '["ROTA_CD_INVALIDO", "ROTA_ORIGEM_IGUAL_DESTINO", "ROTA_HABILITADA_INVALIDA", "ROTA_SLA_OBRIGATORIO", "ROTA_SLA_INVALIDO", "ROTA_DUPLICADA"]'::jsonb,
  'cada linha com o seu erro'
);
select pg_temp.garantir(
  (select sla_em_dias_uteis from public.rota where origem_cd = 'T15A' and destino_cd = 'T15B') = 2,
  'com erro, nada é gravado'
);
select pg_temp.garantir(
  pg_temp.como('admin', format($$ select public.importar_rotas(%L) $$, '[]')) #>> '{erros,0,codigo}' = 'ROTA_VAZIA',
  'lista vazia'
);

-- ---------------------------------------------------------------- linhas

select pg_temp.garantir(
  pg_temp.salvar(pg_temp.id('rascunho'), jsonb_build_array(pg_temp.item(999999151, 'T15B', 'T15A', 1))) #>> '{erros,0,codigo}'
    = 'SOL_ROTA_NAO_HABILITADA',
  'rota desabilitada recusa a linha'
);
select pg_temp.garantir(
  (pg_temp.salvar(pg_temp.id('rascunho'), jsonb_build_array(
    pg_temp.item(999999151, 'T15A', 'T15B', 4),
    pg_temp.item(999999151, 'T15A', 'T15C', 3))) ->> 'ok')::boolean,
  'rotas habilitadas aceitam as linhas'
);
select pg_temp.executar_como('comercial', format($$ select public.enviar_solicitacao(%L) $$, pg_temp.id('rascunho')));

-- ---------------------------------------------------------------- previsão de entrega

select pg_temp.garantir(
  (select previsao_de_entrega from public.solicitacao_item where solicitacao_id = pg_temp.id('rascunho') and linha = 1) is null,
  'pendente não tem previsão'
);

select pg_temp.como('operacao', format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  jsonb_build_array(
    pg_temp.resultado(pg_temp.linha(pg_temp.id('rascunho'), 1), 4),
    pg_temp.resultado(pg_temp.linha(pg_temp.id('rascunho'), 2), 0, 'Sem estoque'))));

select pg_temp.garantir(
  (select previsao_de_entrega from public.solicitacao_item where solicitacao_id = pg_temp.id('rascunho') and linha = 1)
    = public.calcular_data_somando_dias_uteis((now() at time zone 'America/Sao_Paulo')::date, 2),
  'transferida: previsão = execução + 2 dias úteis'
);
select pg_temp.garantir(
  (select previsao_de_entrega from public.solicitacao_item where solicitacao_id = pg_temp.id('rascunho') and linha = 2) is null,
  'não realizada não tem previsão'
);
select pg_temp.garantir(
  pg_temp.como('comercial', format($$ select to_jsonb(previsao_de_entrega) from public.solicitacao_item_detalhado
    where solicitacao_id = %L and linha = 1 $$, pg_temp.id('rascunho'))) #>> '{}'
    = public.calcular_data_somando_dias_uteis((now() at time zone 'America/Sao_Paulo')::date, 2)::text,
  'a view da linha mostra a previsão'
);

-- Mudar o SLA depois não muda a previsão dada.
select pg_temp.executar_como('admin', $$ select public.salvar_rota('T15A', 'T15B', true, 10) $$);
select pg_temp.garantir(
  (select sla_em_dias_uteis from public.rota where origem_cd = 'T15A' and destino_cd = 'T15B') = 10
  and (select previsao_de_entrega from public.solicitacao_item where solicitacao_id = pg_temp.id('rascunho') and linha = 1)
    = public.calcular_data_somando_dias_uteis((now() at time zone 'America/Sao_Paulo')::date, 2),
  'salvar_rota altera o SLA sem mexer na previsão já dada'
);
select pg_temp.esperar_erro_como('admin', $$ select public.salvar_rota('T15A', 'T15C', true, null) $$, 'ROTA_SLA_OBRIGATORIO');
select pg_temp.esperar_erro_como('operacao', $$ select public.salvar_rota('T15A', 'T15C', false, null) $$, 'AUTH_SEM_PERMISSAO');

-- ---------------------------------------------------------------- RLS e grants

select pg_temp.garantir(
  pg_temp.como('comercial', $$ select to_jsonb(count(*)) from public.rota where origem_cd like 'T15%' $$)::int = 3,
  'todo perfil lê as rotas'
);
select pg_temp.esperar_erro_como('admin',
  $$ insert into public.rota (origem_cd, destino_cd, esta_habilitada) values ('T15C', 'T15A', false) $$, '42501');
select pg_temp.garantir(
  exists (select 1 from public.historico where tabela = 'rota'
          and registro_id = (select id::text from public.rota where origem_cd = 'T15A' and destino_cd = 'T15B')
          and acao = 'alteracao'),
  'a alteração da rota fica no histórico'
);
select pg_temp.garantir(
  not has_function_privilege('authenticated', 'public.gravar_rotas(jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.calcular_rota_esta_habilitada(text, text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.importar_rotas(jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.importar_rotas(jsonb)', 'EXECUTE'),
  'só as RPCs públicas abrem para o usuário logado'
);

select 'TODOS OS TESTES DA 0015 PASSARAM' as resultado;

rollback;
