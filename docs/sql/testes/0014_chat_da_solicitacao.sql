-- =============================================================================
-- Testes da 0014 (chat da solicitação). Rodar no SQL editor do Cloud depois de
-- aplicar a 0014. Tudo termina em ROLLBACK.
-- Sucesso = "TODOS OS TESTES DA 0014 PASSARAM".
--
-- Cenário: a solicitação A é do comercial (enviada); R é um rascunho dele.
-- O outro comercial não vê A. Planejamento, operação e admin veem A.
-- =============================================================================

begin;

-- 0015: rota sem cadastro = linha recusada. Habilita todas as rotas entre os CDs
-- que existem agora (o rollback desfaz). Sem a 0015 aplicada, não faz nada.
do $$
begin
  if to_regclass('public.rota') is not null then
    insert into public.rota (origem_cd, destino_cd, esta_habilitada, sla_em_dias_uteis)
    select origem.codigo, destino.codigo, true, 2
    from public.cd origem cross join public.cd destino
    where origem.codigo <> destino.codigo
    on conflict (origem_cd, destino_cd) do update
    set esta_habilitada = true, sla_em_dias_uteis = coalesce(public.rota.sla_em_dias_uteis, 2);
  end if;
end $$;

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

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t14@4bio.com.br', 'Comercial T14', 'comercial')::text);
select pg_temp.guardar('outro', pg_temp.criar_conta('outro.t14@4bio.com.br', 'Outro T14', 'comercial')::text);
select pg_temp.guardar('planejamento', pg_temp.criar_conta('planejamento.t14@4bio.com.br', 'Planejamento T14', 'planejamento')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t14@4bio.com.br', 'Operacao T14', 'operacao')::text);
select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t14@4bio.com.br', 'Admin T14', 'admin')::text);

insert into public.cd (codigo, nome, uf) values ('T14A', 'CD TESTE A', 'SP'), ('T14B', 'CD TESTE B', 'SP');

-- 0015: rota sem cadastro = linha recusada. Habilita todas as rotas entre os CDs
-- que existem agora (o rollback desfaz). Sem a 0015 aplicada, não faz nada.
do $$
begin
  if to_regclass('public.rota') is not null then
    insert into public.rota (origem_cd, destino_cd, esta_habilitada, sla_em_dias_uteis)
    select origem.codigo, destino.codigo, true, 2
    from public.cd origem cross join public.cd destino
    where origem.codigo <> destino.codigo
    on conflict (origem_cd, destino_cd) do update
    set esta_habilitada = true, sla_em_dias_uteis = coalesce(public.rota.sla_em_dias_uteis, 2);
  end if;
end $$;
insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao) values
  (999999141, 'PRODUTO T14', 'ATIVO', 10, 'FORNECEDOR T14', 'AMBIENTE');

select pg_temp.guardar('sol_a', pg_temp.enviar('T14 A', jsonb_build_array(
  pg_temp.item(999999141, 'T14A', 'T14B', 2)))::text);
