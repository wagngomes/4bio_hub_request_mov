# PRD + Plano de Implementação: Solicitações de Transferência entre CDs (4BIO)

> **Para o Claude Code.** Leia este arquivo inteiro antes de qualquer task, junto
> com `CLAUDE.md` e `style.md`. O desenvolvimento acontece **localmente (VS Code
> + Claude Code)**. O Lovable só hospeda o projeto, aplica as migrations no
> Lovable Cloud e publica. **Gastar o mínimo de créditos do Lovable.**

---

## Parte A: PRD

### A1. Contexto e problema

Hoje, os pedidos de transferência de estoque entre os CDs da 4BIO circulam por
e-mail e planilhas soltas. Não há fila única, rastreio de status, histórico nem
visão de quanto foi efetivamente transferido. A Operação recebe pedidos
fragmentados e monta as transferências manualmente, sem controle de valor por
carga.

### A2. Objetivos

1. **Centralizar:** toda solicitação de transferência nasce no sistema, com
   número, dono e status.
2. **Rastrear:** cada linha tem resultado final (transferido, parcial ou não
   realizado), com motivo e data.
3. **Dar produtividade à Operação:** processar em massa por origem → destino,
   quebrar em lotes por teto de valor e devolver o resultado via Excel.
4. **Garantir auditoria:** nada é excluído, e toda alteração fica no histórico.

**Métricas de sucesso (90 dias):**

- 100% das transferências entre CDs abertas pelo sistema;
- tempo médio de atendimento (envio → conclusão) medido e visível;
- taxa de linhas parciais ou não realizadas, por motivo, mensurável.

### A3. Perfis

| Perfil | Quem | Faz |
|---|---|---|
| **Planejamento** | Analistas e coordenação de planejamento | Abre, edita e inativa solicitações. Vê **todas**. |
| **Comercial** | Time comercial | Abre, edita e inativa solicitações. Vê **só as próprias**. |
| **Operação** | Time que executa as transferências | Processa linhas: na tela, no modo lake, por lotes e por Excel. Vê todas as solicitações enviadas. |
| **Admin** | Coordenação / TI | Usuários e perfis, e-mails de notificação, CDs, cargas de produto, configurações. |

**Acesso:**

- Cadastro livre só com e-mail do **domínio da empresa**, com confirmação de
  e-mail.
- A conta nasce **sem perfil**. O admin atribui o perfil.

### A4. Escopo

**Dentro (v1)**

- Autenticação, perfis e admin.
- Solicitação com até **30 linhas**: digitação no modal ou importação de CSV.
- Envio com notificação por e-mail.
- Ciclo de status por linha e por solicitação. Inativação com motivo. Sem
  exclusão.
- Operação: processamento na tela (individual ou em massa), modo lake, motor de
  lotes por teto de valor e filtros, exportação e importação de Excel.
- Histórico (auditoria) e e-mails de retorno.

**Fora (v1)**

- Motor de **sugestão** de balanceamento (regras de 30 e 40 dias). Fica para a
  fase 2.
- Integração direta com o ERP. A v1 troca dados por Excel.
- Número de NF na execução (a v1 guarda só a data).

### A5. Histórias de usuário e critérios de aceite

**US01: Cadastro e acesso**

> Como colaborador, quero criar minha conta com o e-mail corporativo, para
> acessar o sistema depois que o admin me liberar.

- E-mail de fora do domínio → erro "Use seu e-mail corporativo".
- Sem confirmar o e-mail, não consegue entrar.
- Sem perfil → vê só a tela "Aguardando liberação".

**US02: Liberação de usuários**

> Como admin, quero atribuir perfis e desativar usuários.

- A lista destaca quem está aguardando liberação.
- Mudar o perfil vale na próxima navegação do usuário.
- Usuário desativado não acessa nada.
- **Promover a admin:**
  - qualquer admin pode promover outro usuário ativo a admin, depois de uma
    confirmação explícita ("Este usuário terá acesso total ao sistema");
  - fica registrado no histórico, e os outros admins recebem e-mail.
- **Travas de segurança:**
  - um admin **não pode** rebaixar ou desativar a si mesmo;
  - o sistema **nunca** fica sem pelo menos um admin ativo: rebaixar ou
    desativar o último admin é bloqueado.
- **Primeiro admin (bootstrap):** o e-mail listado em
  `config_app.emails_admin_iniciais` recebe o perfil admin automaticamente ao
  criar a conta e confirmar o e-mail. Depois disso, a promoção é sempre pela
  tela.

**US03: Tela inicial do solicitante**

> Como planejamento ou comercial, quero ver minhas solicitações em aberto, com o
> status e há quantos dias estão abertas.

- Tabela com Nº · Título · Solicitante (só para o planejamento) · Status ·
  Progresso (x/y linhas) · Dias em aberto · Ações.
- O comercial vê só as próprias. O planejamento vê todas.
- Filtros por status, busca por número, título ou produto, e período.
- Inativas escondidas por padrão.

**US04: Nova solicitação**

> Como solicitante, quero criar uma solicitação com título, observação e até 30
> linhas.

- Ao digitar o código do produto, o modal mostra: descrição, **CMV**,
  **tributação** (coluna `tributacao`), **fornecedor** (`laboratorio`),
  **comprador** e o badge **❄️ refrigerado**.
- Enter adiciona a linha e volta o foco para o código.
- Bloqueios:
  - mais de 30 linhas;
  - origem igual ao destino;
  - quantidade ≤ 0 ou não inteira;
  - produto + origem + destino duplicado;
  - CD inexistente ou inativo.
- Produto INATIVO: aviso, com confirmação.
- Salvar como rascunho ou **Enviar**. Ao enviar: status `enviada`, número
  `SOL-AAAA-NNNN` e e-mail para o solicitante e para a lista da operação.

**US05: Importar linhas por CSV**

> Como solicitante, quero importar as linhas de um CSV.

- Colunas `produto;origem;destino;quantidade`. Origem e destino aceitam código
  ou sigla do CD.
- Botão "Baixar modelo".
- Prévia linha a linha (ok ou erro com motivo). Importa só as válidas. As
  linhas contam no limite de 30.

**US06: Editar e inativar**

> Como solicitante, quero corrigir uma solicitação antes de a operação começar,
> ou inativá-la.

- Só edita linhas `pendente` que não estão em lote. As demais ficam travadas,
  com cadeado e tooltip.
- Inativar exige motivo. É bloqueado se alguma linha estiver em processamento
  ou finalizada.
- Nada é excluído. A aba **Histórico** mostra quem fez o quê e quando.

**US07: Operação processa na tela**

> Como operação, quero marcar o resultado de cada linha.

- Ações por linha:
  - **Transferido** (data);
  - **Parcial** (qtd executada < solicitada + motivo + data);
  - **Não realizado** (motivo + data).
- Seleção múltipla aplica a mesma ação em várias linhas.
- O resultado aparece para o solicitante como "Solicitou 5 · Executou 3".

**US08: Modo lake**

> Como operação, quero ver todas as linhas pendentes de uma origem → destino,
> de qualquer solicitação, e processá-las juntas.

- Origem e destino obrigatórios. Totais de linhas e de valor.
- O resultado volta para cada linha na sua solicitação.

**US09: Motor de lotes**

> Como operação, quero informar um teto em R$ e filtros e receber as linhas
> divididas em lotes.

- `valor = qtd_solicitada × cmv`.
- Filtros: conservação, tributação, fornecedor e comprador.
- Prévia em cards (valor e nº de linhas por lote), com avisos. Confirmar cria
  os lotes, e as linhas ficam `em_processamento`.
- Cancelar um lote devolve as linhas para `pendente`.

