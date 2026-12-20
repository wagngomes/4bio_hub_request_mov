# CLAUDE.md: Solicitações de Transferência entre CDs (4BIO)

Leia também: `AGENTS.md` (regras do Lovable), `PRD_SOLICITACOES_TRANSFERENCIA.md`
(o que construir) e `style.md` (como deve parecer). Onde este arquivo diverge do
PRD, **vale este arquivo**: ele registra as adaptações da T0.

## Stack real (adaptação da T0)

O template do Lovable é **TanStack Start**, não Vite + React Router:

- React 19, TypeScript, Tailwind **v4** (tokens em `src/styles.css`, sem
  `tailwind.config`), shadcn/ui em `src/components/ui/`, lucide-react,
  TanStack Query, react-hook-form, zod, sonner, cmdk, date-fns.
- Arquivos: `papaparse` (CSV) e `exceljs` (Excel, porque grava proteção de
  colunas). **Não usar o pacote `xlsx` do npm.**
- **Roteamento por arquivo** em `src/routes/` (veja `src/routes/README.md`).
  `src/routeTree.gen.ts` é gerado: não editar.
- Gerenciador de pacotes: **bun** (`bun.lock`). Não gerar `package-lock.json`.
  A rede corporativa faz inspeção de SSL: rode o bun com
  `NODE_USE_SYSTEM_CA=1` (ex.: `NODE_USE_SYSTEM_CA=1 bun add pacote`).
  Nunca desligar a verificação de SSL.
- Back: Lovable Cloud (Supabase gerenciado). **Sem ORM** (nem Drizzle nem
  Prisma no código). A pasta `drizzle/` e o `drizzle.config.ts` são do Lovable:
  é lá que ele grava as migrations aplicadas (`drizzle/migrations/NNNN_*.sql`
  + `meta/`). **Nunca editar.**
- Testes: `bun run test` (vitest).

## Fluxo de banco: SQL pelo Lovable (decisão da T0)

Não há Docker na máquina, logo não há banco local. E o `AGENTS.md` proíbe
criar ou editar `supabase/migrations/`. Por isso:

1. O Claude Code escreve o SQL de cada migration em **`docs/sql/NNNN_assunto.sql`**
   (rascunho versionado, com cabeçalho explicando o objetivo).
2. Push do rascunho. O usuário envia ao Lovable o prompt que aponta o
   **caminho** do arquivo (modelo em `docs/sql/README.md`), sem colar o SQL.
3. O Lovable grava a migration em `drizzle/migrations/` (a numeração dele
   começa em 0000: `0001_base.sql` virou `0000_base.sql`), aplica no Cloud e
   regenera `src/integrations/supabase/types.ts`. Depois, `git pull` e
   conferir que a migration é idêntica ao rascunho.
4. Testes SQL: scripts em `docs/sql/testes/`, sempre dentro de
   `begin; ... rollback;`, rodados no SQL editor do Cloud. O SQL editor é
   **só para consultas e testes com rollback**: nada que precise persistir.
5. Nunca editar uma migration já aplicada: correção = SQL novo.
6. Agrupar o máximo de SQL por prompt, para economizar créditos.
7. **Buckets do Storage não entram em migration** (o Cloud recusa `insert into
   storage.buckets`). O bucket é criado na tela de Storage do Cloud; a
   migration traz só as policies de `storage.objects`.

Também não editar: `src/integrations/supabase/*`, `src/routeTree.gen.ts`,
`.env` (gerenciado pelo Lovable; só chave publishable). Variáveis locais vão em
`.env.local` (ignorado pelo git).

## Git

- Só a branch `main`. Commits pequenos, sempre deixando o app funcionando.
- Nunca force-push, rebase, amend ou squash de algo já enviado.
- Commit e push só quando o usuário pedir.

## Segurança (regras do banco)

