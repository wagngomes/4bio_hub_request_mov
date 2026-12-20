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
- `0003_rpc_solicitante.sql` (→ `drizzle/migrations/0002_rpc_solicitante.sql`)
- `0004_dominios_permitidos.sql` (→ `drizzle/migrations/0003_dominios_permitidos.sql`)
- `0005_storage_arquivos_importacao.sql` (→ `drizzle/migrations/0004_storage_arquivos_importacao.sql`).
  O bucket `arquivos-importacao` é criado à parte, na tela de Storage do Cloud.
- `0006_tela_da_solicitacao.sql` (→ `drizzle/migrations/0005_tela_da_solicitacao.sql`)
- `0007_fila_de_email.sql` (→ `drizzle/migrations/0006_fila_de_email.sql`)
- `0008_rpc_operacao.sql` (→ `drizzle/migrations/0007_rpc_operacao.sql`)
- `0009_telas_da_operacao.sql` (→ `drizzle/migrations/0008_telas_da_operacao.sql`)
- `0010_execucao_da_tela_fecha_na_hora.sql` (→ `drizzle/migrations/0009_execucao_da_tela_fecha_na_hora.sql`).
  A partir dela, o trecho "execução pela tela" do teste da 0008 deixa de valer.
- `0011_painel.sql` (→ `drizzle/migrations/0010_painel.sql`)

A aplicar:

- `0012_notificacao_por_cd.sql`: e-mails por CD (origem e destino) no lugar da
  lista por evento. Não remove nada (a versão publicada ainda usa a lista antiga).
- `0013_relatorios.sql`: relatórios por e-mail (tabela `relatorio`, blocos,
  agenda e `enfileirar_relatorios_devidos`, chamada pela rodada da fila a cada
  5 minutos). Aplicar depois da 0012 (recria `constantes_do_sistema` e o check
  de `fila_email.evento`).
- `0014_chat_da_solicitacao.sql`: chat da solicitação (mensagens e "lido até").
  Reescreve a policy `solicitacao_leitura` com `calcular_usuario_ve_solicitacao`
  (mesma regra) e recria `constantes_do_sistema`: aplicar depois da 0013.
- `0015_rotas_entre_cds.sql`: rotas origem → destino (habilitada + SLA em dias
  úteis) e previsão de entrega da linha. Aplicar depois da 0014. **Logo depois,
  importe as rotas** (Admin → Rotas entre CDs): sem rota habilitada, nenhuma linha
  nova é aceita.

Depois de publicar a versão nova do app:

- `0016_remover_lista_por_evento.sql`: remove o que a 0012 deixou para trás
  (`calcular_destinatarios_configurados`, `salvar_config_notificacao` e a coluna
  `config_notificacao.emails`). Só depois do publish: a versão antiga ainda usa
  a coluna. A partir dela, o trecho de `salvar_config_notificacao` e de
  `config_notificacao.emails` do teste da 0003 deixa de valer.

## QA de segurança

`testes/qa_seguranca.sql` não é de uma migration: confere o banco inteiro (RLS em
todas as tabelas, nenhuma escrita direta pelo front, views com security invoker,
funções com privilégio) e o que cada perfil lê e pode fazer. Rodar depois de
qualquer migration nova. O roteiro manual está em `docs/qa/roteiro-de-testes.md`.

## Domínios de e-mail aceitos

A lista fica em `config_app.dominios_permitidos` (hoje `4bio.com.br` e
`profarma.com.br`, definidos no bloco "CONFIGURAÇÃO EDITÁVEL" da `0004`). Para
incluir ou excluir um domínio: use a tela Admin → Configurações (T6) ou copie
aquele bloco para um SQL novo, edite as linhas e aplique pelo Lovable. O front
não guarda a lista: lê pela RPC `listar_dominios_permitidos()`.

## Regras

- Um arquivo por assunto, com cabeçalho explicando o objetivo.
- Arquivo já aplicado não muda: correção = arquivo novo.
- Agrupar vários arquivos num prompt só quando forem aplicados juntos, para
  economizar créditos.