**US10: Excel do lote**

> Como operação, quero exportar o lote, preencher o que foi executado e
> importar de volta.

- Colunas travadas mais `qtd_executada`, `data_execucao` e `motivo`.
- A importação valida e mostra a prévia, com um resumo ("12 transferidas · 3
  parciais · 1 não realizada · 2 com erro"). Grava tudo ou nada.
- **Na prévia, "Descartar arquivo"** limpa tudo e volta para o upload, sem
  gravar nada.
- Linhas que não vieram no arquivo continuam em processamento.

**US10b: Desfazer importação e fechar lote**

> Como operação, quero desfazer uma importação que fiz errado e importar o
> arquivo corrigido, antes de o resultado ser comunicado ao solicitante.

- Cada importação confirmada vira uma **execução** (`EXE-AAAA-NNNN`), com
  arquivo original guardado, usuário, data/hora e resumo.
- **"Desfazer importação"** (motivo obrigatório): as linhas voltam para
  `em_processamento`, e a execução fica **estornada**, sem ser apagada.
  Depois, a operação pode importar o arquivo corrigido.
- Só a **última execução** do lote pode ser desfeita, e só enquanto ela está
  **em conferência**.
- **"Fechar lote"** (manual) torna o resultado definitivo. Às **23h59
  (horário de Brasília)**, o sistema fecha automaticamente tudo o que estiver
  em conferência.
- **E-mails de retorno só saem no fechamento.** Até lá, o solicitante vê as
  linhas com o selo **"em conferência"**.
- Processamento **na tela** segue a mesma regra: gera uma execução em
  conferência, que pode ser desfeita até o fechamento.

**US11: Notificações**

> Como admin, quero cadastrar quem recebe cada tipo de e-mail.

- Eventos:
  - solicitação enviada;
  - inativada;
  - concluída;
  - linha não realizada.
- Para cada evento, uma lista de e-mails e um switch de ativo.

**US12: Cadastro de produtos (só admin)**

> Como admin, quero manter o cadastro de produtos por importação em massa ou
> por cadastro e edição individual.

- **Importação em massa (CSV):**
  - o importador normaliza os formatos do ERP: `R$ 1.447,00`, `R$ -`, `-`,
    `S/N` e cp1252;
  - faz upsert por código de produto: código novo é inserido, código existente
    é atualizado;
  - a prévia mostra o resumo **antes** de gravar: novos, alterados (com as
    colunas que mudam), sem alteração e com erro. Tem **Descartar arquivo** e
    **Confirmar**.
- **Cadastro individual:** botão "Novo produto" abre um formulário com todos os
  campos da tabela, agrupados em seções (Identificação, Classificação, Preços e
  custos, Fiscal, Comercial).
  - Obrigatórios: código, descrição e situação.
  - Código único: se já existir, o formulário oferece "editar o existente".
- **Edição individual:** clicar no produto abre o mesmo formulário preenchido.
  O código não é editável, porque é a chave.
- **Sem exclusão:** para tirar um produto de uso, mude a situação para
  **INATIVO**. Produto inativo não aparece na busca do modal de itens, a não
  ser com o aviso da US04.
- **Auditoria:** toda inclusão ou alteração, individual ou em massa, vai para o
  histórico, com os valores antes e depois.
- Alterar o CMV **não muda** linhas já incluídas em solicitações, porque elas
  guardam o CMV do momento da inclusão.
- Lista de produtos: busca por código, descrição, EAN ou fornecedor; filtros
  por situação, conservação, fornecedor e comprador; paginada (25); exportar
  CSV.

### A6. Regras de negócio

**Status da linha**

```
pendente ──► em_processamento ──► transferido
   ▲              │          ├──► transferido_parcial  (0 < exec < solic; motivo obrigatório)
   └── lote ──────┘          └──► nao_realizado        (exec = 0; motivo obrigatório)
      cancelado
```

- A linha também pode ir de `pendente` direto para um status final, quando é
  processada na tela.
- Todo status final nasce **em conferência**, porque fica ligado a uma
  `execucao` com status `em_conferencia`. Só vira **definitivo** quando a
  execução é **fechada**. Se a execução for **estornada**, a linha volta para
  `em_processamento` (se tem lote) ou `pendente` (se não tem).
- **Parcial fecha a linha.** Se ainda precisar do saldo, o solicitante abre uma
  nova solicitação.

**Status da solicitação** (calculado por trigger)

| Status | Regra |
|---|---|
| `rascunho` | Ainda não enviada. Invisível para a operação. |
| `enviada` | Enviada, todas as linhas `pendente`. |
| `em_execucao` | Alguma linha em processamento ou final, e ainda há linhas não finais **ou em conferência**. |
| `concluida` | Todas as linhas finais **e fechadas**, e todas `transferido`. |
| `concluida_com_pendencias` | Todas as linhas finais **e fechadas**, e alguma parcial ou não realizada. |
| `inativa` | Inativada, com motivo. |

- **Dias em aberto** = hoje − `enviada_em` (só para `enviada` e
  `em_execucao`). Chip âmbar a partir de 3 dias, vermelho a partir de 7.

**Motor de lotes**

1. Candidatas: linhas `pendente` sem lote, de solicitações `enviada` ou
   `em_execucao`, na origem → destino escolhida e passando nos filtros.
2. Linha **sem CMV** (null ou 0): fica fora, com aviso "processar
   manualmente".
3. Ordem: `enviada_em` asc → `numero` asc → `linha` asc (mais antigas
   primeiro).
4. **First-fit:** cada linha entra no primeiro lote em que cabe
   (`valor_total + valor ≤ teto`). Se não couber em nenhum, abre um lote novo.
5. Uma linha **nunca é dividida**. Linha que sozinha passa do teto vai para um
   lote próprio, com aviso.
6. Gera **todos** os lotes necessários.

**Execução, conferência e fechamento**

```
registrar_execucao ──► execucao EM_CONFERENCIA ──┬─► FECHADA   (manual "Fechar lote" ou automático 23h59)
                                                 └─► ESTORNADA (desfazer, motivo obrigatório; linhas voltam)
```

1. Pode desfazer: só a **última** execução `em_conferencia` de cada lote.
   Execuções feitas na tela, sem lote, podem ser desfeitas individualmente.
2. Fechamento: grava `fechada_em` e `concluida_em` das solicitações que
   terminaram, e **enfileira os e-mails de retorno**.
3. Nada é apagado. Execuções estornadas e arquivos ficam para auditoria.
4. Estado do lote: `aberto` (exportado, aguardando retorno) → `importado`
   (todas as linhas com resultado, em conferência) → `fechado`. O lote também
   pode ir para `cancelado`, mas só a partir de `aberto`.
   - Desfazer uma importação volta o lote para `aberto`.

### A7. Requisitos não funcionais

- **Segurança:**
  - RLS em todas as tabelas, com GRANT explícito;
  - **nenhum insert ou update direto pelo front**: toda escrita passa por RPC
    `security definer`, que valida o perfil;
  - o domínio é validado no banco.
- **Auditoria:** a tabela `historico` é gravada por trigger e nunca é editada
  pela aplicação.
- **Integridade:** as regras ficam em constraints, triggers e RPCs. O front
  apenas reflete.
- **Performance:**
  - listas paginadas (25 por página);
  - índices em `status`, `criado_por`, `(origem_cd, destino_cd, status)` e
    `lote_id`;
  - importações em lotes de 500 linhas via RPC.
- **LGPD:** só dados de usuário corporativo (nome e e-mail). Nenhum dado de
  paciente.
- **UX:** pt-BR, números em pt-BR com `tabular-nums`, responsivo (no celular a
  tabela vira cards), contraste AA, modo claro e escuro.
- **Qualidade:**
  - testes unitários (vitest) para a lógica pura: motor de lotes, parsers de
    CSV e Excel, normalizadores;
  - testes SQL para as regras do banco.

---

## Parte B: Arquitetura e fluxo de trabalho

### B1. Stack

- **Front:** o template do Lovable (Vite + React + TypeScript + Tailwind +
  shadcn/ui + React Router + TanStack Query), mais `papaparse`, `xlsx`
  (SheetJS), `cmdk`, `date-fns`, `zod`, `react-hook-form` e `sonner`.
- **Back:** **Lovable Cloud** (Supabase gerenciado): Postgres + Auth + Edge
  Functions + Secrets.
- Não existe acesso direto ao banco de produção (sem service role, sem connection
  string, sem `COPY`). Tudo passa por migrations e RPCs.

### B2. Fluxo local: VS Code + Claude Code

```
            ┌─────────────── local (VS Code + Claude Code) ───────────────┐
 git clone →│ código + supabase/migrations + supabase/functions            │
            │ supabase start (Docker) → banco LOCAL para dev e testes      │
            │ npm run dev → front apontando para o Supabase local          │
            └───────────────┬──────────────────────────────────────────────┘
                            │ git push (main)
                            ▼
                     GitHub ⇄ Lovable (sync)
                            │ 1 prompt por bloco de migrations / functions
                            ▼
                     Lovable Cloud (produção)
```

1. **Banco local com Docker:** `npx supabase start` sobe Postgres, Auth e
   Studio na sua máquina. `npx supabase db reset` aplica todas as migrations do
   zero. É ali que o Claude Code testa as regras, **sem gastar crédito**.
2. **Tipos:** `npx supabase gen types typescript --local > src/integrations/supabase/types.ts`.
   Como as migrations são as mesmas, os tipos batem com o Cloud.
3. **Front local:** `.env.local` com a URL e a anon key do Supabase local, que o
   `supabase start` mostra. **Nunca commitar.**
4. **Publicar no Cloud:** depois do push, abra o Lovable e envie **um prompt
   por bloco** (veja B3). O Lovable aplica as migrations pendentes e faz o
   deploy das Edge Functions.
5. **SQL editor do Cloud** (Database → Manage → SQL editor): **só para
   consultas**. O que roda ali não vira migration e quebra o histórico.

> Se a máquina corporativa **não permitir Docker**, pule o banco local. Nesse
> caso, cada bloco de migrations é testado direto no Cloud, depois do prompt de
> aplicação, e os tipos são atualizados pelo próprio Lovable. Agrupe mais
> migrations por bloco para economizar créditos.

### B3. Prompts padrão para o Lovable

**Setup** (uma vez, no workspace corporativo, com Cloud ativado):

```
Crie apenas o esqueleto mínimo: React + Vite + TypeScript + Tailwind + shadcn/ui, uma página com o texto "Projeto em configuração". Não crie outras páginas, componentes, autenticação, tabelas nem dados. Mantenha a menor alteração possível.
```

**Aplicar migrations e funções** (depois de cada push):

```
Sincronize com o GitHub e aplique no Lovable Cloud, sem alterar o conteúdo, todas as migrations pendentes em supabase/migrations e faça o deploy das edge functions em supabase/functions. Não altere nenhum outro arquivo, não crie telas e não gere código novo. Ao final, liste o que foi aplicado.
```

### B4. Estrutura do repo (alvo)

```
supabase/
  migrations/        0001_base.sql, 0002_solicitacoes.sql, ...
  functions/
    enviar-email/    index.ts
  tests/             *.sql (testes das regras)
  seed.sql           CDs + usuários de teste (só local)
src/
  integrations/supabase/  client.ts, types.ts   (gerados; usados só pela infraestrutura)
  dominio/            tipos + regras puras (motor-de-lotes, validacoes, constantes, formatos) + testes
  infraestrutura/
    repositorios/     única camada que chama o Supabase
    arquivos/         csv-de-linhas, excel-do-lote, normalizar-produto (+ testes)
  aplicacao/hooks/    TanStack Query
  interface/
    componentes/ui/ (shadcn)  layout/ (sidebar, header)  comum/ (badge-status, progresso, dias-em-aberto, estado-vazio, skeletons)
    paginas/          auth/ solicitacoes/ operacao/ admin/
  rotas/              guarda por perfil
(Detalhes e regras de cada camada na B5.)
CLAUDE.md  style.md  PRD_SOLICITACOES_TRANSFERENCIA.md
```

### B5. Padrões de arquitetura e código (obrigatórios)

> Valem para **todo** o backend (SQL, RPCs e Edge Functions) e para a camada de
> acesso a dados do front. Todo PR e todo commit do Claude Code segue estas
> regras. Copiar um resumo para o `CLAUDE.md`.

#### B5.1 Nomes semânticos

- **Português, sem abreviações.** `quantidade_solicitada`, e não `qtd_sol`;
  `calcularValorDaLinha`, e não `calcVal`. Exceções já consagradas no negócio:
  `cd`, `cmv`, `ean`, `ncm`, `uf`, `sku`.
- **Funções e métodos:** verbo + objeto (`enviar_solicitacao`,
  `validar_linha_da_solicitacao`, `montarLotesPorTeto`).
- **Booleanos:** prefixo de pergunta (`esta_ativo`, `pode_editar`,
  `possui_cmv`, `excedeTeto`).
- **Coleções no plural** (`linhasPendentes`, `lotesGerados`), item no singular
  (`linha`, `lote`).
- **Sem números mágicos:** constantes nomeadas e centralizadas
  (`LIMITE_DE_LINHAS_POR_SOLICITACAO = 30`, `TAMANHO_DO_LOTE_DE_IMPORTACAO = 500`,
  `DIAS_PARA_ALERTA_AMBAR = 3`). No SQL, uma função `constantes_do_sistema()` ou
  uma tabela de configuração.
- **Mensagens de erro de negócio** com código e texto:
  `SOL_LIMITE_LINHAS: "A solicitação já tem 30 linhas."`. O front exibe o texto
  e trata pelo código.
- Convenções:
  - **SQL:** `snake_case`;
  - **TS:** variáveis e funções em `camelCase`, tipos e componentes em
    `PascalCase`, constantes em `UPPER_SNAKE_CASE`;
  - **arquivos:** `kebab-case`.

#### B5.2 Responsabilidades no banco (Postgres / RPC)

Cada RPC pública é um **orquestrador fino**, que chama funções internas com uma
responsabilidade cada:

```
enviar_solicitacao(id)                         ← RPC pública (API)
  ├─ exigir_perfil(array['planejamento','comercial','admin'])   ← autorização
  ├─ exigir_dono_ou_planejamento(id)                            ← autorização
  ├─ validar_solicitacao_pode_ser_enviada(id)                    ← regra de negócio
  ├─ marcar_solicitacao_como_enviada(id)                         ← persistência
  └─ enfileirar_email('solicitacao_enviada', id)                 ← efeito colateral
```

- **Camadas por prefixo:**
  - `exigir_*`: autorização;
  - `validar_*`: regras, com `raise exception`;
  - `calcular_*`: puras, sem escrita;
  - `marcar_*`, `gravar_*`: persistência;
  - `enfileirar_*`: efeitos colaterais.
- **Somente as RPCs públicas** recebem `grant execute` para `authenticated`. As
  funções internas ficam com `revoke all ... from public`.
- **Uma regra em um lugar só.** Exemplo: "a linha pode ser editada?" existe
  apenas em `calcular_linha_pode_ser_editada(item)`, e a usam tanto o trigger
  quanto a RPC e a view que o front lê.
- **Triggers só para invariantes** (limite de linhas, recálculo de status,
  auditoria). Regras de fluxo ficam nas RPCs.
- **Migrations temáticas:** um arquivo por assunto, com cabeçalho explicando o
  objetivo.

#### B5.3 Edge Functions (SOLID)

```
supabase/functions/enviar-email/
  index.ts                      ← só recebe o HTTP, valida a entrada e chama o caso de uso
  caso-de-uso/enviar-email-da-fila.ts   ← regra: lê a fila, monta, envia, marca o status
  dominio/email.ts              ← tipos (Email, EventoDeNotificacao)
  portas/provedor-de-email.ts   ← interface ProvedorDeEmail { enviar(email): Promise<Resultado> }
  adaptadores/provedor-resend.ts  ← implementação concreta
  adaptadores/provedor-smtp.ts    ← implementação alternativa
  adaptadores/repositorio-fila-email.ts  ← acesso à tabela fila_email
  templates/                    ← um template por evento
```

- **S (responsabilidade única):** handler HTTP, caso de uso, template e acesso a
  dados ficam separados.
- **O (aberto/fechado):** um evento novo = um template novo registrado num mapa,
  sem mexer no caso de uso.
- **L (substituição):** qualquer `ProvedorDeEmail` funciona no lugar do outro.
  Trocar Resend por SMTP é só configuração.
- **I (segregação de interfaces):** interfaces pequenas
  (`ProvedorDeEmail`, `RepositorioFilaEmail`), sem uma "classe Deus".
- **D (inversão de dependência):** o caso de uso recebe as dependências por
  parâmetro e nunca instancia o Resend diretamente. Isso permite testar com
  um provedor falso.

#### B5.4 Front: camadas de acesso a dados

```
src/
  dominio/          ← tipos e regras puras (sem React, sem Supabase)
    solicitacao.ts, linha.ts, lote.ts, constantes.ts
    motor-de-lotes.ts, validacoes.ts          (+ testes)
  infraestrutura/
    supabase/cliente.ts
    repositorios/   ← única camada que chama o Supabase
      repositorio-solicitacoes.ts   (criar, salvarLinhas, enviar, inativar, listar...)
      repositorio-operacao.ts       (simularLotes, criarLotes, registrarExecucao...)
      repositorio-produtos.ts, repositorio-usuarios.ts
    arquivos/       ← parsers e geradores de CSV e Excel (+ testes)
  aplicacao/
    hooks/          ← TanStack Query: useSolicitacoes, useEnviarSolicitacao... (chamam repositórios)
  interface/
    componentes/, paginas/   ← só UI: recebem dados e callbacks
```

- **Componente nunca chama `supabase.from()` ou `rpc()` direto.** Ele usa um
  hook, que usa um repositório.
- **Repositórios convertem** o formato do banco (`snake_case`) para tipos de
  domínio (`camelCase`) e **traduzem erros** (`SOL_LIMITE_LINHAS`) em erros
  tipados.
- **Domínio puro e testável:** motor de lotes, validações de linha, cálculo de
  status para exibição, normalizadores. Nada disso depende de React ou Supabase.
- **Validação de entrada com `zod`** nos formulários e nos parsers. O banco
  revalida tudo, porque é a fonte da verdade.
- **Arquivos pequenos e funções curtas:** uma função faz uma coisa. Se precisa
  de "e" para descrever, divida.

#### B5.5 Checklist de revisão (para cada task)

- [ ] Nomes semânticos, sem abreviações e sem números mágicos.
- [ ] RPC pública fina, delegando para funções `exigir_`, `validar_`,
      `calcular_`, `marcar_`.
- [ ] Nenhuma regra duplicada entre SQL, TS e UI.
- [ ] Componente sem acesso direto ao Supabase.
- [ ] Dependências injetadas nas Edge Functions.
- [ ] Testes da lógica nova (SQL e/ou vitest) passando.

### B6. Estratégia de upload de arquivos (Lovable Cloud)

No Lovable Cloud **não há acesso direto ao banco** (sem `COPY`, sem connection
string). Então todo upload segue o mesmo padrão:

> **Ler e validar no navegador (Web Worker) → enviar em lotes por RPC → o
> banco revalida tudo e grava em transação. Quando houver auditoria, guardar o
> arquivo original no Storage.**

| Arquivo | Volume típico | Fluxo | Guarda o original? |
|---|---|---|---|
| **CSV de linhas da solicitação** | até 30 linhas | Papa Parse no thread principal → prévia → `salvar_itens` (1 chamada) | Não (o histórico já registra as linhas) |
| **Excel do lote (retorno da operação)** | dezenas a centenas de linhas | SheetJS → prévia → **upload do arquivo para o Storage** → `registrar_execucao` com o caminho (1 chamada, transação única) | **Sim**, por execução (auditoria e desfazer) |
| **CSV de produtos (admin)** | milhares de linhas | **Web Worker**: Papa Parse em streaming + `normalizar-produto` → prévia com contagem e erros → `upsert_produtos` em lotes de 500, com barra de progresso | **Sim** (auditoria da carga) |

**Regras**

1. **Parse e validação no front, revalidação no banco.** O front dá a prévia
   rápida. O banco é a fonte da verdade e rejeita o que for inválido.
2. **Web Worker** para qualquer arquivo com mais de cerca de 1.000 linhas, para
   a tela não travar.
3. **Lotes de 500 linhas** por RPC (`TAMANHO_DO_LOTE_DE_IMPORTACAO`). O
   payload fica pequeno e longe do limite de tempo por chamada (statement
   timeout).
4. **Idempotência:**
   - o upsert de produtos usa o código do produto como chave, então reenviar
     um lote não duplica;
   - `registrar_execucao` rejeita linhas que já estão em outra execução em
     conferência.
5. **Limites:** tamanho máximo de 10 MB por arquivo; `.csv` (`;`, UTF-8 ou
   cp1252, detectados automaticamente) e `.xlsx`. Fora disso, erro amigável
   antes de qualquer processamento.
6. **Storage:** bucket privado `arquivos-importacao`, sem URL pública, download
   por URL assinada. Ordem do upload: **primeiro o arquivo, depois a RPC**. Se
   a RPC falhar, o arquivo vira órfão e é limpo depois (caminho com
   `execucao_id` gerado no front). Melhoria futura: um job de limpeza.
7. **Codificação e formatos brasileiros** ficam centralizados em
   `infraestrutura/arquivos/` (com testes):
   - `R$ 1.447,00` → `1447.00`;
   - `R$ -` e `-` → null;
   - `S/N` → boolean;
   - datas `DD/MM/AAAA`.
8. **Escalabilidade:** se um dia o volume for de centenas de milhares de
   linhas (ex.: base de vendas), o caminho é o arquivo no Storage + **Edge
   Function** processando em streaming e inserindo em lotes, com uma tabela de
   jobs de importação. **Não é necessário na v1.**

> **Primeira coisa da T0:** conferir a estrutura que o Lovable gerou (pasta
> `supabase/`, cliente em `src/integrations/supabase/`, roteador). Se o
> template for diferente do descrito aqui, por exemplo TanStack Start, adapte
> este plano **antes** de seguir, e registre a adaptação no `CLAUDE.md`.

---

## Parte C: Modelo de dados

Tudo em `public`, com **RLS ligado** e **GRANT explícito**. Nomes em `snake_case`
minúsculo.

### C1. Enums

```sql
create type perfil_usuario     as enum ('planejamento','operacao','comercial','admin');
create type status_solicitacao as enum ('rascunho','enviada','em_execucao','concluida','concluida_com_pendencias','inativa');
create type status_item        as enum ('pendente','em_processamento','transferido','transferido_parcial','nao_realizado');
create type status_lote        as enum ('aberto','importado','fechado','cancelado');
create type status_execucao    as enum ('em_conferencia','fechada','estornada');
create type origem_execucao    as enum ('excel','tela');
```

### C2. Tabelas

**`produto`** (recriar no Cloud com a migration da tabela já desenhada, **mais
a coluna `comprador text`**). `laboratorio` = fornecedor. Tributação exibida =
`tributacao`.

**`usuario`**: `id uuid pk → auth.users`, `nome`, `email unique`,
`perfil perfil_usuario null`, `ativo bool default true`, `created_at`, `updated_at`.
Criada por trigger `after insert on auth.users`. Um trigger `before insert`
valida o domínio contra `config_app.dominios_permitidos` e dá exceção quando o
domínio não é permitido.

**`cd`**: `codigo text pk`, `sigla text unique`, `nome`, `uf char(2)`, `ativo bool`.

**`solicitacao`**

| coluna | tipo / regra |
|---|---|
| `id` | uuid pk `gen_random_uuid()` |
| `numero` | text unique, `SOL-AAAA-NNNN` (sequence por ano + trigger) |
| `titulo` | text not null |
| `observacao` | text |
| `status` | status_solicitacao default `rascunho` (calculado) |
| `criado_por` | uuid → usuario |
| `created_at`, `updated_at`, `enviada_em`, `concluida_em` | timestamptz |
| `inativada_em`, `inativada_por`, `motivo_inativacao` | check: motivo not null se status = inativa |

**`solicitacao_item`**

| coluna | tipo / regra |
|---|---|
| `id` | uuid pk (chave do Excel) |
| `solicitacao_id` | → solicitacao |
| `linha` | smallint 1..30 |
| `produto` | integer → produto |
| `origem_cd`, `destino_cd` | → cd; check `origem_cd <> destino_cd` |
| `qtd_solicitada` | integer > 0 |
| `cmv_unitario` | numeric(14,2), **snapshot** do CMV na inclusão |
| `qtd_executada` | integer null; check `0 ≤ qtd_executada ≤ qtd_solicitada` |
| `status` | status_item default `pendente` |
| `motivo` | text; obrigatório se parcial ou não realizado (check) |
| `executado_em` | date |
| `executado_por` | → usuario |
| `lote_id` | → lote null |
| `execucao_id` | → execucao null; a execução que deu o status final atual |
| `created_at`, `updated_at` | |

- `unique (solicitacao_id, produto, origem_cd, destino_cd)`.
- Trigger: **máximo de 30 linhas**.
- Trigger: o solicitante só altera a linha se `status = 'pendente'` e
  `lote_id is null`.
- Trigger `after insert/update`: `recalcular_status_solicitacao()`.

**`lote`**: `id`, `numero` (`LOT-AAAA-NNNN`), `origem_cd`, `destino_cd`,
`filtros jsonb`, `teto_valor`, `valor_total`, `qtd_linhas`,
`status status_lote default 'aberto'`, `criado_por`, `created_at`, `fechado_em`.

**`execucao`** (cada confirmação de resultado, por Excel ou pela tela):
`id`, `numero` (`EXE-AAAA-NNNN`), `lote_id` null, `origem origem_execucao`,
`status status_execucao default 'em_conferencia'`, `arquivo_nome`,
`arquivo_caminho` (Storage), `qtd_linhas`, `resumo jsonb` (contagem por
status), `criado_por`, `created_at`, `fechada_em`, `fechada_por` (null quando
o fechamento é automático), `estornada_em`, `estornada_por`,
`motivo_estorno` (check: obrigatório se estornada).

**Storage:** bucket **privado** `arquivos-importacao`, com caminhos
`execucoes/{AAAA}/{MM}/{execucao_id}.xlsx` e `produtos/{AAAA}/{MM}/{timestamp}.csv`.
- Policies: upload e leitura para operação e admin em `execucoes/`; só admin
  em `produtos/`.
- Nada é público. Download por URL assinada de curta duração.

**`historico`**: `id bigserial`, `tabela`, `registro_id uuid`, `acao`,
`antes jsonb`, `depois jsonb`, `usuario_id`, `created_at`. Gravado por trigger
genérico em `solicitacao`, `solicitacao_item`, `lote`, **`produto`** e
**`usuario`** (mudança de perfil e de ativo).

**`config_notificacao`**: `evento text pk` (`solicitacao_enviada`,
`solicitacao_inativada`, `solicitacao_concluida`, `linha_nao_realizada`),
`emails text[]`, `ativo bool`.

**`config_app`** (linha única): `dominios_permitidos text[]` default `{'4bio.com.br'}`,
`emails_admin_iniciais text[]` (bootstrap do primeiro admin; ⚠️ informar o
e-mail na T1).

**Trigger de criação do usuário:** se o e-mail estiver em
`emails_admin_iniciais`, o `usuario` nasce com `perfil = 'admin'`.

**Trigger de proteção de admins** (`before update` em `usuario`):

- bloqueia que o próprio usuário altere o seu `perfil` ou `ativo`;
- bloqueia qualquer alteração que deixe **zero** admins ativos.

A regra fica no banco, então nenhuma tela ou chamada consegue burlar.

**`fila_email`**: `id`, `evento`, `destinatarios text[]`, `payload jsonb`,
`status` (`pendente`, `enviado`, `erro`), `tentativas`, `erro`, `created_at`, `enviado_em`.

### C3. Funções auxiliares e RLS

- `perfil_atual()`: `security definer stable`, lê o perfil de `auth.uid()`
  (null se inativo).
- **Leitura:**
  - `solicitacao` e itens: planejamento, operação e admin veem tudo, exceto
    rascunho de outro usuário (a operação nunca vê rascunho). Comercial vê só
    `criado_por = auth.uid()`. Sem perfil, não vê nada.
  - `produto` e `cd`: qualquer usuário com perfil.
  - `usuario`: o próprio registro, e todos para o admin.
  - `config_*`, `fila_email`: só admin.
- **Escrita:** só via RPC. Nenhuma policy de insert, update ou delete para
  `authenticated`.

---

## Parte D: RPCs (security definer)

Todas validam o perfil, gravam no histórico e lançam exceções com mensagens em
português, que o front mostra no toast.

| RPC | Perfis | Função |
|---|---|---|
| `criar_solicitacao(titulo, observacao)` | plan, com, admin | Cria o rascunho e devolve `{id, numero}`. |
| `salvar_itens(solicitacao_id, itens jsonb)` | dono · plan · admin | Upsert com todas as validações e snapshot do CMV. Devolve os erros por linha. |
| `remover_item(item_id)` | idem | Só linha `pendente` sem lote. |
| `enviar_solicitacao(id)` | idem | Exige pelo menos 1 linha. Muda para `enviada` e grava o e-mail na `fila_email`. |
| `inativar_solicitacao(id, motivo)` | idem | Motivo obrigatório. Bloqueia se houver linha em processamento ou final. Gera e-mail. |
| `simular_lotes(origem, destino, filtros, teto)` | oper, admin | Não grava. Devolve lotes e avisos. |
| `criar_lotes(origem, destino, filtros, teto)` | oper, admin | Recalcula com `for update skip locked`, cria os lotes e coloca as linhas em processamento. |
| `cancelar_lote(lote_id)` | oper, admin | Só lote `aberto` e sem execução em conferência. As linhas voltam a `pendente`. |
| `registrar_execucao(origem, lote_id, arquivo_nome, arquivo_caminho, itens jsonb)` | oper, admin | `itens = [{item_id, qtd_executada, motivo, executado_em}]`. Valida tudo e grava tudo ou nada. Cria a `execucao` em conferência e liga as linhas a ela. Marca o lote como `importado` quando todas as linhas têm resultado. **Não envia e-mail.** |
| `desfazer_execucao(execucao_id, motivo)` | oper, admin | Só `em_conferencia`, e só a última do lote. As linhas voltam (lote → `em_processamento`; sem lote → `pendente`), com os campos de resultado limpos. Execução vira `estornada`; lote volta a `aberto`. |
| `fechar_lote(lote_id)` | oper, admin | Fecha as execuções em conferência do lote e o lote. Grava `concluida_em` e enfileira os e-mails de retorno. |
| `fechar_execucoes_pendentes()` | job (service role) | Roda às 23h59 de Brasília: fecha tudo o que está `em_conferencia`, aplicando as mesmas regras do `fechar_lote`. |
| `simular_importacao_produtos(itens jsonb)` | admin | Não grava. Devolve, por linha: novo, alterado (com as colunas que mudam), sem alteração ou erro. Alimenta a prévia. |
| `upsert_produtos(itens jsonb)` | admin | Carga em lotes de 500 linhas. |
| `salvar_produto(produto jsonb, eh_novo boolean)` | admin | Cadastro ou edição individual. Valida obrigatórios e unicidade do código; o código não pode ser alterado. |
| `definir_perfil(usuario_id, perfil)` | admin | Inclui promover a admin. Respeita as travas (sem autorrebaixamento, pelo menos 1 admin ativo). Se o novo perfil for admin, enfileira e-mail para os outros admins. |
| `definir_ativo(usuario_id, ativo)` | admin | Mesmas travas. |
| `salvar_config_notificacao(evento, emails, ativo)` | admin | Configuração de e-mails. |

**E-mail:**

1. A RPC grava na `fila_email`.
2. Para os eventos disparados por um usuário (envio, inativação, fechamento
   manual), o front chama a Edge Function `enviar-email` logo depois da RPC,
   passando o `id` da fila, para o e-mail sair na hora.
3. **Um job agendado a cada 5 minutos** processa o que estiver `pendente` ou
   com `erro` (até 3 tentativas). Isso cobre o fechamento automático das
   23h59, que não tem front envolvido, e qualquer falha do passo 2.
4. A função lê a fila (com a service role, disponível dentro do Cloud), envia
   pelo provedor e marca como `enviado` ou `erro`.
5. Tela do admin: lista de e-mails com erro e botão **"Reenviar"**.

O provedor (Resend ou SMTP corporativo) tem a chave guardada em **Secrets** no
Lovable.

**Jobs agendados** (Lovable Cloud → Database → Manage → **Jobs**):
- `fechar_execucoes_pendentes()`, diariamente às 23h59 (America/Sao_Paulo);
- processamento da fila de e-mail, a cada 5 minutos.

> ⚠️ Conferir na T0 se os Jobs do Cloud aceitam esse agendamento. **Plano
> B:** a tela da operação chama `fechar_execucoes_pendentes()` ao carregar,
> fechando o que for de dias anteriores, e o front dispara o envio da fila.

---

## Parte E: Telas

> Design: seguir o `style.md` (verde). Componentes no estilo do RequestHub, com
> as melhorias da Parte F.

| Rota | Perfis | Conteúdo |
|---|---|---|
| `/login` (com abas Entrar / Criar conta), `/esqueci-senha` | público | Layout dividido em dois painéis, no modelo do RequestHub (veja "Tela de login"). Domínio validado. |
| `/aguardando` | sem perfil | "Seu acesso será liberado por um administrador". |
| `/` (Início) | plan, com, admin | Olá + **Nova solicitação** · KPIs (abertas, em execução, concluídas em 30d, mais antiga) · abas de status · busca · tabela com progresso e dias em aberto · Sheet de detalhe ao clicar. |
| `/solicitacoes/nova`, `/solicitacoes/:id` | plan, com, admin | Cabeçalho (nº, título, observação) · tabela de linhas (produto, descrição, fornecedor, comprador, tributação, ❄️, CMV, origem → destino, qtd, valor, status) · rodapé x/30 e valor total · modal **Adicionar itens** (digitar / importar CSV) · Salvar rascunho · Enviar · Inativar · aba Histórico. |
| `/operacao` | oper, admin | KPIs (linhas pendentes, valor pendente, lotes abertos, mais antiga) · abas **Por solicitação** · **Lake** · **Lotes**. |
| `/operacao/lake` | oper, admin | Origem → destino · linhas pendentes · painel **Gerar lotes** (teto + filtros → Simular → cards → Confirmar) · processar na tela. |
| `/operacao/lotes` | oper, admin | Lotes por status (abertos · importados/em conferência · fechados · cancelados) · Exportar Excel · Importar retorno (prévia com **Descartar arquivo** / **Confirmar**) · **Desfazer importação** (motivo) · **Fechar lote** · Cancelar · histórico de execuções do lote, com download do arquivo original. |
| `/admin` | admin | Abas: **Usuários** (perfil, incluindo promover a admin com confirmação; ativo; travas com tooltip explicativo) · Notificações (chips de e-mail) · CDs · **Produtos** (lista com busca e filtros · Novo produto · Editar · Importar CSV com prévia · Exportar) · E-mails com erro · Configurações (domínios, admins iniciais). |

**Tela de login** (mesmo modelo do RequestHub, `app/(auth)/login/page.tsx`, com a paleta verde):

```
┌──────────────────────────────┬──────────────────────────────┐
│ PAINEL ESQUERDO (lg:w-1/2)   │ PAINEL DIREITO (flex-1)      │
│ gradiente verde, texto branco│ fundo --muted (#F5F5F5)      │
│                              │                              │
│ [logo] Nome do sistema       │   ┌──────────────────────┐   │
│ subtítulo                    │   │ Card do formulário   │   │
│                              │   │ [Entrar|Criar conta] │   │
│ Título grande (2–3 linhas,   │   │ e-mail / senha 👁    │   │
│ 1 trecho em destaque lima)   │   │ [   Entrar   ]       │   │
│ Frase de apoio               │   │ Esqueci a senha      │   │
│                              │   └──────────────────────┘   │
│ [Solicitar][Executar][Rastrear]   (3 mini-cards vidro)  │                              │
└──────────────────────────────┴──────────────────────────────┘
```

- **Estrutura:** `h-screen flex overflow-hidden`. O painel esquerdo é
  `hidden lg:flex lg:w-1/2 flex-col justify-between p-12`; o direito é
  `flex-1 flex items-center justify-center p-8 bg-muted`.
- **Painel esquerdo, de cima para baixo:**
  - **topo:** logo (quadrado `rounded-lg` em `--brand-accent` com o ícone em
    `--brand-primary-dark`) + nome do sistema `text-xl font-bold` + subtítulo
    "Solicitações de Transferência" em `text-white/70`;
  - **meio:** título `text-4xl font-bold` com um trecho em `--brand-accent`
    (ex.: "Transferências entre CDs / **rastreadas do pedido à execução**") e
    uma frase de apoio `text-lg text-white/80 max-w-sm`;
  - **base:** grid de 3 mini-cards em efeito vidro
    (`bg-white/10 backdrop-blur rounded-xl p-4`): **Solicitar**,
    **Executar** e **Rastrear**, com ícones **lucide** (`ClipboardList`,
    `Truck`, `BarChart3`). Usar ícones lucide no lugar dos emojis do
    RequestHub, porque é mais moderno e consistente.
- **Fundo do painel esquerdo:**
  `linear-gradient(135deg, var(--brand-primary-dark) 0%, var(--brand-primary) 60%, #6E9A52 100%)`,
  mais círculos decorativos com contorno branco a 10% de opacidade, como no
  RequestHub.
- **Card do formulário:**
  - `bg-card rounded-2xl shadow-xl border p-8 w-full max-w-md`;
  - título "Bem-vindo" em `--brand-primary-dark` e descrição em
    `muted-foreground`, centralizados;
  - **Tabs "Entrar | Criar conta"** em largura total;
  - campos com label acima, senha com botão de mostrar e ocultar, erro
    embaixo do campo em `text-destructive text-xs`;
  - botão principal `w-full h-10` com spinner durante o envio;
  - link "Esqueci minha senha".
  - **Criar conta:** nome, e-mail (dica "use seu e-mail corporativo
    @4bio.com.br"), senha e confirmação. Ao enviar, mostra o aviso
    "Enviamos um link de confirmação para seu e-mail".
- **Mobile (`< lg`):** o painel esquerdo some, e aparece o logo pequeno + nome
  acima do card.
- **Diferenças em relação ao RequestHub:**
  - só tokens, sem hex no `style`;
  - ícones lucide no lugar de emojis;
  - foco visível com anel verde;
  - `autoComplete` correto (`email`, `current-password`, `new-password`);
  - erro de login genérico ("E-mail ou senha inválidos"), sem dizer qual dos
    dois está errado.

**Modal "Adicionar itens"** (o fluxo mais usado):

1. Código do produto: Enter ou sair do campo busca o produto e mostra um card.
2. Origem e destino: combobox por sigla ou código.
3. Quantidade.
4. Enter grava a linha, limpa os campos e volta ao código. Contador x/30
   visível.

---

## Parte F: Design (base RequestHub, com melhorias)

**Aproveitar do RequestHub:**

- sidebar recolhível (logo no topo, avatar no rodapé);
- header `h-14`;
- cards de entrada com faixa em gradiente;
- modal com seções de cabeçalho tingido;
- números de solicitação em fonte mono;
- tela de sucesso com o número grande para copiar.

**Melhorias:**

1. Só **tokens** (`bg-primary`, `text-muted-foreground`...), nunca hex em
   `style={{}}`.
2. **Badges de status suaves:** fundo em 10–15% da cor + texto forte + ponto
   colorido. Cores:
   - rascunho: cinza;
   - enviada: azul-acinzentado;
   - em execução: âmbar;
   - concluída: verde;
   - com pendências: laranja;
   - inativa: cinza;
   - não realizado: vermelho.
3. **Barra de progresso** (linhas finais / total) e **chip de dias em aberto**.
4. **Sheet lateral** para o detalhe; a página inteira fica para edição.
5. **Skeletons** e **estados vazios** com uma ação.
6. **Toasts** (sonner) com a mensagem da RPC.
7. Tabelas com cabeçalho sticky, números à direita com `tabular-nums` e hover
   suave.
8. **Combobox com busca** (cmdk) para produto e CD.
9. Microinterações: hover em cards com `shadow-md -translate-y-0.5` e foco com
   anel verde.
10. Responsivo: no celular, as tabelas viram cards.

---

## Parte G: Tasks

> **Regras para todas as tasks:**
> - Uma task = um ou mais commits pequenos e push na `main`. Nunca force-push.
> - Migration nova = arquivo novo. Nunca editar uma migration já aplicada.
> - Depois de cada migration: `supabase db reset` local + testes SQL + `gen types --local`.
> - Lógica pura em `src/dominio` ou `src/infraestrutura/arquivos` **com teste** (vitest), seguindo a B5.
> - **Publicar no Cloud só nos marcos 🚀**, com o prompt padrão (B3), para
>   economizar créditos.

### 🧱 Bloco 1: Fundação (Dia 1, manhã)

**T0: Setup do projeto**
- No Lovable corporativo: projeto novo com o prompt de setup → **Enable Cloud**
  → conectar o GitHub.
- `git clone`, `npm i`, conferir a estrutura gerada (B4) e adaptar o plano se
  for preciso.
- Criar `CLAUDE.md`:
  - stack fixa;
  - fluxo da Parte B;
  - RLS + grants explícitos;
  - escrita só via RPC;
  - sem Prisma;
  - só `main`;
  - regras de migration;
  - **resumo da B5**: nomes semânticos, camadas, SOLID e checklist de revisão.
- Criar as pastas da B4/B5 (`dominio`, `infraestrutura`, `aplicacao`,
  `interface`) e `src/dominio/constantes.ts`.
- Copiar o `style.md` e este PRD para a raiz.
- `.gitignore`: `*.csv`, `*.xlsx`, `.env*`, `supabase/.temp/`.
- `npx supabase init` (se ainda não existir) + `npx supabase start`.
- Instalar as dependências da B1.
- **Aceite:** `npm run dev` roda apontando para o Supabase local; `supabase db reset` sem erro.

**T1: Migration base** (`0001_base.sql`)
- Enums, `config_app`, `usuario` + triggers de `auth.users` (domínio e criação
  do usuário), `perfil_atual()`, `cd`, `produto` (com `comprador`),
  `historico` + trigger genérico (incluindo `produto` e `usuario`),
  `config_notificacao`, `fila_email`. Bootstrap do admin inicial e trigger de
  proteção de admins. RLS e grants.
- `seed.sql`: CDs e 4 usuários de teste, um por perfil (só local).
- **Aceite (teste SQL):**
  - domínio inválido falha;
  - usuário nasce sem perfil;
  - e-mail de `emails_admin_iniciais` nasce admin;
  - admin não consegue se rebaixar;
  - rebaixar o último admin falha;
  - comercial não lê `config_*`.

**T2: Migration de solicitações** (`0002_solicitacoes.sql`)
- `solicitacao`, `solicitacao_item`, `lote`, sequences de numeração, triggers
  (30 linhas, bloqueio de edição, recálculo de status, auditoria), índices, RLS
  e grants.
- **Aceite (teste SQL):** os 6 status da A6 são alcançados pelo cenário
  esperado; a 31ª linha falha; comercial não lê solicitação de outro usuário.

**T3: RPCs do solicitante e do admin** (`0003_rpc_solicitante.sql`)
- `criar_solicitacao`, `salvar_itens`, `remover_item`, `enviar_solicitacao`,
  `inativar_solicitacao`, `simular_importacao_produtos`, `upsert_produtos`,
  `salvar_produto`, `definir_perfil`, `definir_ativo`,
  `salvar_config_notificacao`.
- **Aceite (teste SQL):** cada bloqueio da US04 e da US06 retorna a mensagem
  correta.

🚀 **Marco 1:** push e prompt "aplicar migrations". Conferir as tabelas no
Cloud (Database).

### 🎨 Bloco 2: Casca do app (Dia 1, tarde)

**T4: Design system e layout**
- Tokens do `style.md`, sidebar (itens por perfil), header e componentes
  comuns (badge de status, progresso, dias em aberto, estado vazio, skeletons,
  combobox).
- Formatadores pt-BR em `src/dominio/formatos.ts`, com teste.
- **Aceite:** navegação muda conforme o perfil; temas claro e escuro ok.

**T5: Autenticação e guardas**
- Tela de login em dois painéis (Parte E, "Tela de login"), com abas Entrar e Criar conta, esqueci a senha, aguardando liberação e guarda de rota por
  perfil (hook `usePerfil`).
- No Cloud (Users → Auth settings): confirmação de e-mail ligada e URL do site.
  Isso é feito na interface e **não gasta créditos**.
- **Aceite:** os 4 usuários de seed caem nas telas certas; usuário sem perfil só
  vê `/aguardando`.

**T6: Admin**
- Abas Usuários, Notificações, CDs, Configurações e **Produtos**: importador
  CSV com `infraestrutura/arquivos/normalizar-produto.ts` (cp1252, `;`, `R$`, `-`, `S/N`) testado →
  prévia → `upsert_produtos` em lotes de 500 com barra de progresso, rodando
  em **Web Worker** e guardando o original no Storage (B6). Inclui a criação
  do bucket `arquivos-importacao` e das policies.
- Aba Produtos também com lista (busca, filtros, paginação), formulário
  **Novo/Editar** em seções e exportação CSV.
- Aba Usuários com promoção a admin (dialog de confirmação) e travas
  explicadas em tooltip.
- **Aceite:**
  - carregar o CSV real de produtos e conferir o total de linhas e o CMV de 5
    itens contra o arquivo;
  - reimportar o mesmo arquivo → prévia mostra "0 alterados";
  - editar o CMV de um produto → aparece no histórico, e as solicitações
    antigas mantêm o CMV anterior;
  - promover um usuário a admin e tentar rebaixar a si mesmo → bloqueado.

### 📝 Bloco 3: Solicitante (Dia 2)

**T7: Início**
- KPIs, abas de status, busca, tabela paginada (25), Sheet de detalhe.
- **Aceite:** comercial só vê as próprias; inativas escondidas por padrão.

**T8: Criar e editar solicitação**
- Cabeçalho, tabela de linhas, modal de itens com busca de produto e fluxo de
  teclado, `infraestrutura/arquivos/csv-de-linhas.ts` (com teste) e prévia, enviar, inativar com motivo,
  histórico.
- **Aceite:** o roteiro da US04 + US05 + US06 completo, com 2 linhas digitadas e
  1 por CSV, até o envio.

**T9: E-mails**
- Edge Function `enviar-email` (template HTML: número, título, linhas, link),
  chamada pelo front depois das RPCs, e a tela de e-mails com erro + reenviar.
  Chave do provedor em Secrets.
- **Aceite:** o envio da solicitação gera e-mail para o solicitante e para a
  lista configurada.

🚀 **Marco 2:** push e prompt "aplicar migrations + deploy das functions".
Fazer um teste ponta a ponta no app publicado com 1 usuário de cada perfil.

### ⚙️ Bloco 4: Operação (Dia 3)

**T10: RPCs da operação** (`0004_rpc_operacao.sql`)
- `simular_lotes`, `criar_lotes`, `cancelar_lote`, `registrar_execucao`,
  `desfazer_execucao`, `fechar_lote` e `fechar_execucoes_pendentes`, mais a
  tabela `execucao` e o bucket `arquivos-importacao` com as policies.
- Agendar os jobs (fechamento às 23h59 e fila de e-mail), ou o plano B.
- Espelho TS do motor em `dominio/motor-de-lotes.ts`, com os testes:

| # | Cenário | Esperado |
|---|---|---|
| 1 | 3 linhas de 2 mi, teto 5 mi | L1 = linhas 1+2; L2 = linha 3 |
| 2 | 4 mi, 3 mi, 1 mi; teto 5 mi | L1 = 4+1; L2 = 3 (first-fit) |
| 3 | Linha de 7 mi, teto 5 mi | Lote próprio + aviso "acima do teto" |
| 4 | Linha sem CMV | Fora dos lotes + aviso |
| 5 | Filtro refrigerado | Só `REFRIGERADO` |
| 6 | Linha já em lote | Não entra |
| 7 | Mesmo `enviada_em` | Desempata por número da solicitação e depois por linha |

- **Aceite:**
  - testes TS e SQL passando;
  - parcial sem motivo falha;
  - `registrar_execucao` é tudo ou nada;
  - desfazer devolve as linhas e estorna a execução;
  - desfazer uma execução que não é a última do lote falha;
  - nenhum e-mail sai antes do fechamento;
  - o fechamento enfileira os e-mails e conclui as solicitações.

**T11: Telas da operação**
- Fila com KPIs, aba Por solicitação (ações por linha e em massa), Lake
  (filtros, teto, simular, cards, confirmar) e Lotes.
- **Aceite:** criar lotes trava a edição do solicitante nessas linhas; cancelar
  o lote destrava.

**T12: Excel do lote**
- `infraestrutura/arquivos/excel-do-lote.ts` (com teste): exporta com as colunas travadas, `id_linha`
  oculto, `qtd_executada` preenchida com a solicitada e data de hoje.
- Importação: upload para o Storage → validação → prévia (Descartar /
  Confirmar) → `registrar_execucao`.
- Desfazer importação e fechar lote na tela de lotes.
- **Aceite:**
  - exportar, mudar uma linha para 3/5 e outra para 0, importar → o
    solicitante vê "Solicitou 5 · Executou 3 · em conferência";
  - desfazer → as linhas voltam a "em processamento";
  - reimportar corrigido e fechar o lote → selo "em conferência" some e o
    e-mail sai.

**T13: QA final**
- Roteiro por perfil.
- Checklist de RLS: como comercial, tentar ler pela API (console do navegador)
  uma solicitação de outro usuário → vazio.
- Contraste, responsividade e revisão dos textos.

🚀 **Marco 3:** push, aplicar migrations e publicar.

---

## Parte H: Decisões assumidas: confirmar ⚠️

| # | Ponto | Assumido |
|---|---|---|
| 1 | Quem usa o Excel de execução | **Operação** |
| 2 | Linha sem CMV no motor | Fora dos lotes, com aviso. Alternativa: usar `preco_fabrica`. |
| 3 | Quebra | Todos os lotes; mais antigas primeiro; first-fit; não divide linha. |
| 4 | NF na execução | Não guarda na v1; só a data. |
| 5 | E-mails de retorno | Concluída e não realizada → solicitante, **só no fechamento**. Inativada → operação. |
| 5b | Fechamento automático | 23h59, horário de Brasília. Até lá, é possível desfazer. |
| 6 | Produto INATIVO | Aviso, com confirmação. |
| 7 | Domínio | `@4bio.com.br` |
| 8 | Provedor de e-mail | Resend ou SMTP corporativo: decidir antes da T9. |
| 9 | Chip de dias em aberto | Âmbar a partir de 3 dias, vermelho a partir de 7. |
| 10 | Inativar com linha em processamento | Bloqueado: cancelar o lote antes. |
| 11 | Docker na máquina corporativa | Se não houver, testar direto no Cloud (B2). |
| 12 | Região do Lovable Cloud | Pedir a região Brasil ao admin do workspace (Enterprise). |
| 13 | Primeiro admin | E-mail do Wagner em `config_app.emails_admin_iniciais` (⚠️ informar o e-mail exato). |
| 14 | Quem pode promover a admin | Qualquer admin, com confirmação; os outros admins são avisados por e-mail. |

## Parte I: Riscos

| Risco | Mitigação |
|---|---|
| O template do Lovable vir com outra estrutura (ex.: TanStack Start / Drizzle) | A T0 confere e adapta o plano antes de codar. |
| O Lovable alterar código ao aplicar migrations | Prompt restritivo (B3). Conferir o diff do commit do Lovable depois de cada marco. |
| Edição pelo SQL editor do Cloud fora das migrations | Regra no `CLAUDE.md`: SQL editor só para consulta. |
| Diferença de dados entre local e Cloud | O seed é só local. Dados reais entram no Cloud pelo importador do admin. |
| E-mail não entregue | `fila_email` com status, job de reenvio, tela de erros e botão de reenvio. |
| Importação errada já confirmada | Execução em conferência + desfazer + e-mail só no fechamento. |
| Jobs agendados indisponíveis no Cloud | Plano B: fechamento ao carregar a tela da operação. |