- RLS ligado em **todas** as tabelas, com GRANT explícito.
- **Nenhum insert, update ou delete pelo front.** Toda escrita passa por RPC
  `security definer` que valida o perfil. Nenhuma policy de escrita para
  `authenticated`.
- Funções internas: `revoke all ... from public`. Só as RPCs públicas recebem
  `grant execute ... to authenticated`.
- Domínio do e-mail validado no banco **e** no front (o erro do trigger em
  `auth.users` chega genérico ao front).
- `historico` é gravado só por trigger e nunca editado pela aplicação.

## Decisões que corrigem o PRD

1. **Nomes sem abreviação, também no banco:** `quantidade_solicitada`,
   `quantidade_executada`, `quantidade_de_linhas`, `e_novo` (e não `qtd_*`,
   `eh_novo`). Exceções: `cd`, `cmv`, `ean`, `ncm`, `uf`, `sku`.
2. **A tabela `execucao` nasce na migration de solicitações** (`0002`), junto
   com `lote`, porque `solicitacao_item.execucao_id` e o cálculo de status
   dependem dela.
3. **O número `SOL-AAAA-NNNN` é gerado só no envio.** `criar_solicitacao`
   devolve só o `id`; o rascunho aparece como "Rascunho" na interface.
4. **Lote só fecha quando todas as linhas têm resultado** (lote `importado`).
   O fechamento automático das 23h59 fecha as execuções em conferência e
   também os lotes que ficarem com todas as linhas finalizadas.
5. **Cancelar lote** só é possível quando ele está `aberto` e nenhuma linha
   tem resultado (nenhuma execução em conferência ou fechada).
6. **Linha em lote não é processada na tela:** ela é processada pelo Excel do
   lote, ou o lote é cancelado antes.
7. `historico` também audita `execucao`, `config_app` e `config_notificacao`.
8. Testes SQL com scripts `begin/rollback` e `raise exception` em asserções
   (sem pgTAP, que exigiria banco local).
9. Cores de status ganham tokens `--status-*` no `src/styles.css`. O verde de
   "concluída" é diferente do verde da marca.
10. **Primeiro admin (bootstrap):** `config_app.emails_admin_iniciais =
    {'wagner.gomes@4bio.com.br'}`.
11. **Produto:** colunas = cabeçalho do CSV do ERP normalizado (minúsculas, sem
    acento, `_` entre palavras). Exceções: `Produto` → `codigo` (chave); as
    "Descrição" repetidas → `descricao_tipo_registro_anvisa` e
    `descricao_referencia_tributaria`. Mapa em
    `src/infraestrutura/arquivos/normalizar-produto.ts`.
12. **CD:** `sigla` é opcional (única quando existe). Há nomes repetidos
    (ex.: "SP Varejo" = 1 e 76): a interface sempre mostra código + nome.
    Os 12 CDs entram na `0001`. Falta no PRD a RPC `salvar_cd` (entra na T3).
13. Booleanos no banco seguem a regra de prefixo: `esta_ativo` (e não `ativo`).
    `historico.registro_id` é `text`, porque as chaves variam (uuid, inteiro, código).
14. **Status da solicitação nunca é gravado direto.** Um trigger o calcula a
    partir de `enviada_em`, `inativada_em` e das linhas (com o status das
    execuções). As RPCs gravam só os fatos: enviar = `enviada_em` + `numero`
    (`gerar_proximo_numero('SOL')`); inativar = `inativada_em` + motivo.
15. A coerência entre status da linha e resultado (quantidade, motivo,
    execução, lote) é uma constraint da tabela (`resultado_coerente_com_o_status`).
    A linha guarda o produto em `produto_codigo`.
16. O front lê as views `solicitacao_resumo` (progresso, valor total, dias em
    aberto) e `solicitacao_item_detalhado` (produto, valor, `pode_ser_editada`,
    `esta_em_conferencia`), que respeitam o RLS de quem consulta.
