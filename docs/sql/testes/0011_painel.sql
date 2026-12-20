-- =============================================================================
-- Testes da 0011_painel.sql: rodar no SQL editor do Lovable Cloud, DEPOIS da
-- 0011. Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0011 PASSARAM".
--
-- As views são lidas como um comercial novo: o RLS mostra só as solicitações
-- dele, então os números não dependem dos dados reais do banco. As datas são
-- reescritas no fim do preparo (março de 2026), para os tempos serem exatos.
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

create function pg_temp.produto(codigo integer, fornecedor text, cmv numeric, conservacao text default 'AMBIENTE')
returns void language sql as $$
  insert into public.produto (codigo, descricao, situacao_do_produto, cmv, laboratorio, tipo_de_conservacao)
  values (codigo, 'PRODUTO DE TESTE ' || codigo, 'ATIVO', cmv, fornecedor, conservacao);
$$;

create function pg_temp.item(produto integer, quantidade integer, origem text default '1', destino text default '62')
returns jsonb language sql as $$
  select jsonb_build_object('produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', quantidade);
$$;

-- Cria, inclui as linhas e envia, como o comercial. Devolve o id.
create function pg_temp.solicitacao_enviada(titulo text, itens jsonb)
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

create function pg_temp.status_da_linha(id_da_linha uuid)
returns text language sql as $$
  select status::text from public.solicitacao_item where id = id_da_linha;
$$;

create function pg_temp.hoje()
returns text language sql as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD');
$$;

create function pg_temp.resultado(id_da_linha uuid, quantidade integer, motivo text default null, data text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'item_id', id_da_linha, 'quantidade_executada', quantidade,
    'motivo', motivo, 'executado_em', coalesce(data, pg_temp.hoje())
  );
$$;

create function pg_temp.filtro(fornecedor text)
returns jsonb language sql as $$
  select jsonb_build_object('fornecedor', jsonb_build_array(fornecedor));
$$;

-- Executa como a operação.
create function pg_temp.como_operacao(comando text)
returns jsonb language plpgsql as $$
declare
  resposta jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id('operacao'));
  set local role authenticated;
  execute comando into resposta;
  reset role;
  return resposta;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.esperar_erro_como_operacao(comando text, codigo_esperado text)
returns void language plpgsql as $$
begin
  perform pg_temp.agir_como(pg_temp.id('operacao'));
  set local role authenticated;
  perform pg_temp.esperar_erro(comando, codigo_esperado);
  reset role;
end $$;


-- Lê uma view do painel como o comercial (RLS dele).
create function pg_temp.como_comercial(comando text)
returns jsonb language plpgsql as $$
declare
  resposta jsonb;
begin
  perform pg_temp.agir_como(pg_temp.id('comercial'));
  set local role authenticated;
  execute comando into resposta;
  reset role;
  return resposta;
exception when others then
  reset role;
  raise;
end $$;

create function pg_temp.etapa(nome text)
returns jsonb language sql as $$
  select pg_temp.como_comercial(format(
    $q$ select coalesce(jsonb_agg(to_jsonb(tempo)), '[]') from public.painel_tempo_das_etapas tempo
        where mes = '2026-03-01' and etapa = %L $q$, nome)) -> 0;
$$;

-- Compara uma etapa de março com o esperado; na falha, mostra o que veio e
-- todas as etapas que o comercial enxerga (qualquer mês).
create function pg_temp.garantir_etapa(nome text, esperado jsonb, descricao text)
returns void language plpgsql as $$
declare
  obtido jsonb := pg_temp.etapa(nome);
  todas jsonb;
begin
  if obtido @> esperado then
    raise notice 'ok: %', descricao;
    return;
  end if;
  todas := pg_temp.como_comercial(
    $q$ select coalesce(jsonb_agg(to_jsonb(tempo) order by mes, etapa), '[]') from public.painel_tempo_das_etapas tempo $q$);
  raise exception 'TESTE FALHOU: % | esperado % | veio % | todas as etapas: %',
    descricao, esperado, coalesce(obtido::text, 'nada'), todas;
end $$;

-- ---------------------------------------------------------------- funções puras

