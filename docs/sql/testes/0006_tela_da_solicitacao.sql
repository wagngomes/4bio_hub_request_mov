-- =============================================================================
-- Testes da 0006_tela_da_solicitacao.sql: rodar no SQL editor do Lovable Cloud.
-- Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0006 PASSARAM".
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
  select set_config('teste.' || nome, valor, true);
$$;

create function pg_temp.id(nome text)
returns uuid language sql as $$
  select current_setting('teste.' || nome)::uuid;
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

create function pg_temp.item(produto integer, origem text, destino text, quantidade integer)
returns jsonb language sql as $$
  select jsonb_build_object(
    'produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', quantidade
  );
$$;

-- ---------------------------------------------------------------- preparação

-- Códigos altos para não colidir com o cadastro real.
insert into public.produto (codigo, descricao, situacao_do_produto, cmv) values
  (999999901, 'PRODUTO DE TESTE DA 0006', 'ATIVO', 10.00);

select pg_temp.guardar('comercial_a', pg_temp.criar_conta('comercial.a.t6@4bio.com.br', 'Comercial A T6', 'comercial')::text);
select pg_temp.guardar('comercial_b', pg_temp.criar_conta('comercial.b.t6@4bio.com.br', 'Comercial B T6', 'comercial')::text);
select pg_temp.guardar('planejamento', pg_temp.criar_conta('planejamento.t6@4bio.com.br', 'Planejamento T6', 'planejamento')::text);
select pg_temp.guardar('sem_perfil', pg_temp.criar_conta('sem.perfil.t6@4bio.com.br', 'Sem Perfil T6', null)::text);

-- ---------------------------------------------------------------- funções puras

select pg_temp.garantir(public.calcular_solicitacao_pode_ser_inativada('rascunho', 0), 'rascunho sem linhas fora de pendente pode ser inativado');
select pg_temp.garantir(public.calcular_solicitacao_pode_ser_inativada('enviada', 0), 'enviada sem linhas fora de pendente pode ser inativada');
select pg_temp.garantir(not public.calcular_solicitacao_pode_ser_inativada('em_execucao', 1), 'linha fora de pendente bloqueia a inativação');
select pg_temp.garantir(not public.calcular_solicitacao_pode_ser_inativada('concluida', 0), 'concluída não pode ser inativada');
select pg_temp.garantir(not public.calcular_solicitacao_pode_ser_inativada('inativa', 0), 'inativa não pode ser inativada de novo');

-- ---------------------------------------------------------------- simular_itens

select pg_temp.agir_como(pg_temp.id('comercial_a'));
set local role authenticated;

select pg_temp.guardar('sol', public.criar_solicitacao('Teste T6')::text);
select pg_temp.guardar('sol_rascunho', public.criar_solicitacao('Rascunho T6')::text);

select pg_temp.garantir(
  (public.simular_itens(pg_temp.id('sol'), jsonb_build_array(
    pg_temp.item(999999901, '1', '62', 2),
    pg_temp.item(999999901, '1', '1', 2)
  )) -> 'erros' -> 0 ->> 'indice') = '2',
  'simular_itens aponta o erro da linha 2 (origem igual ao destino)'
);
select pg_temp.garantir(
  (public.simular_itens(pg_temp.id('sol'), jsonb_build_array(pg_temp.item(999999901, '1', '62', 2))) ->> 'ok')::boolean,
  'simular_itens aceita linha válida'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao_item where solicitacao_id = pg_temp.id('sol')),
  'simular_itens não grava nada'
);

select public.salvar_itens(pg_temp.id('sol'), jsonb_build_array(pg_temp.item(999999901, '1', '62', 2)));
select pg_temp.garantir(
  (public.simular_itens(pg_temp.id('sol'), jsonb_build_array(pg_temp.item(999999901, '1', '62', 3))) -> 'erros' -> 0 ->> 'codigo')
    = 'SOL_LINHA_DUPLICADA',
  'simular_itens enxerga as linhas já gravadas'
);