17. E-mails e jobs: avaliar na T9/T10 as server functions e o cron do template
    (`src/server.ts`, `src/integrations/supabase/cron-auth.ts`) como
    alternativa às Edge Functions e aos Jobs do Cloud.

18. **Domínios de e-mail** (`4bio.com.br`, `profarma.com.br`) ficam só em
    `config_app.dominios_permitidos` (bloco editável da `0004`). O front lê a
    lista pela RPC `listar_dominios_permitidos()` (anon), nunca a fixa no código.
19. **Autenticação:** a sessão fica no navegador, então as rotas que dependem
    dela têm `ssr: false`. As guardas (`src/aplicacao/guardas-de-rota.ts`)
    rodam no `beforeLoad` e usam as regras puras de `dominio/navegacao.ts`.

20. **Nome de usuário em views:** view `security_invoker` não pode fazer join com
    `usuario` (o RLS só deixa ler a si mesmo). O nome vem de
    `calcular_nome_do_usuario(id)` (0006), que expõe só o nome.
21. **Tela da solicitação (T8):** "Nova solicitação" é um **modal no Início**
    (`/inicio?nova=true`; `/solicitacoes/nova` só redireciona para lá). No modal: título
    e observação → "Continuar" cria o rascunho → no mesmo modal, digitar ou importar
    as linhas → enviar. Fechar o modal mantém o rascunho. Cada linha digitada é
    gravada na hora (`salvar_itens` com 1 item). Origem e destino continuam escolhidos
    para a próxima linha. O CSV passa por `simular_itens` (prévia, sem gravar) e
    grava só as válidas. Regras de alteração e inativação vêm da view
    (`aceita_alteracao`, `pode_ser_inativada`, `pode_ser_editada`), não do front.
22. **E-mail (T9), sem Edge Functions:** provedor **Resend** (conector do Lovable),
    chamado pelo servidor do próprio app. As RPCs só enfileiram (`fila_email`).
    O front pede o envio na hora pela server function
    `infraestrutura/email/enviar-emails.functions.ts` (logado, só os ids pedidos),
    e um workflow do Lovable chama `POST /api/emails/processar-fila` a cada
    5 minutos (chave do agendamento). Reserva com `reservar_emails_para_envio`
    (service role, `skip locked`) para nunca enviar duas vezes. Variáveis do
    servidor: `RESEND_API_KEY`, `EMAIL_REMETENTE`, `URL_DO_APLICATIVO` (opcional).
    Caso de uso puro em `aplicacao/email/` com as portas `FilaDeEmail` e
    `ProvedorDeEmail`; conteúdo dos e-mails em `dominio/email.ts`.
23. **Operação (T10):**
    - **Motor de lotes só no SQL** (`calcular_lotes`, 0008). Sem espelho em
      `dominio/motor-de-lotes.ts`: os 7 cenários do PRD estão no teste SQL
      (uma regra em um lugar só). A tela mostra a prévia de `simular_lotes`.
    - **Fechamento automático** = `fechar_execucoes_pendentes()` (service role)
      fecha o que ficou em conferência em **dias anteriores** (horário de
      Brasília). Um workflow diário chama `POST /api/operacao/fechar-execucoes`
      logo depois da meia-noite: equivale às 23h59 do PRD, sem depender do
      minuto exato em que o workflow roda.
    - `registrar_execucao` aceita `id_da_execucao` (gerado no front), para o
      arquivo ir antes para `execucoes/AAAA/MM/{id}.xlsx`. A prévia vem de
      `simular_execucao` (erros por linha, mesmo formato de `simular_itens`).
    - E-mails de retorno no fechamento: `solicitacao_concluida` se a
      solicitação terminou; senão `linha_nao_realizada` se alguma linha das
      execuções fechadas não foi realizada (parcial não dispara).
