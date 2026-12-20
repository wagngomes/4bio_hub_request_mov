-- =============================================================================
-- Testes da 0003_rpc_solicitante.sql: rodar no SQL editor do Lovable Cloud.
-- Chama as RPCs como cada perfil (role authenticated + usuário simulado).
-- Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0003 PASSARAM".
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

create function pg_temp.criar_conta(email text, perfil public.perfil_usuario)
returns uuid language plpgsql as $$
declare
  novo_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (novo_id, email, jsonb_build_object('nome', 'Conta de Teste'));
  update public.usuario set perfil = criar_conta.perfil where id = novo_id;
  return novo_id;
end $$;

-- Código do primeiro erro devolvido por salvar_itens (ou null se ok).
create function pg_temp.primeiro_erro(resultado jsonb)
returns text language sql as $$
  select resultado -> 'erros' -> 0 ->> 'codigo';
$$;

create function pg_temp.item(produto integer, origem text, destino text, quantidade jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'produto_codigo', produto, 'origem', origem, 'destino', destino, 'quantidade_solicitada', quantidade
  );
$$;

-- N linhas válidas, cada uma com uma rota diferente.
create function pg_temp.itens_com_rotas_diferentes(quantidade integer)
returns jsonb language sql as $$
  select jsonb_agg(pg_temp.item(999001, rota.origem, rota.destino, '1'))
  from (
    select origem.codigo as origem, destino.codigo as destino
    from public.cd origem cross join public.cd destino
    where origem.codigo <> destino.codigo and origem.esta_ativo and destino.esta_ativo
    order by 1, 2
    limit quantidade
  ) rota;
$$;

-- ---------------------------------------------------------------- preparação

insert into public.produto (codigo, descricao, situacao_do_produto, cmv) values
  (999001, 'PRODUTO ATIVO DE TESTE', 'ATIVO', 10.00),
  (999002, 'PRODUTO INATIVO DE TESTE', 'INATIVO', 20.00),
  (999003, 'PRODUTO SEM CMV DE TESTE', 'ATIVO', null);

update public.config_notificacao
set emails = '{lista.operacao.teste@4bio.com.br}', esta_ativo = true
where evento in ('solicitacao_enviada', 'solicitacao_inativada');

select pg_temp.guardar('comercial_a', pg_temp.criar_conta('comercial.a.teste@4bio.com.br', 'comercial')::text);
select pg_temp.guardar('comercial_b', pg_temp.criar_conta('comercial.b.teste@4bio.com.br', 'comercial')::text);
select pg_temp.guardar('operador', pg_temp.criar_conta('operador.teste@4bio.com.br', 'operacao')::text);
select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t3.teste@4bio.com.br', 'admin')::text);
select pg_temp.guardar('inativo', pg_temp.criar_conta('inativo.teste@4bio.com.br', 'planejamento')::text);
update public.usuario set esta_ativo = false where id = pg_temp.id('inativo');

-- ================================================================ solicitante

select pg_temp.agir_como(pg_temp.id('comercial_a'));
set local role authenticated;

select pg_temp.esperar_erro($$ select public.criar_solicitacao('  ') $$, 'SOL_TITULO_OBRIGATORIO');

select pg_temp.guardar('sol_a', public.criar_solicitacao('Teste T3', 'Observação')::text);
select pg_temp.garantir(
  (select status = 'rascunho' and criado_por = pg_temp.id('comercial_a') from public.solicitacao where id = pg_temp.id('sol_a')),
  'criar_solicitacao cria rascunho do usuário logado'
);

-- Bloqueios da US04 (cada um devolve o código certo e nada é gravado).
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(123456789, '1', '62', '1')))) = 'SOL_PRODUTO_INEXISTENTE',
  'produto inexistente'
);
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999002, '1', '62', '1')))) = 'SOL_PRODUTO_INATIVO',
  'produto inativo sem confirmação'
);
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999001, 'XX', '62', '1')))) = 'SOL_CD_INVALIDO',
  'CD inexistente'
);
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999001, '1', 'VAR-SP', '1')))) = 'SOL_ORIGEM_IGUAL_DESTINO',
  'origem igual ao destino (código x sigla do mesmo CD)'
);
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999001, '1', '62', '0')))) = 'SOL_QUANTIDADE_INVALIDA',
  'quantidade zero'
);
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999001, '1', '62', '2.5')))) = 'SOL_QUANTIDADE_INVALIDA',
  'quantidade não inteira'
);
select pg_temp.garantir(
  (public.salvar_itens(pg_temp.id('sol_a'), jsonb_build_array(
    pg_temp.item(999001, '1', '62', '1'),
    pg_temp.item(999001, 'VAR-SP', 'ATA-SP', '2')
  )) -> 'erros' -> 0 ->> 'indice') = '2',
  'produto + origem + destino repetido no mesmo envio (aponta a linha 2)'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.solicitacao_item where solicitacao_id = pg_temp.id('sol_a')),
  'com erro, nenhuma linha é gravada'
);

