# SQL para o Lovable

Não há banco local (sem Docker), e o `AGENTS.md` proíbe criar migrations à
mão. Então cada migration é escrita aqui e enviada ao Lovable.

## Como aplicar uma migration

1. Abra o arquivo `NNNN_assunto.sql` desejado e copie o conteúdo.
2. No Lovable, envie o prompt abaixo, colando o SQL no lugar indicado.
3. Depois que o Lovable aplicar, rode `git pull` localmente.
4. Rode os testes de `testes/NNNN_*.sql` no SQL editor do Cloud
   (Database → Manage → SQL editor). Eles terminam em `rollback`, então não
   deixam dados.

### Prompt padrão

```
Crie uma nova migration no Lovable Cloud com EXATAMENTE o SQL abaixo, sem alterar, resumir ou reescrever nada, e aplique. Depois regenere os tipos do Supabase. Não altere nenhum outro arquivo, não crie telas e não gere código novo. Ao final, liste o que foi aplicado e qualquer erro.

<cole aqui o conteúdo do arquivo .sql>
```

## Regras

- Um arquivo por assunto, com cabeçalho explicando o objetivo.
- Arquivo já aplicado não muda: correção = arquivo novo.
- Agrupar vários arquivos num prompt só quando forem aplicados juntos, para
  economizar créditos.