select pg_temp.garantir(
  public.calcular_horas_entre('2026-01-01 00:00-03', '2026-01-01 06:30-03') = 6.5,
  'horas entre dois instantes'
);
select pg_temp.garantir(
  public.calcular_horas_entre('2026-01-01 06:00-03', '2026-01-01 00:00-03') = 0,
  'horas nunca negativas'
);
select pg_temp.garantir(
  public.calcular_mes_no_sistema('2026-02-01 02:00+00') = '2026-01-01',
  'mês no horário de Brasília (02h UTC de 1º/02 ainda é janeiro)'
);

-- ---------------------------------------------------------------- preparação

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t11@4bio.com.br', 'Comercial T11', 'comercial')::text);
select pg_temp.guardar('outro', pg_temp.criar_conta('outro.t11@4bio.com.br', 'Outro T11', 'comercial')::text);
select pg_temp.guardar('operacao', pg_temp.criar_conta('operacao.t11@4bio.com.br', 'Operacao T11', 'operacao')::text);

select pg_temp.produto(999999961, 'FORNECEDOR T11', 1000);
select pg_temp.produto(999999962, 'FORNECEDOR T11 LOTE', 1000);
select pg_temp.produto(999999963, 'FORNECEDOR T11', 100);

-- A: linha 1 pela tela (45 de 90), linha 2 pelo Excel do lote (5 de 5).
select pg_temp.guardar('sol_a', pg_temp.solicitacao_enviada('T11 A', jsonb_build_array(
  pg_temp.item(999999961, 90), pg_temp.item(999999962, 5)))::text);
-- B: uma linha em outra rota, que fica na fila.
select pg_temp.guardar('sol_b', pg_temp.solicitacao_enviada('T11 B', jsonb_build_array(
  pg_temp.item(999999963, 3, '62', '1')))::text);
-- Um rascunho do mesmo comercial.
select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.guardar('rascunho', public.criar_solicitacao('T11 rascunho')::text);
reset role;

