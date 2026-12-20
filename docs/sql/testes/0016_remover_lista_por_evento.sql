-- Teste da 0016 (rodar no SQL editor do Cloud; tudo volta no rollback).
begin;

do $$
begin
  if exists (
    select 1 from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('salvar_config_notificacao', 'calcular_destinatarios_configurados')
  ) then
    raise exception 'FALHOU: a função antiga ou a RPC antiga ainda existe';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'config_notificacao' and column_name = 'emails'
  ) then
    raise exception 'FALHOU: a coluna config_notificacao.emails ainda existe';
  end if;

  if to_regprocedure('public.ligar_notificacao(text, boolean)') is null then
    raise exception 'FALHOU: ligar_notificacao sumiu';
  end if;

  raise notice 'OK: 0016';
end;
$$;

rollback;