-- Gravação válida: sigla aceita, inativo confirmado, CMV em snapshot.
select pg_temp.guardar('resultado', public.salvar_itens(pg_temp.id('sol_a'), jsonb_build_array(
  pg_temp.item(999001, 'VAR-SP', '62', '5'),
  pg_temp.item(999002, '1', '67', '3') || '{"confirmar_produto_inativo": true}'
))::text);
select pg_temp.garantir(
  (current_setting('teste.resultado')::jsonb ->> 'ok')::boolean
  and jsonb_array_length(current_setting('teste.resultado')::jsonb -> 'ids') = 2,
  'salvar_itens grava as linhas válidas'
);
select pg_temp.guardar('linha_1', current_setting('teste.resultado')::jsonb -> 'ids' ->> 0);
select pg_temp.guardar('linha_2', current_setting('teste.resultado')::jsonb -> 'ids' ->> 1);
select pg_temp.garantir(
  (select linha = 1 and origem_cd = '1' and destino_cd = '62' and cmv_unitario = 10.00
   from public.solicitacao_item where id = pg_temp.id('linha_1')),
  'linha numerada, sigla convertida em código e CMV guardado'
);

select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'),
    jsonb_build_array(pg_temp.item(999001, '1', 'ATA-SP', '1')))) = 'SOL_LINHA_DUPLICADA',
  'linha repetida em relação às já gravadas'
);

-- Gravar e conferir em comandos separados: dentro do mesmo SELECT, a
-- subconsulta ainda enxerga o banco de antes da chamada da RPC.
select pg_temp.guardar('edicao', public.salvar_itens(pg_temp.id('sol_a'), jsonb_build_array(
  pg_temp.item(999001, '1', '62', '7') || jsonb_build_object('id', pg_temp.id('linha_1'))
))::text);
select pg_temp.garantir(
  (current_setting('teste.edicao')::jsonb ->> 'ok')::boolean
  and (select quantidade_solicitada = 7 from public.solicitacao_item where id = pg_temp.id('linha_1')),
  'linha existente é editada pelo id'
);

select public.remover_item(pg_temp.id('linha_2'));
select pg_temp.garantir(
  (select count(*) = 1 from public.solicitacao_item where solicitacao_id = pg_temp.id('sol_a')),
  'remover_item remove linha pendente'
);

select public.atualizar_solicitacao(pg_temp.id('sol_a'), 'Teste T3 (editado)', null);
select pg_temp.garantir(
  (select titulo = 'Teste T3 (editado)' and observacao is null from public.solicitacao where id = pg_temp.id('sol_a')),
  'atualizar_solicitacao muda título e observação'
);

-- Envio.
select pg_temp.guardar('sol_vazia', public.criar_solicitacao('Sem linhas')::text);
select pg_temp.esperar_erro(
  format('select public.enviar_solicitacao(%L)', pg_temp.id('sol_vazia')),
  'SOL_SEM_LINHAS'
);

select pg_temp.guardar('envio', public.enviar_solicitacao(pg_temp.id('sol_a'))::text);
select pg_temp.garantir(
  (current_setting('teste.envio')::jsonb ->> 'numero') ~ '^SOL-\d{4}-\d{4}$'
  and (current_setting('teste.envio')::jsonb ->> 'fila_email_id') is not null,
  'envio devolve o número e o e-mail enfileirado'
);
select pg_temp.garantir(
  (select status = 'enviada' from public.solicitacao where id = pg_temp.id('sol_a')),
  'solicitação fica enviada'
);
select pg_temp.esperar_erro(
  format('select public.enviar_solicitacao(%L)', pg_temp.id('sol_a')),
  'SOL_JA_ENVIADA'
);

