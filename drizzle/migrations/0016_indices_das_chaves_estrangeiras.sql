-- =============================================================================
-- 0017: índices das chaves estrangeiras da 0013 à 0015
--
-- O Cloud avisou de quatro chaves estrangeiras sem índice. As tabelas são
-- pequenas, mas o índice evita varredura ao apagar ou alterar o registro
-- referenciado (usuário, CD). rota.origem_cd já é coberta pelo unique
-- (origem_cd, destino_cd); solicitacao_mensagem.solicitacao_id, pelo índice da
-- 0014; solicitacao_mensagem_leitura.solicitacao_id, pela chave primária.
-- =============================================================================

create index relatorio_por_criador on public.relatorio (criado_por);
create index solicitacao_mensagem_por_autor on public.solicitacao_mensagem (autor_id);
create index solicitacao_mensagem_leitura_por_usuario on public.solicitacao_mensagem_leitura (usuario_id);
create index rota_por_destino on public.rota (destino_cd);
