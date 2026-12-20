-- =============================================================================
-- Testes da 0007_fila_de_email.sql: rodar no SQL editor do Lovable Cloud.
-- Tudo termina em ROLLBACK. Sucesso = "TODOS OS TESTES DA 0007 PASSARAM".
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

create function pg_temp.novo_email()
returns uuid language sql as $$
  insert into public.fila_email (evento, destinatarios, payload)
  values ('solicitacao_enviada', array['fila.t7@4bio.com.br'], '{}')
  returning id;
$$;

create function pg_temp.reservar(id_do_email uuid)
returns integer language sql as $$
  select count(*)::integer from public.reservar_emails_para_envio(array[id_do_email]);
$$;

create function pg_temp.tentativas(id_do_email uuid)
returns integer language sql as $$
  select tentativas::integer from public.fila_email where id = id_do_email;
$$;

-- ---------------------------------------------------------------- preparação

insert into public.produto (codigo, descricao, situacao_do_produto, cmv) values
  (999999902, 'PRODUTO DE TESTE DA 0007', 'ATIVO', 10.00);

select pg_temp.guardar('comercial', pg_temp.criar_conta('comercial.t7@4bio.com.br', 'Comercial T7', 'comercial')::text);
select pg_temp.guardar('admin', pg_temp.criar_conta('admin.t7@4bio.com.br', 'Admin T7', 'admin')::text);

-- O evento precisa estar ligado para enfileirar.
update public.config_notificacao set esta_ativo = true where evento = 'solicitacao_enviada';

-- ---------------------------------------------------------------- constantes

select pg_temp.garantir(public.obter_constante_inteira('emails_por_rodada_de_envio') = 20, 'constante: 20 e-mails por rodada');
select pg_temp.garantir(public.obter_constante_inteira('minutos_para_expirar_reserva_de_email') = 10, 'constante: reserva expira em 10 min');
select pg_temp.garantir(public.obter_constante_inteira('maximo_de_tentativas_de_email') = 3, 'constante antiga preservada');
select pg_temp.garantir(public.obter_constante_texto('fuso_horario_do_sistema') = 'America/Sao_Paulo', 'fuso preservado');

-- ---------------------------------------------------------------- e-mail do envio leva as linhas

select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;

select pg_temp.guardar('sol', public.criar_solicitacao('Teste T7')::text);
select public.salvar_itens(pg_temp.id('sol'), jsonb_build_array(jsonb_build_object(
  'produto_codigo', 999999902, 'origem', '1', 'destino', '62', 'quantidade_solicitada', 5
)));
select pg_temp.guardar('email_do_envio', (public.enviar_solicitacao(pg_temp.id('sol')) ->> 'fila_email_id'));

reset role;

select pg_temp.garantir(
  (select jsonb_array_length(payload -> 'linhas') = 1
     and payload -> 'linhas' -> 0 ->> 'produto_descricao' = 'PRODUTO DE TESTE DA 0007'
     and (payload -> 'linhas' -> 0 ->> 'quantidade_solicitada')::integer = 5
     and payload -> 'linhas' -> 0 ->> 'origem_codigo' = '1'
     and payload -> 'linhas' -> 0 ->> 'destino_codigo' = '62'
     and payload -> 'linhas' -> 0 ->> 'origem_nome' is not null
     and payload ->> 'numero' like 'SOL-%'
     and 'comercial.t7@4bio.com.br' = any (destinatarios)
   from public.fila_email where id = pg_temp.id('email_do_envio')),
  'e-mail do envio: número, solicitante e linhas com produto, CDs e quantidade'
);

-- ---------------------------------------------------------------- reserva

select pg_temp.guardar('email', pg_temp.novo_email()::text);

select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 1, 'reserva um e-mail pendente');
select pg_temp.garantir(pg_temp.tentativas(pg_temp.id('email')) = 1, 'reserva conta a tentativa');
select pg_temp.garantir(
  (select processando_desde is not null and ultima_tentativa_em is not null from public.fila_email where id = pg_temp.id('email')),
  'reserva marca processando_desde e ultima_tentativa_em'
);
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 0, 'e-mail reservado não é pego de novo');

-- Reserva vencida (o servidor caiu no meio do envio): volta a ser pega.
update public.fila_email set processando_desde = now() - interval '11 minutes' where id = pg_temp.id('email');
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 1, 'reserva vencida é pega de novo');
select pg_temp.garantir(pg_temp.tentativas(pg_temp.id('email')) = 2, 'segunda tentativa contada');