24. **Telas da operação (T11):** `operacao` e `admin` abrem e alteram as três telas
    (`PERFIS_DA_OPERACAO`; as RPCs aceitam os dois).
    - Leitura pelas views da `0009`: `linha_disponivel_da_operacao` (Lake),
      `indicadores_da_operacao` (cards), `lote_resumo` e `execucao_resumo`. As flags
      `pode_ser_cancelado`, `pode_ser_fechado` e `pode_ser_desfeita` vêm de funções
      `calcular_*` que as validações da 0008 também usam.
    - Processar na tela (fila e Lake) = um resultado para as linhas escolhidas:
      `simular_execucao('tela')` e, sem erro, `registrar_execucao('tela')`. Só linhas
      com `pode_ser_editada` (pendente e fora de lote).
    - Os filtros do lote mostram como opções os valores das linhas da rota. A tela
      não filtra as linhas: quem aplica o filtro é a simulação do banco.
25. **Excel do lote (T12), sem SQL novo:** `infraestrutura/arquivos/excel-do-lote.ts`.
    - Exporta só as linhas do lote sem resultado (em processamento). As colunas
      ficam travadas, menos `quantidade_executada`, `motivo` e `executado_em`, que
      já vêm com a quantidade solicitada e a data de hoje. `id_da_linha` fica oculta.
      A proteção não tem senha: serve para evitar engano, e o banco valida tudo.
    - Importação: o arquivo é lido no navegador e o que veio dele vai como texto
      para `simular_execucao('excel')`. A prévia aponta a linha da planilha em cada
      erro. O arquivo **só sobe para o Storage no Confirmar**, em
      `execucoes/AAAA/MM/{id}.xlsx` com o id gerado no front, e logo depois vem
      `registrar_execucao`. Assim, "Descartar arquivo" não deixa arquivo órfão (o
      Storage não tem policy de exclusão). Se o registro falhar depois do upload,
      o arquivo fica sem execução, o que é inofensivo.
    - O exceljs só é carregado ao exportar ou importar (import dinâmico).

26. **Status da linha na tela:** só o status da linha (pendente → em processamento →
    transferido, parcial ou não realizado). A linha **não** mostra "em conferência":
    a conferência é do lote e da execução (abas e selos da tela de lotes), não da linha.

27. **Execução pela tela fecha na hora (0010):** `registrar_execucao('tela')` já
    fecha a execução (`calcular_execucao_fecha_ao_registrar`), o status da
    solicitação atualiza na mesma transação e o e-mail de retorno é enfileirado
    (`fila_email_ids` no retorno; o front pede o envio na hora). Não há desfazer
    para a tela. A conferência (desfazer até o fechamento do lote ou o automático
    da meia-noite) vale só para o Excel do lote.

28. **Dashboard (/painel, 0011):** todos os perfis abrem; as views (`painel_*`, security
    invoker) mostram o que o RLS deixa ler (o comercial vê só as próprias). As views
    agregam por mês (Brasília) e devolvem somas e contagens; a tela escolhe o período e
    soma os meses (`dominio/painel.ts`: média = soma das horas / quantidade). Etapas do
    fluxo: rascunho (criação → envio), fila (envio → lote ou tela), lote (lote → retorno
    do Excel), conferência (retorno → fechamento) e atendimento (envio → conclusão).
    Valor transferido por mês conta pelo fechamento da execução.

29. **Colar do Excel e planilha na fila (sem SQL novo):**
    - Solicitante: aba "Colar do Excel" (produto, origem, destino, quantidade) com a
      mesma validação do CSV (`validarValoresDaLinha` + `simular_itens`).
    - Operação: o retorno pela planilha tem um `DestinoDoRetorno` (`dominio/operacao.ts`).
      **Lote** = execução `excel` (conferência, arquivo guardado; a colagem gera o
      `LOT-…-colado.xlsx`). **Fila** = execução `tela` com as linhas de
      `linha_disponivel_da_operacao`: definitiva na hora, sem arquivo e sem desfazer.
    - A coluna `id_da_linha` é oculta e raramente vem na cópia: a colagem reconhece a
      linha por solicitação + número da linha (e pelo id, quando vier).

