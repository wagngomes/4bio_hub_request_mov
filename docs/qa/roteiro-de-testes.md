# Roteiro de testes (T13)

Roteiro manual para conferir o app publicado antes de liberar para os usuários.
Use uma janela anônima por conta, para não misturar sessões. Marque cada item
quando passar. Se algo falhar, anote a tela, o passo e a mensagem.

**Contas de teste:** crie 4 contas com e-mails dos domínios aceitos, e
defina o perfil de cada uma em Admin → Usuários: comercial, planejamento,
operação e admin. Para os testes de RLS, crie também uma segunda conta comercial.

**Antes de começar:**

- [ ] Rodar `docs/sql/testes/qa_seguranca.sql` no SQL editor do Cloud →
      "QA DE SEGURANÇA PASSOU".
- [ ] Ler a lista que o script mostra no fim (funções com privilégio que o usuário
      logado chama). Toda função da lista deve ser uma ação da tela ou uma
      leitura que só devolve o permitido.

---

## 1. Acesso (todas as contas)

- [ ] Criar conta com domínio fora da lista → mensagem de domínio não permitido.
- [ ] Conta nova sem perfil → tela "Aguardando liberação", sem menu.
- [ ] Admin define o perfil → no próximo acesso, a conta entra na tela do perfil.
- [ ] Admin desativa a conta → ela volta para "Aguardando" e não lê nada.
- [ ] Esqueci a senha → e-mail chega → redefinir → entrar com a senha nova.
- [ ] Digitar na barra de endereço uma rota de outro perfil (ex.: comercial em
      `/operacao`) → volta para a tela inicial do perfil.
- [ ] Sair (menu do avatar) → volta para o login.

## 2. Comercial

- [ ] Início: cards, abas (Todas, Rascunhos, Enviadas, Em execução, Concluídas,
      Inativas), busca e paginação.
- [ ] Nova solicitação (botão do Início ou menu lateral) → abre o modal →
      título e observação → "Continuar para as linhas" → no mesmo modal, incluir
      as linhas e enviar.
- [ ] Fechar o modal no meio → a solicitação aparece em "Rascunhos" e continua
      pela página dela.
- [ ] Incluir linha digitando o código do produto + Enter → descrição aparece →
      origem, destino e quantidade → linha gravada na hora.
- [ ] Origem igual ao destino → erro na linha.
- [ ] Produto inativo → pede confirmação.
- [ ] Importar CSV de linhas: prévia mostra válidas e com erro; só as válidas
      são gravadas.
- [ ] Limite de 30 linhas: a 31ª é recusada.
- [ ] Enviar → número `SOL-AAAA-NNNN` em destaque, com botão de copiar.
- [ ] Depois de enviada: ainda altera linha pendente fora de lote; linha em lote
      aparece com cadeado e o motivo.
- [ ] Inativar com motivo → some de "Todas" e aparece em "Inativas".
- [ ] Histórico da solicitação mostra cada alteração, com nome e data.
- [ ] **RLS pela API** (seção 7) com a conta comercial.

## 3. Planejamento

- [ ] Vê as solicitações enviadas de todos (não os rascunhos dos outros).
- [ ] "Só as minhas" filtra as próprias.
- [ ] Cria e envia solicitação como o comercial.
- [ ] Não vê o menu da operação nem o Admin.

## 4. Operação

**Fila (`/operacao`)**

