-- =============================================================================
-- 0004_dominios_permitidos.sql: domínios de e-mail aceitos no cadastro
--
-- Objetivo:
--   1. Definir, num bloco só, os domínios aceitos e o(s) admin(s) inicial(is).
--   2. Expor a lista à tela de login (antes de entrar), para o front validar
--      o e-mail sem repetir a lista no código: a regra continua só no banco
--      (trigger validar_dominio_do_novo_usuario, da 0001).
--
-- Como mudar os domínios depois:
--   - pela tela Admin → Configurações (RPC salvar_config_app, T6); ou
--   - copiando o bloco "CONFIGURAÇÃO EDITÁVEL" abaixo para um SQL novo
--     (docs/sql/NNNN_...) e aplicando pelo Lovable. Este arquivo, depois de
--     aplicado, não muda.
-- =============================================================================


-- =============================================================================
-- CONFIGURAÇÃO EDITÁVEL
--   Um domínio por linha, sem "@", em minúsculas. Para incluir, acrescente uma
--   linha; para excluir, apague a linha (sempre deixe pelo menos um).
-- =============================================================================

update public.config_app
set
  dominios_permitidos = array[
    '4bio.com.br',
    'profarma.com.br'
  ],
  emails_admin_iniciais = array[
    'wagner.gomes@4bio.com.br'
  ];

-- =============================================================================
-- FIM DA CONFIGURAÇÃO EDITÁVEL
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Leitura pública da lista de domínios (a tela de login roda sem sessão)
-- -----------------------------------------------------------------------------

create function public.listar_dominios_permitidos()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(configuracao.dominios_permitidos, '{}')
  from public.config_app configuracao;
$$;

revoke all on function public.listar_dominios_permitidos() from public;
grant execute on function public.listar_dominios_permitidos() to anon, authenticated;