30. **Notificações por CD (0012):** cada CD tem `emails_como_origem` e
    `emails_como_destino` (`cd_notificacao`, aba Admin → "E-mails por CD"). Todo evento
    gera um e-mail só, com a solicitação inteira, para o solicitante (menos na
    inativação) + a união das listas dos CDs de **todas** as linhas da solicitação
    (`calcular_destinatarios_do_evento`). A lista por evento saiu; o evento continua
    podendo ser desligado (`ligar_notificacao`). A remoção do que é antigo (coluna
    `config_notificacao.emails` e as funções da lista) é a `0016`, aplicada só depois
    do publish: o Lovable recusa migration que quebra a versão publicada.

31. **Relatórios por e-mail (0013):** página `/relatorios` (só admin). Cada relatório tem
    nome, destinatários, dias da semana + horário (Brasília), filtro opcional de CDs e
    blocos em ordem (montados com drag-and-drop, `@dnd-kit`). Os tipos de bloco estão em
    `calcular_tipos_de_bloco_do_relatorio()` e no espelho `TIPOS_DE_BLOCO`
    (`dominio/relatorio.ts`).
    - **Período = desde o último envio** (`ultimo_envio_em`); o primeiro cobre as últimas
      24 horas. "Enviar teste agora" não mexe no último envio.
    - **Agenda sem workflow novo:** a rodada da fila (`POST /api/emails/processar-fila`,
      a cada 5 min) chama antes `enfileirar_relatorios_devidos()` (service role,
      `skip locked`), que enfileira os que chegaram na hora e não saíram hoje.
    - O banco monta os dados (`calcular_dados_do_relatorio`, payload do evento
      `relatorio`). O e-mail é montado em `dominio/email-do-relatorio.ts` (e a prévia
      da tela usa o mesmo HTML num iframe). O Excel anexo (uma aba por bloco, uma linha
      por produto) é gerado no servidor pela porta `GeradorDeAnexos`
      (`infraestrutura/arquivos/excel-do-relatorio.ts`) e vai ao Resend em base64. Se o
      anexo falhar, o e-mail fica com erro (não sai pela metade).

32. **Chat da solicitação (0014):** painel "Conversa" à direita da página da solicitação.
    Escreve e lê quem vê a solicitação (a regra de visibilidade é
    `calcular_usuario_ve_solicitacao`, usada pela policy de `solicitacao` e pelas RPCs).
    Rascunho não tem chat; mensagens não são editadas nem apagadas. Sem e-mail e sem tempo
    real: o chat aberto busca as novas a cada 20 s, e as listas (Início e fila) mostram o selo
    de não lidas (`resumo_das_mensagens_da_solicitacao`, a partir do "lido até" de cada um).
    A operação abre a página da solicitação, mas só acompanha e conversa: a tela trava as
    alterações para quem não é solicitante (`ajustarSolicitacaoAoPerfil`).
33. **Portal (`/`, o endereço principal):** primeira tela depois do login, ao abrir o app e
    para onde volta quem abre o que não é do perfil. O Início das solicitações é `/inicio`;
    `/portal` (endereço antigo) redireciona para `/`. Um card com ilustração (SVG com os tokens da marca) para cada
    área: Planejamento e Comercial levam ao Início (`/inicio`), Operação, Relatórios, Administração
    e Dashboard às suas telas. Todos os cards aparecem; os que o perfil não abre ficam
    bloqueados (`dominio/portal.ts`). A sidebar tem o item "Portal" (Visão geral, todos os
    perfis). Do md para cima os 6 cards cabem na tela sem rolagem (3 × 2, cada card
    ocupa a célula, retangular).