select pg_temp.guardar('rascunho', (pg_temp.como('comercial', $$ select to_jsonb(public.criar_solicitacao('T14 R')) $$) #>> '{}'));

-- ---------------------------------------------------------------- visibilidade (policy reescrita)

select pg_temp.garantir(
  pg_temp.como('comercial', format($$ select to_jsonb(count(*)) from public.solicitacao where id in (%L, %L) $$,
    pg_temp.id('sol_a'), pg_temp.id('rascunho')))::int = 2,
  'o dono vê a enviada e o próprio rascunho'
);
select pg_temp.garantir(
  pg_temp.como('operacao', format($$ select to_jsonb(count(*)) from public.solicitacao where id in (%L, %L) $$,
    pg_temp.id('sol_a'), pg_temp.id('rascunho')))::int = 1,
  'a operação vê a enviada e não o rascunho'
);
select pg_temp.garantir(
  pg_temp.como('outro', format($$ select to_jsonb(count(*)) from public.solicitacao where id = %L $$,
    pg_temp.id('sol_a')))::int = 0,
  'outro comercial não vê a solicitação alheia'
);
select pg_temp.garantir(
  public.calcular_usuario_ve_solicitacao(gen_random_uuid(), 'enviada', gen_random_uuid(), null) = false,
  'sem perfil não vê nada (nunca null)'
);

-- ---------------------------------------------------------------- enviar

select pg_temp.guardar('m1', pg_temp.como('comercial', format(
  $$ select to_jsonb(public.enviar_mensagem(%L, E'  Preciso disso até sexta.\n ')) $$, pg_temp.id('sol_a'))) #>> '{}');
select pg_temp.guardar('m2', pg_temp.como('operacao', format(
  $$ select to_jsonb(public.enviar_mensagem(%L, 'Vamos separar amanhã.')) $$, pg_temp.id('sol_a'))) #>> '{}');
select pg_temp.guardar('m3', pg_temp.como('planejamento', format(
  $$ select to_jsonb(public.enviar_mensagem(%L, 'Ok, obrigado.')) $$, pg_temp.id('sol_a'))) #>> '{}');

select pg_temp.garantir(
  (select texto from public.solicitacao_mensagem where id = pg_temp.id('m1')) = 'Preciso disso até sexta.',
  'o texto é gravado sem espaços e quebras nas pontas'
);
select pg_temp.garantir(
  (select autor_id from public.solicitacao_mensagem where id = pg_temp.id('m2')) = pg_temp.id('operacao'),
  'o autor é quem chamou'
);

select pg_temp.esperar_erro_como('outro',
  format($$ select public.enviar_mensagem(%L, 'oi') $$, pg_temp.id('sol_a')), 'SOL_INEXISTENTE');
select pg_temp.esperar_erro_como('comercial',
  format($$ select public.enviar_mensagem(%L, 'oi') $$, pg_temp.id('rascunho')), 'MSG_RASCUNHO');
select pg_temp.esperar_erro_como('comercial',
  format($$ select public.enviar_mensagem(%L, E' \n ') $$, pg_temp.id('sol_a')), 'MSG_VAZIA');
select pg_temp.esperar_erro_como('comercial',
  format($$ select public.enviar_mensagem(%L, %L) $$, pg_temp.id('sol_a'),
    repeat('a', (public.constantes_do_sistema() ->> 'tamanho_maximo_da_mensagem')::int + 1)), 'MSG_MUITO_LONGA');
select pg_temp.esperar_erro_como('comercial',
  format($$ select public.enviar_mensagem(%L, 'oi') $$, gen_random_uuid()), 'SOL_INEXISTENTE');

-- ---------------------------------------------------------------- leitura

select pg_temp.garantir(
  pg_temp.como('operacao', format($$ select jsonb_agg(jsonb_build_object(
      'nome', autor_nome, 'perfil', autor_perfil, 'minha', e_minha) order by created_at)
    from public.solicitacao_mensagem_detalhada where solicitacao_id = %L $$, pg_temp.id('sol_a')))
  = jsonb_build_array(
      jsonb_build_object('nome', 'Comercial T14', 'perfil', 'comercial', 'minha', false),
      jsonb_build_object('nome', 'Operacao T14', 'perfil', 'operacao', 'minha', true),
      jsonb_build_object('nome', 'Planejamento T14', 'perfil', 'planejamento', 'minha', false)),
  'a operação lê as três mensagens em ordem, com nome, perfil e "é minha"'
);
select pg_temp.garantir(
  pg_temp.como('outro', format($$ select to_jsonb(count(*)) from public.solicitacao_mensagem_detalhada
    where solicitacao_id = %L $$, pg_temp.id('sol_a')))::int = 0,
  'quem não vê a solicitação não lê as mensagens'
);

-- ---------------------------------------------------------------- não lidas

create function pg_temp.nao_lidas(quem text)
returns integer language sql as $$
  select coalesce((pg_temp.como(quem, format(
    $q$ select to_jsonb(quantidade_nao_lida) from public.resumo_das_mensagens_da_solicitacao where solicitacao_id = %L $q$,
    pg_temp.id('sol_a'))) #>> '{}')::int, 0);
$$;

select pg_temp.garantir(pg_temp.nao_lidas('comercial') = 2, 'o comercial tem 2 não lidas (operação e planejamento)');
select pg_temp.garantir(pg_temp.nao_lidas('planejamento') = 0, 'quem escreveu por último leu tudo');
select pg_temp.garantir(pg_temp.nao_lidas('admin') = 3, 'o admin, que nunca abriu, tem 3');

select pg_temp.executar_como('comercial', format($$ select public.marcar_mensagens_como_lidas(%L) $$, pg_temp.id('sol_a')));
select pg_temp.garantir(pg_temp.nao_lidas('comercial') = 0, 'marcar como lidas zera o contador');

select pg_temp.como('operacao', format($$ select to_jsonb(public.enviar_mensagem(%L, 'Separado.')) $$, pg_temp.id('sol_a')));
select pg_temp.garantir(pg_temp.nao_lidas('comercial') = 1, 'mensagem nova volta a contar');

select pg_temp.garantir(
  pg_temp.como('admin', format($$ select to_jsonb(count(*)) from public.solicitacao_mensagem_leitura
    where solicitacao_id = %L $$, pg_temp.id('sol_a')))::int = 0,
  'cada um lê só o próprio "lido até"'
);
select pg_temp.esperar_erro_como('outro',
  format($$ select public.marcar_mensagens_como_lidas(%L) $$, pg_temp.id('sol_a')), 'SOL_INEXISTENTE');

-- ---------------------------------------------------------------- escrita direta e grants

select pg_temp.esperar_erro_como('comercial', format(
  $$ insert into public.solicitacao_mensagem (solicitacao_id, autor_id, texto) values (%L, %L, 'x') $$,
  pg_temp.id('sol_a'), pg_temp.id('comercial')), '42501');
select pg_temp.esperar_erro_como('comercial', format(
  $$ delete from public.solicitacao_mensagem where id = %L $$, pg_temp.id('m1')), '42501');
select pg_temp.garantir(
  not has_function_privilege('authenticated', 'public.marcar_mensagens_lidas_ate(uuid, uuid, timestamptz)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.exigir_solicitacao_visivel(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.enviar_mensagem(uuid, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.enviar_mensagem(uuid, text)', 'EXECUTE'),
  'só as RPCs públicas abrem para o usuário logado'
);

select 'TODOS OS TESTES DA 0014 PASSARAM' as resultado;

rollback;