select pg_temp.guardar('registro_tela', pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('tela', null, null, null, %L) $$,
  jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_a'), 1), 45, 'Divergência de estoque'))))::text);
select pg_temp.guardar('exe_tela', current_setting('teste.registro_tela')::jsonb ->> 'execucao_id');

select pg_temp.guardar('criacao', pg_temp.como_operacao(format(
  $$ select public.criar_lotes('1', '62', %L, 1000000) $$, pg_temp.filtro('FORNECEDOR T11 LOTE')))::text);
select pg_temp.guardar('lote', current_setting('teste.criacao')::jsonb -> 'lotes' -> 0 ->> 'id');

select pg_temp.guardar('registro_excel', pg_temp.como_operacao(format(
  $$ select public.registrar_execucao('excel', %L, 'r.xlsx', 'execucoes/2026/03/r.xlsx', %L) $$,
  pg_temp.id('lote'), jsonb_build_array(pg_temp.resultado(pg_temp.linha(pg_temp.id('sol_a'), 2), 5))))::text);
select pg_temp.guardar('exe_excel', current_setting('teste.registro_excel')::jsonb ->> 'execucao_id');

-- Com o Excel ainda em conferência, a linha dele conta como aberta.
select pg_temp.garantir(
  pg_temp.como_comercial($$ select to_jsonb(s) from public.painel_situacao_atual s $$) @> jsonb_build_object(
    'linhas_em_conferencia', 1, 'linhas_na_fila', 1, 'linhas_em_aberto', 2, 'valor_em_aberto', 5300),
  'em conferência conta como aberta (5 × 1000 + 3 × 100)'
);

select pg_temp.como_operacao(format($$ select public.fechar_lote(%L) $$, pg_temp.id('lote')));

-- Datas exatas (horário de Brasília). A solicitação por último: o trigger dela
-- mantém concluida_em quando já preenchida.
update public.execucao set created_at = '2026-03-10 15:00-03', fechada_em = '2026-03-10 15:00-03'
where id = pg_temp.id('exe_tela');
update public.lote set created_at = '2026-03-10 17:00-03' where id = pg_temp.id('lote');
update public.execucao set created_at = '2026-03-10 21:00-03', fechada_em = '2026-03-11 07:00-03'
where id = pg_temp.id('exe_excel');
update public.solicitacao
set created_at = '2026-03-10 10:00-03', enviada_em = '2026-03-10 12:00-03', concluida_em = '2026-03-11 12:00-03'
where id = pg_temp.id('sol_a');
update public.solicitacao set created_at = '2026-03-11 08:00-03', enviada_em = '2026-03-11 12:00-03'
where id = pg_temp.id('sol_b');

select pg_temp.garantir(
  (select status = 'concluida_com_pendencias' from public.solicitacao where id = pg_temp.id('sol_a')),
  'A concluída com pendências (linha 1 parcial)'
);

-- ---------------------------------------------------------------- tempo das etapas

select pg_temp.garantir_etapa('rascunho', '{"quantidade": 2, "soma_das_horas": 6}',
  'rascunho: A 2 h + B 4 h');
select pg_temp.garantir_etapa('fila', '{"quantidade": 2, "soma_das_horas": 8}',
  'fila: tela 3 h + lote 5 h (a linha de B, ainda na fila, não conta)');
select pg_temp.garantir_etapa('lote', '{"quantidade": 1, "soma_das_horas": 4}',
  'lote: criação do lote → registro do Excel, 4 h');
select pg_temp.garantir_etapa('conferencia', '{"quantidade": 1, "soma_das_horas": 10}',
  'conferência: só o Excel, 10 h');
select pg_temp.garantir_etapa('atendimento', '{"quantidade": 1, "soma_das_horas": 24}',
  'atendimento: envio → conclusão de A, 24 h');

-- ---------------------------------------------------------------- situação atual

select pg_temp.garantir(
  pg_temp.como_comercial($$ select to_jsonb(s) from public.painel_situacao_atual s $$) = jsonb_build_object(
    'solicitacoes_em_rascunho', 1, 'linhas_na_fila', 1, 'linhas_em_lote', 0,
    'linhas_em_conferencia', 0, 'solicitacoes_concluidas', 1, 'solicitacoes_em_aberto', 1,
    'linhas_em_aberto', 1, 'valor_em_aberto', 300),
  'situação atual: 1 rascunho, B na fila (3 × 100), A concluída'
);

-- ---------------------------------------------------------------- rotas

select pg_temp.garantir(
  pg_temp.como_comercial($$
    select to_jsonb(rota) from public.painel_rotas_por_mes rota
    where mes = '2026-03-01' and origem_cd = '1' and destino_cd = '62' $$)
  @> '{"linhas_solicitadas": 2, "quantidade_solicitada": 95, "valor_solicitado": 95000,
       "quantidade_transferida": 50, "valor_transferido": 50000, "origem_nome": "SP Varejo"}',
  'rota 1 → 62: solicitado 95 un., transferido 50 un. (R$ 50.000)'
);
select pg_temp.garantir(
  pg_temp.como_comercial($$
    select to_jsonb(rota) from public.painel_rotas_por_mes rota
    where mes = '2026-03-01' and origem_cd = '62' and destino_cd = '1' $$)
  @> '{"linhas_solicitadas": 1, "valor_solicitado": 300, "quantidade_transferida": 0, "valor_transferido": 0}',
  'rota 62 → 1: solicitada, nada transferido'
);

-- ---------------------------------------------------------------- processado por mês

select pg_temp.garantir(
  pg_temp.como_comercial($$
    select to_jsonb(processado) from public.painel_processado_por_mes processado where mes = '2026-03-01' $$)
  = '{"mes": "2026-03-01", "linhas_processadas": 2, "linhas_transferidas": 2, "linhas_nao_realizadas": 0,
      "quantidade_transferida": 50, "valor_transferido": 50000}',
  'março: 2 linhas processadas, 50 un., R$ 50.000'
);

-- ---------------------------------------------------------------- RLS

select pg_temp.agir_como(pg_temp.id('outro'));
set local role authenticated;
select pg_temp.garantir(
  not exists (select 1 from public.painel_rotas_por_mes where mes = '2026-03-01' and origem_cd = '62' and destino_cd = '1')
  and (select solicitacoes_em_rascunho = 0 and solicitacoes_concluidas = 0 from public.painel_situacao_atual),
  'outro comercial não vê os números do primeiro'
);
reset role;

select pg_temp.garantir(
  not has_table_privilege('anon', 'public.painel_situacao_atual', 'select')
  and not has_table_privilege('anon', 'public.painel_tempo_das_etapas', 'select')
  and not has_table_privilege('anon', 'public.painel_rotas_por_mes', 'select')
  and not has_table_privilege('anon', 'public.painel_processado_por_mes', 'select')
  and has_table_privilege('authenticated', 'public.painel_situacao_atual', 'select'),
  'anon não lê o painel; authenticated lê'
);

select 'TODOS OS TESTES DA 0011 PASSARAM' as resultado;

rollback;