- [ ] Cards: linhas pendentes, valor pendente, lotes abertos (com "em
      conferência") e a mais antiga em aberto.
- [ ] "Por solicitação": da mais antiga para a mais nova; busca funciona.
- [ ] Expandir uma solicitação → linhas com status.
- [ ] Processar uma linha como **Transferido** → status vira "Transferido".
- [ ] Solicitação de 1 linha processada como **Parcial** pela tela → vira
      "Concluída com pendências" na hora e o e-mail de retorno vai para a fila.
- [ ] Processar várias de uma vez como **Não realizado** sem motivo → pede motivo.
- [ ] **Parcial** com quantidade em cada linha + motivo → grava.
- [ ] Linha em lote: botão "Processar" desabilitado.

**Lake (`/operacao/lake`)**

- [ ] Escolher origem e destino → linhas pendentes da rota, com totais e
      "sem CMV".
- [ ] Gerar lotes: teto + filtro → Simular → cards com o valor de cada lote e
      os avisos (acima do teto, sem CMV).
- [ ] Mudar o teto ou um filtro → a prévia some (precisa simular de novo).
- [ ] Confirmar → lotes criados; as linhas saem do Lake.
- [ ] O comercial dono da linha não consegue mais alterá-la (cadeado).

**Lotes (`/operacao/lotes`)**

- [ ] Abas: Abertos, Em conferência, Fechados, Cancelados.
- [ ] Cancelar lote aberto sem resultado → linhas voltam ao Lake e o comercial
      volta a poder alterar.
- [ ] Exportar Excel: colunas travadas, só quantidade executada, motivo e data
      editáveis; quantidade e data já preenchidas.
- [ ] Mudar uma linha para 3 de 5 (com motivo) e outra para 0 (com motivo) →
      Importar retorno → prévia com os totais certos → Confirmar.
- [ ] Comercial vê a linha como "Parcial" (solicitou 5, executou 3) e a outra
      como "Não realizado", com os motivos.
- [ ] Importar um arquivo com erro (ex.: parcial sem motivo) → a prévia aponta a
      linha da planilha; Confirmar fica desabilitado; Descartar arquivo limpa.
- [ ] Desfazer importação (com motivo) → linhas voltam para "em processamento".
- [ ] Reimportar corrigido → lote vai para "Em conferência" → Fechar lote.
- [ ] Depois de fechar: e-mail de retorno na fila
      (Admin → E-mails com erro fica vazio se o envio deu certo).
- [ ] Baixar o arquivo original de uma importação.
- [ ] Não vê o Admin.

## 5. Admin

- [ ] Abre e altera as três telas da operação (repetir 2 ou 3 itens da seção 4).
- [ ] Usuários: definir perfil, ativar e desativar.
- [ ] CDs: incluir, editar e desativar (CD inativo some do seletor).
- [ ] Produtos: importar o CSV do ERP (prévia, depois gravação) e exportar.
- [ ] Notificações: ligar e desligar eventos, editar destinatários.
- [ ] Configurações: domínios permitidos (incluir um, testar a criação de conta,
      remover).
- [ ] E-mails com erro: reenviar.

## 6. Rotinas automáticas (depois de configurar Resend e workflows)

- [ ] Enviar uma solicitação → e-mail chega em até 5 minutos (ou na hora).
- [ ] Deixar uma execução em conferência de um dia para o outro → no dia
      seguinte ela está fechada e o e-mail de retorno saiu.

## 7. RLS pela API (console do navegador)

Logado como **comercial**, abra o console do navegador (F12 → Console) e cole o
trecho abaixo. Troque `URL_DO_PROJETO` e `CHAVE_PUBLICA` pelos valores de
`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (a chave pública, que já
está no app).

```js
const URL_DO_PROJETO = "https://xxxx.supabase.co";
const CHAVE_PUBLICA = "cole-aqui";
const chaveDaSessao = Object.keys(localStorage).find((chave) => chave.endsWith("-auth-token"));
const { access_token: token } = JSON.parse(localStorage.getItem(chaveDaSessao));
const cabecalhos = { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${token}` };

// 1. Lê só as próprias solicitações (criado_por = o seu id em todas).
console.table(
  await (await fetch(`${URL_DO_PROJETO}/rest/v1/solicitacao?select=numero,criado_por`, { headers: cabecalhos })).json(),
);

// 2. Escrita direta é recusada (esperado: 401/403, "permission denied").
const escrita = await fetch(`${URL_DO_PROJETO}/rest/v1/solicitacao`, {
  method: "POST",
  headers: { ...cabecalhos, "Content-Type": "application/json" },
  body: JSON.stringify({ titulo: "invasão" }),
});
console.log(escrita.status, await escrita.text());

// 3. Configurações e fila de e-mail: lista vazia.
console.log(await (await fetch(`${URL_DO_PROJETO}/rest/v1/config_app?select=*`, { headers: cabecalhos })).json());
console.log(await (await fetch(`${URL_DO_PROJETO}/rest/v1/fila_email?select=*`, { headers: cabecalhos })).json());
```

- [ ] 1 mostra só solicitações da própria conta (crie uma com a segunda conta
      comercial antes e confira que ela não aparece).
- [ ] 2 responde 401 ou 403.
- [ ] 3 devolve `[]` nas duas.

## 8. Aparência

- [ ] Celular (largura ~375px): menu lateral vira gaveta; tabelas rolam na
      horizontal; diálogos cabem na tela.
- [ ] Tema escuro: textos legíveis, selos de status com contraste.
- [ ] Teclado: Tab percorre a tela na ordem; foco sempre visível; Esc fecha
      diálogos.
- [ ] Números e valores em pt-BR (`1.447`, `R$ 1.447,00`), alinhados.
