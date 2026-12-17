-- =============================================================================
-- 0005_storage_arquivos_importacao.sql: bucket dos arquivos importados
--
-- Objetivo (PRD B6): guardar o arquivo original de cada importação, para
-- auditoria. Bucket PRIVADO, sem URL pública; download por URL assinada.
--
-- Caminhos:
--   produtos/{AAAA}/{MM}/{instante}-{nome}.csv    → só admin (T6)
--   execucoes/{AAAA}/{MM}/{execucao_id}.xlsx       → operação e admin (T12)
--
-- Regras:
--   - Só upload e leitura. Ninguém sobrescreve nem apaga pelo front: o arquivo
--     é a prova da carga.
--
-- O BUCKET NÃO É CRIADO AQUI: o Lovable Cloud não aceita insert em
-- storage.buckets numa migration. Ele é criado antes, pela tela de Storage do
-- Cloud (ou pela ferramenta de Storage do Lovable), com:
--   nome: arquivos-importacao · privado (não público) · limite: 10 MB
--   (espelha TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES) · tipos: text/csv e
--   application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
-- Este arquivo cria só a regra de acesso por pasta e as policies.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Quem pode usar cada pasta do bucket (função pura, usada pelas policies)
-- -----------------------------------------------------------------------------

create function public.calcular_perfil_pode_usar_pasta_de_importacao(
  pasta text,
  perfil public.perfil_usuario
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case pasta
    when 'produtos' then perfil = 'admin'
    when 'execucoes' then perfil in ('operacao', 'admin')
    else false
  end;
$$;

revoke all on function public.calcular_perfil_pode_usar_pasta_de_importacao(text, public.perfil_usuario)
from public, anon;
grant execute on function public.calcular_perfil_pode_usar_pasta_de_importacao(text, public.perfil_usuario)
to authenticated;


-- -----------------------------------------------------------------------------
-- Policies (storage.objects). Sem policy de update nem de delete.
-- -----------------------------------------------------------------------------

create policy arquivos_importacao_upload on storage.objects
for insert to authenticated
with check (
  bucket_id = 'arquivos-importacao'
  and public.calcular_perfil_pode_usar_pasta_de_importacao(
    (storage.foldername(name))[1],
    (select public.perfil_atual())
  )
);

create policy arquivos_importacao_leitura on storage.objects
for select to authenticated
using (
  bucket_id = 'arquivos-importacao'
  and public.calcular_perfil_pode_usar_pasta_de_importacao(
    (storage.foldername(name))[1],
    (select public.perfil_atual())
  )
);