-- ---------------------------------------------------------------- erro e máximo de tentativas

select public.marcar_email_com_erro(pg_temp.id('email'), '  Domínio não verificado  ');
select pg_temp.garantir(
  (select status = 'erro' and erro = 'Domínio não verificado' and processando_desde is null
   from public.fila_email where id = pg_temp.id('email')),
  'erro gravado (sem espaços) e reserva liberada'
);
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 1, 'e-mail com erro é tentado de novo');
select public.marcar_email_com_erro(pg_temp.id('email'), '');
select pg_temp.garantir(
  (select erro = 'Erro sem descrição.' from public.fila_email where id = pg_temp.id('email')),
  'erro vazio vira "Erro sem descrição."'
);
select pg_temp.garantir(pg_temp.tentativas(pg_temp.id('email')) = 3, 'terceira tentativa contada');
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 0, 'no máximo de tentativas, não é mais pego');

select public.marcar_email_com_erro(pg_temp.id('email'), repeat('x', 5000));
select pg_temp.garantir(
  (select length(erro) = 1000 from public.fila_email where id = pg_temp.id('email')),
  'erro longo cortado em 1000 caracteres'
);

-- ---------------------------------------------------------------- enviado

select pg_temp.guardar('email_ok', pg_temp.novo_email()::text);
select pg_temp.reservar(pg_temp.id('email_ok'));
select public.marcar_email_como_enviado(pg_temp.id('email_ok'));
select pg_temp.garantir(
  (select status = 'enviado' and enviado_em is not null and processando_desde is null and erro is null
   from public.fila_email where id = pg_temp.id('email_ok')),
  'enviado: status, data e reserva liberada'
);
update public.fila_email set processando_desde = null where id = pg_temp.id('email_ok');
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email_ok')) = 0, 'enviado nunca é pego de novo');

-- ---------------------------------------------------------------- rodada sem ids

select pg_temp.novo_email() from generate_series(1, 25);
select pg_temp.garantir(
  (select count(*) <= 20 from public.reservar_emails_para_envio()),
  'rodada agendada pega no máximo 20 e-mails'
);

-- ---------------------------------------------------------------- reenviar_email (admin)

select pg_temp.agir_como(pg_temp.id('comercial'));
set local role authenticated;
select pg_temp.esperar_erro(
  format($$ select public.reenviar_email(%L) $$, pg_temp.id('email')),
  'AUTH_SEM_PERMISSAO'
);

-- A service role é a única que reserva e marca.
select pg_temp.esperar_erro($$ select * from public.reservar_emails_para_envio() $$, '42501');
select pg_temp.esperar_erro(
  format($$ select public.marcar_email_como_enviado(%L) $$, pg_temp.id('email')),
  '42501'
);
select pg_temp.esperar_erro(
  format($$ select public.marcar_email_com_erro(%L, 'x') $$, pg_temp.id('email')),
  '42501'
);

select pg_temp.agir_como(pg_temp.id('admin'));
select pg_temp.esperar_erro(
  format($$ select public.reenviar_email(%L) $$, pg_temp.id('email_ok')),
  'EMAIL_JA_ENVIADO'
);
select pg_temp.esperar_erro(
  format($$ select public.reenviar_email(%L) $$, gen_random_uuid()),
  'EMAIL_NAO_ENCONTRADO'
);
select pg_temp.garantir(
  public.reenviar_email(pg_temp.id('email')) = pg_temp.id('email'),
  'admin reenvia e recebe o id'
);
select pg_temp.esperar_erro($$ select * from public.reservar_emails_para_envio() $$, '42501');

reset role;

select pg_temp.garantir(
  (select status = 'pendente' and tentativas = 0 and erro is null and processando_desde is null
   from public.fila_email where id = pg_temp.id('email')),
  'reenvio: volta a pendente, sem tentativas e sem erro'
);
select pg_temp.garantir(pg_temp.reservar(pg_temp.id('email')) = 1, 'depois do reenvio, é pego de novo');

set local role service_role;
select pg_temp.garantir(
  (select count(*) >= 0 from public.reservar_emails_para_envio(array[gen_random_uuid()])),
  'service role executa a reserva'
);
reset role;

select 'TODOS OS TESTES DA 0007 PASSARAM' as resultado;

rollback;
