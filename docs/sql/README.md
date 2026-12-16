# SQL para o Lovable

Não há banco local (sem Docker), e o `AGENTS.md` proíbe criar migrations à
mão. Então cada migration é escrita aqui e enviada ao Lovable.

## Como aplicar uma migration

1. Confira que o arquivo `NNNN_assunto.sql` já está no GitHub (push feito).
2. No Lovable, envie o prompt abaixo, trocando o nome do arquivo.
3. Depois que o Lovable aplicar, rode `git pull` localmente. Ele grava a
   migration em `drizzle/migrations/`, com a numeração dele.
4. Rode os testes de `testes/NNNN_*.sql` no SQL editor do Cloud
   (Database → Manage → SQL editor). Eles terminam em `rollback`, então não
   deixam dados.

### Prompt padrão

```
Sincronize com o GitHub e crie uma nova migration no Lovable Cloud com EXATAMENTE o conteúdo do arquivo docs/sql/NNNN_assunto.sql, sem alterar, resumir ou reescrever nada, e aplique. Depois regenere os tipos do Supabase. Não altere nenhum outro arquivo, não crie telas e não gere código novo. Ao final, liste o que foi aplicado e qualquer erro.
```

Já aplicados e testados no Cloud:

- `0001_base.sql` (→ `drizzle/migrations/0000_base.sql`)
- `0002_solicitacoes.sql` (→ `drizzle/migrations/0001_solicitacoes.sql`)

## Regras

- Um arquivo por assunto, com cabeçalho explicando o objetivo.
- Arquivo já aplicado não muda: correção = arquivo novo.
- Agrupar vários arquivos num prompt só quando forem aplicados juntos, para
  economizar créditos.