select pg_temp.agir_como(pg_temp.id('comercial_b'));
select pg_temp.esperar_erro(
  format($$ select public.simular_itens(%L, '[]') $$, pg_temp.id('sol')),
  'AUTH_SEM_PERMISSAO'
);

-- ---------------------------------------------------------------- envio e resumo

select pg_temp.agir_como(pg_temp.id('comercial_a'));
select public.enviar_solicitacao(pg_temp.id('sol'));

select pg_temp.garantir(
  (select aceita_alteracao and pode_ser_inativada and criado_por_nome = 'Comercial A T6'
   from public.solicitacao_resumo where id = pg_temp.id('sol')),
  'dono vê o resumo com o próprio nome e as flags ligadas'
);

-- A correção principal: o planejamento vê a solicitação de outro usuário.
select pg_temp.agir_como(pg_temp.id('planejamento'));
select pg_temp.garantir(
  (select criado_por_nome = 'Comercial A T6' and quantidade_de_linhas = 1
   from public.solicitacao_resumo where id = pg_temp.id('sol')),
  'planejamento vê a solicitação enviada de outro usuário, com o nome do solicitante'
);
select pg_temp.garantir(
  not exists (select 1 from public.solicitacao_resumo where id = pg_temp.id('sol_rascunho')),
  'planejamento não vê o rascunho de outro usuário'
);

select pg_temp.agir_como(pg_temp.id('comercial_b'));
select pg_temp.garantir(
  not exists (select 1 from public.solicitacao_resumo where id = pg_temp.id('sol')),
  'outro comercial continua sem ver a solicitação'
);

select pg_temp.agir_como(pg_temp.id('sem_perfil'));
select pg_temp.garantir(
  public.calcular_nome_do_usuario(pg_temp.id('comercial_a')) is null,
  'usuário sem perfil não lê nomes'
);

-- ---------------------------------------------------------------- histórico

select pg_temp.agir_como(pg_temp.id('comercial_a'));
select pg_temp.garantir(
  (select count(*) filter (where tabela = 'solicitacao' and acao = 'inclusao') = 1
      and count(*) filter (where tabela = 'solicitacao_item' and acao = 'inclusao') = 1
      and count(*) filter (where usuario_nome = 'Comercial A T6') = count(*)
   from public.listar_historico_da_solicitacao(pg_temp.id('sol'))),
  'histórico traz a criação da solicitação e da linha, com o nome de quem fez'
);

select pg_temp.agir_como(pg_temp.id('planejamento'));
select pg_temp.garantir(
  (select count(*) > 0 from public.listar_historico_da_solicitacao(pg_temp.id('sol'))),
  'planejamento lê o histórico da solicitação enviada'
);

select pg_temp.agir_como(pg_temp.id('comercial_b'));
select pg_temp.garantir(
  (select count(*) = 0 from public.listar_historico_da_solicitacao(pg_temp.id('sol'))),
  'outro comercial não lê o histórico'
);

-- ---------------------------------------------------------------- inativação

select pg_temp.agir_como(pg_temp.id('comercial_a'));
select pg_temp.esperar_erro(
  format($$ select public.inativar_solicitacao(%L, '  ') $$, pg_temp.id('sol')),
  'SOL_MOTIVO_OBRIGATORIO'
);
select public.inativar_solicitacao(pg_temp.id('sol'), 'Teste da 0006');
select pg_temp.garantir(
  (select status = 'inativa' and not aceita_alteracao and not pode_ser_inativada
   from public.solicitacao_resumo where id = pg_temp.id('sol')),
  'inativada: flags desligadas'
);
select pg_temp.esperar_erro(
  format($$ select public.inativar_solicitacao(%L, 'De novo') $$, pg_temp.id('sol')),
  'SOL_NAO_ACEITA_ALTERACAO'
);

reset role;
select 'TODOS OS TESTES DA 0006 PASSARAM' as resultado;

rollback;