-- Limite de 30 linhas.
select pg_temp.guardar('sol_limite', public.criar_solicitacao('Limite')::text);
select pg_temp.garantir(
  (public.salvar_itens(pg_temp.id('sol_limite'), pg_temp.itens_com_rotas_diferentes(31)) -> 'erros')
    @> '[{"codigo": "SOL_LIMITE_LINHAS"}]',
  '31 linhas num envio são recusadas'
);
select pg_temp.garantir(
  (public.salvar_itens(pg_temp.id('sol_limite'), pg_temp.itens_com_rotas_diferentes(30)) ->> 'ok')::boolean,
  '30 linhas são aceitas'
);
select pg_temp.garantir(
  (public.salvar_itens(pg_temp.id('sol_limite'), jsonb_build_array(pg_temp.item(999003, '1', '62', '1'))) -> 'erros')
    @> '[{"codigo": "SOL_LIMITE_LINHAS"}]',
  'a 31ª linha é recusada'
);

-- Inativação.
select pg_temp.esperar_erro(
  format('select public.inativar_solicitacao(%L, %L)', pg_temp.id('sol_limite'), ' '),
  'SOL_MOTIVO_OBRIGATORIO'
);
select pg_temp.garantir(
  (public.inativar_solicitacao(pg_temp.id('sol_limite'), 'Criada por engano') ->> 'fila_email_id') is null,
  'inativar rascunho não avisa a operação'
);
select pg_temp.garantir(
  (select status = 'inativa' from public.solicitacao where id = pg_temp.id('sol_limite')),
  'solicitação fica inativa'
);
select pg_temp.esperar_erro(
  format('select public.salvar_itens(%L, %L::jsonb)', pg_temp.id('sol_limite'),
         jsonb_build_array(pg_temp.item(999003, '1', '62', '1'))),
  'SOL_NAO_ACEITA_ALTERACAO'
);
select pg_temp.esperar_erro(
  format('select public.atualizar_solicitacao(%L, %L)', pg_temp.id('sol_limite'), 'Novo título'),
  'SOL_NAO_ACEITA_ALTERACAO'
);

reset role;

-- A operação coloca a linha 1 em lote (ainda não há RPC: grava direto).
insert into public.lote (origem_cd, destino_cd, teto_valor, criado_por)
values ('1', '62', 1000, pg_temp.id('operador'));
update public.solicitacao_item
set status = 'em_processamento',
    lote_id = (select id from public.lote where criado_por = pg_temp.id('operador') limit 1)
where id = pg_temp.id('linha_1');

-- Bloqueios da US06.
select pg_temp.agir_como(pg_temp.id('comercial_a'));
set local role authenticated;
select pg_temp.garantir(
  pg_temp.primeiro_erro(public.salvar_itens(pg_temp.id('sol_a'), jsonb_build_array(
    pg_temp.item(999001, '1', '62', '2') || jsonb_build_object('id', pg_temp.id('linha_1'))
  ))) = 'SOL_LINHA_TRAVADA',
  'linha em lote não pode ser editada'
);
select pg_temp.esperar_erro(
  format('select public.remover_item(%L)', pg_temp.id('linha_1')),
  'SOL_LINHA_TRAVADA'
);
select pg_temp.esperar_erro(
  format('select public.inativar_solicitacao(%L, %L)', pg_temp.id('sol_a'), 'Não precisa mais'),
  'SOL_INATIVACAO_BLOQUEADA'
);
reset role;

-- Outro comercial e a operação não mexem na solicitação.
select pg_temp.agir_como(pg_temp.id('comercial_b'));
set local role authenticated;
select pg_temp.esperar_erro(
  format('select public.enviar_solicitacao(%L)', pg_temp.id('sol_vazia')),
  'AUTH_SEM_PERMISSAO'
);
select pg_temp.esperar_erro(
  format('select public.remover_item(%L)', pg_temp.id('linha_1')),
  'AUTH_SEM_PERMISSAO'
);
select pg_temp.esperar_erro($$ select public.upsert_produtos('[{"codigo": 1}]') $$, 'AUTH_SEM_PERMISSAO');
reset role;

select pg_temp.agir_como(pg_temp.id('operador'));
set local role authenticated;
select pg_temp.esperar_erro($$ select public.criar_solicitacao('Da operação') $$, 'AUTH_SEM_PERMISSAO');
reset role;

select pg_temp.agir_como(pg_temp.id('inativo'));
set local role authenticated;
select pg_temp.esperar_erro($$ select public.criar_solicitacao('Inativo') $$, 'AUTH_SEM_PERMISSAO');
reset role;

-- Anônimo nem executa.
set local role anon;
select pg_temp.esperar_erro($$ select public.criar_solicitacao('Anônimo') $$, '42501');
reset role;

