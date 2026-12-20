-- =============================================================================
-- 0016: remove a lista de e-mails por evento
--
-- A 0012 trocou a lista por evento pelas listas por CD, mas manteve o que era
-- antigo para não quebrar a versão publicada do app (que ainda lia a coluna e
-- chamava a RPC antiga). Aplicar só depois de publicar a versão nova.
--
-- Saem:
--   - calcular_destinatarios_configurados (ninguém mais chama desde a 0012);
--   - salvar_config_notificacao (trocada por ligar_notificacao);
--   - config_notificacao.emails (os valores antigos continuam no historico).
-- =============================================================================

drop function public.calcular_destinatarios_configurados(text);
drop function public.salvar_config_notificacao(text, text[], boolean);
alter table public.config_notificacao drop column emails;