34. **Rotas entre CDs (0015):** tabela `rota` (origem, destino, `esta_habilitada`, SLA em dias
    úteis), cadastrada no Admin → "Rotas entre CDs" pela tela ou por CSV
    (`origem;destino;habilitado;sla`, códigos ou siglas; prévia com
    `simular_importacao_de_rotas`, gravação tudo ou nada com `importar_rotas`).
    - **Rota sem cadastro = bloqueada.** `calcular_erro_do_item` recusa linha nova ou alterada
      com rota não habilitada (`SOL_ROTA_NAO_HABILITADA`). O processamento não confere a rota.
    - **Previsão de entrega** = data de execução + SLA em dias úteis (seg a sex, sem feriados),
      só para transferido e parcial. Gravada na linha por trigger quando o resultado entra
      (`solicitacao_item.previsao_de_entrega`), com o SLA daquele momento; desfazer apaga.
    - Habilitada exige SLA; desabilitada pode ficar sem.

## Estrutura de pastas

```
src/
  routes/                 rotas (TanStack Start). Arquivos finos: importam páginas
                          de interface/paginas. Guardas por perfil no beforeLoad
                          de rotas de layout (_autenticado.tsx, _operacao.tsx...).
  dominio/                tipos e regras puras (sem React, sem Supabase) + testes
    constantes.ts         todas as constantes do sistema
  infraestrutura/
    repositorios/         ÚNICA camada que chama o Supabase
    arquivos/             parsers e geradores de CSV/Excel, normalizadores + testes
  aplicacao/hooks/        TanStack Query (chamam repositórios)
  interface/
    layout/               sidebar, header
    comum/                badge-status, progresso, dias-em-aberto, estado-vazio...
    paginas/              auth/ solicitacoes/ operacao/ admin/
  components/ui/          shadcn (do template)
docs/sql/                 SQL das migrations para enviar ao Lovable + testes
```

## Padrões de código (resumo da B5 do PRD)

- **Português, sem abreviações.** Funções = verbo + objeto
  (`enviar_solicitacao`, `montarLotesPorTeto`). Booleanos com prefixo de
  pergunta (`esta_ativo`, `possuiCmv`). Coleções no plural.
- **Sem números mágicos:** constantes em `src/dominio/constantes.ts` e, no
  SQL, em `constantes_do_sistema()` / `config_app`.
- Erros de negócio com código: `SOL_LIMITE_LINHAS: A solicitação já tem 30
  linhas.` O front trata pelo código e mostra o texto.
- SQL `snake_case`; TS `camelCase` / `PascalCase` / `UPPER_SNAKE_CASE`;
  arquivos `kebab-case`.
- **SQL em camadas por prefixo:** `exigir_*` (autorização), `validar_*`
  (regras, `raise exception`), `calcular_*` (puras), `marcar_*`/`gravar_*`
  (persistência), `enfileirar_*` (efeitos). RPC pública = orquestrador fino.
- Uma regra em um lugar só. Triggers só para invariantes.
- **Componente nunca chama `supabase.from()` ou `rpc()`**: componente → hook →
  repositório. Repositório converte `snake_case` → `camelCase` e traduz erros.
- zod nos formulários e parsers; o banco revalida tudo.
- E-mail (SOLID): handler fino → caso de uso → porta `ProvedorDeEmail` →
  adaptadores. Dependências injetadas.
- Design: só tokens do `style.md` (nunca hex em `style={{}}`), `rem`, nunca
  `px` fixo, números `tabular-nums` em pt-BR.

### Checklist de revisão (toda task)

- [ ] Nomes semânticos, sem abreviações e sem números mágicos.
- [ ] RPC pública fina, delegando para `exigir_`, `validar_`, `calcular_`, `marcar_`.
- [ ] Nenhuma regra duplicada entre SQL, TS e UI.
- [ ] Componente sem acesso direto ao Supabase.
- [ ] Dependências injetadas nas funções de e-mail.
- [ ] Testes da lógica nova (SQL e/ou vitest) passando.