select pg_temp.agir_como(null);
select pg_temp.garantir(
  (select destinatarios @> '{lista.operacao.teste@4bio.com.br,comercial.a.teste@4bio.com.br}'
   from public.fila_email where id = (current_setting('teste.envio')::jsonb ->> 'fila_email_id')::uuid),
  'e-mail do envio vai para o solicitante e para a lista configurada'
);

-- ================================================================ produtos (admin)

select pg_temp.agir_como(pg_temp.id('admin'));
set local role authenticated;

select pg_temp.guardar('previa', public.simular_importacao_produtos(jsonb_build_array(
  '{"codigo": 999010, "descricao": "NOVO", "situacao_do_produto": "ATIVO", "cmv": 5}'::jsonb,
  '{"codigo": 999001, "descricao": "PRODUTO ATIVO DE TESTE", "situacao_do_produto": "ATIVO", "cmv": 12}'::jsonb,
  '{"codigo": 999003, "descricao": "PRODUTO SEM CMV DE TESTE", "situacao_do_produto": "ATIVO", "cmv": null}'::jsonb,
  '{"codigo": 999011, "descricao": "", "situacao_do_produto": "ATIVO"}'::jsonb,
  '{"codigo": 999010, "descricao": "REPETIDO", "situacao_do_produto": "ATIVO"}'::jsonb,
  '{"codigo": 999012, "descricao": "UF RUIM", "situacao_do_produto": "ATIVO", "uf": "SPX"}'::jsonb
))::text);
select pg_temp.garantir(
  current_setting('teste.previa')::jsonb -> 'resumo'
    = '{"novos": 1, "alterados": 1, "sem_alteracao": 1, "erros": 3}'::jsonb,
  'prévia conta novos, alterados, sem alteração e erros'
);
select pg_temp.garantir(
  current_setting('teste.previa')::jsonb -> 'linhas' -> 1 -> 'colunas_alteradas' = '["cmv"]'::jsonb,
  'prévia mostra as colunas que mudam'
);
select pg_temp.garantir(
  (select count(*) = 0 from public.produto where codigo = 999010),
  'prévia não grava nada'
);

select pg_temp.esperar_erro(
  $$ select public.upsert_produtos('[{"codigo": 999011, "descricao": "", "situacao_do_produto": "ATIVO"}]') $$,
  'PROD_IMPORTACAO_INVALIDA'
);
select pg_temp.esperar_erro(
  format('select public.upsert_produtos(%L::jsonb)', (
    select jsonb_agg(jsonb_build_object('codigo', numero, 'descricao', 'X', 'situacao_do_produto', 'ATIVO'))
    from generate_series(1, 501) numero
  )),
  'PROD_LOTE_GRANDE'
);

select pg_temp.garantir(
  public.upsert_produtos(jsonb_build_array(
    '{"codigo": 999010, "descricao": "NOVO", "situacao_do_produto": "ATIVO", "cmv": 5}'::jsonb,
    '{"codigo": 999001, "descricao": "PRODUTO ATIVO DE TESTE", "situacao_do_produto": "ATIVO", "cmv": 12}'::jsonb,
    '{"codigo": 999003, "descricao": "PRODUTO SEM CMV DE TESTE", "situacao_do_produto": "ATIVO", "cmv": null}'::jsonb
  )) = '{"inseridos": 1, "alterados": 1, "sem_alteracao": 1}'::jsonb,
  'upsert insere, altera e ignora o que não mudou'
);
select pg_temp.garantir(
  (select cmv_unitario = 10.00 from public.solicitacao_item where id = pg_temp.id('linha_1')),
  'mudar o CMV não altera a linha já incluída'
);
select pg_temp.garantir(
  (select count(*) = 1 from public.historico
   where tabela = 'produto' and registro_id = '999001' and acao = 'alteracao'
     and antes ->> 'cmv' = '10.00' and depois ->> 'cmv' = '12.00'),
  'alteração de produto vai para o histórico com antes e depois'
);

select pg_temp.esperar_erro(
  $$ select public.salvar_produto('{"codigo": 999001, "descricao": "X", "situacao_do_produto": "ATIVO"}', true) $$,
  'PROD_CODIGO_EXISTENTE'
);
select pg_temp.esperar_erro(
  $$ select public.salvar_produto('{"codigo": 999099, "descricao": "X", "situacao_do_produto": "ATIVO"}', false) $$,
  'PROD_INEXISTENTE'
);
select pg_temp.esperar_erro(
  $$ select public.salvar_produto('{"codigo": 999099, "descricao": "X", "situacao_do_produto": "SUSPENSO"}', true) $$,
  'PROD_SITUACAO_INVALIDA'
);
select public.salvar_produto('{"codigo": 999010, "descricao": "NOVO EDITADO", "situacao_do_produto": "INATIVO", "cmv": 5}', false);
select pg_temp.garantir(
  (select descricao = 'NOVO EDITADO' and situacao_do_produto = 'INATIVO' from public.produto where codigo = 999010),
  'salvar_produto edita pelo código'
);

-- ================================================================ usuários (admin)

select public.definir_perfil(pg_temp.id('comercial_b'), 'admin');
select pg_temp.garantir(
  (select perfil = 'admin' from public.usuario where id = pg_temp.id('comercial_b')),
  'admin promove outro usuário a admin'
);
select pg_temp.esperar_erro(
  format('select public.definir_perfil(%L, %L)', pg_temp.id('admin'), 'planejamento'),
  'USUARIO_AUTOALTERACAO'
);
select pg_temp.esperar_erro(
  format('select public.definir_ativo(%L, false)', pg_temp.id('admin')),
  'USUARIO_AUTOALTERACAO'
);
select pg_temp.esperar_erro(
  format('select public.definir_perfil(%L, %L)', pg_temp.id('inativo'), 'admin'),
  'USUARIO_INATIVO'
);
select public.definir_ativo(pg_temp.id('inativo'), true);
select pg_temp.garantir(
  (select esta_ativo from public.usuario where id = pg_temp.id('inativo')),
  'admin reativa usuário'
);

-- ================================================================ CDs e configurações (admin)

select public.salvar_cd('t01', 'tst-01', 'CD de Teste', 'sp', true, true);
select pg_temp.garantir(
  (select sigla = 'TST-01' and uf = 'SP' from public.cd where codigo = 'T01'),
  'salvar_cd cria CD com código, sigla e UF normalizados'
);
select pg_temp.esperar_erro($$ select public.salvar_cd('T01', null, 'Outro', 'SP', true, true) $$, 'CD_CODIGO_EXISTENTE');
select pg_temp.esperar_erro($$ select public.salvar_cd('T02', 'VAR-SP', 'Outro', 'SP', true, true) $$, 'CD_SIGLA_EXISTENTE');
select pg_temp.esperar_erro($$ select public.salvar_cd('T02', null, 'Outro', 'S', true, true) $$, 'CD_UF_INVALIDA');
select public.salvar_cd('T01', null, 'CD de Teste', 'SP', false, false);
select pg_temp.garantir(
  (select not esta_ativo and sigla is null from public.cd where codigo = 'T01'),
  'salvar_cd edita e inativa'
);

select pg_temp.esperar_erro(
  $$ select public.salvar_config_notificacao('solicitacao_enviada', '{nao-e-email}', true) $$,
  'CONFIG_EMAIL_INVALIDO'
);
select pg_temp.esperar_erro(
  $$ select public.salvar_config_notificacao('evento_qualquer', '{}', true) $$,
  'CONFIG_EVENTO_INEXISTENTE'
);
select public.salvar_config_notificacao('linha_nao_realizada', '{ A@4bio.com.br , a@4bio.com.br}', false);
select pg_temp.garantir(
  (select emails = '{a@4bio.com.br}' and not esta_ativo from public.config_notificacao where evento = 'linha_nao_realizada'),
  'e-mails normalizados e sem repetição'
);
select pg_temp.esperar_erro($$ select public.salvar_config_app('{}', '{}') $$, 'CONFIG_SEM_DOMINIO');
select pg_temp.esperar_erro($$ select public.salvar_config_app('{4bio}', '{}') $$, 'CONFIG_DOMINIO_INVALIDO');

reset role;
select pg_temp.agir_como(null);

select pg_temp.garantir(
  (select count(*) = 1 from public.fila_email
   where evento = 'usuario_promovido_a_admin' and payload ->> 'usuario_id' = pg_temp.id('comercial_b')::text),
  'promoção a admin enfileira e-mail para os outros admins'
);

-- ---------------------------------------------------------------- fim

-- O SQL editor só mostra o resultado do último SELECT: esta linha só aparece
-- se nenhum teste falhou (uma falha interrompe o script com erro).
select 'TODOS OS TESTES DA 0003 PASSARAM' as resultado;

rollback;
