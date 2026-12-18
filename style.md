# style.md: Design System (base DRP_AI, paleta verde)

Este é o mesmo design do DRP_AI (`github.com/wagngomes/DRP_APP`). Mudou só a
paleta: onde era azul-petróleo ou turquesa, agora é verde. Siga este arquivo
em toda tela e componente novo.

---

## 1. Princípios

- **Perfil corporativo, no estilo Salesforce.** Interface limpa, fundo cinza bem
  claro (`#FBFBFB`) com cards brancos, conteúdo organizado em cards, hierarquia clara e pouca decoração. O verde
  marca a identidade e as ações, sem pintar a tela inteira.
- **Base técnica:** Tailwind + shadcn/ui (estilo `base-nova`, cor base
  `neutral`, variáveis CSS) e ícones **lucide-react**.
- **Densidade de trabalho:** é uma ferramenta para usar o dia inteiro. Por
  isso a escala é compacta (veja a seção 3), as tabelas são densas e os
  números aparecem com destaque.
- **Verde é marca, não semáforo.** Status bom ou ruim usa as cores de status
  e as faixas da seção 6, nunca o verde da marca.

---

## 2. Paleta de marca

As cores vêm do logo oficial da 4BIO (`src/assets/marca/`): o verde das
letras "BIO", o lima do "4" e o preto da versão monocromática.

| Token | Cor | Uso |
|---|---|---|
| `--brand-primary` | **`#386B3D`** verde do logo | Botão principal, cabeçalho de tabela, faixa do topo, chip ativo, foco |
| `--brand-primary-dark` | **`#24472A`** | Sidebar, títulos, borda e texto do botão outline |
| `--brand-accent` | **`#BAE55C`** lima do logo | Destaque pontual: item ativo da sidebar, badge "novo" |
| `--brand-primary-light` | `#4F8A54` | Fim do gradiente do painel de entrada |
| `--brand-graphite` | `#1D1D1B` preto do logo | Texto principal e navegação |
| `--brand-gray-light` | `#F5F5F5` | Fundos secundários, hover de linha |
| `--background` | `#FFFFFF` | Cards, diálogos, campos |
| `--fundo-da-aplicacao` | `#FBFBFB` | Fundo da casca das telas (`--brand-gray-light` a 40% sobre branco). No escuro, igual a `--background` |

**Logo (`LogoDa4bio`, em `interface/layout/logo.tsx`):**

- **colorido** sobre fundo claro; **branco** sobre o verde (sidebar, painel de
  entrada) e no tema escuro (`LogoDa4bioAdaptavel` troca sozinho); **preto**
  para impressão.
- Nunca recolorir, esticar ou pôr sombra no logo. A altura define o tamanho
  (`h-6` na sidebar, `h-12` no painel de entrada); a largura acompanha.
- Barra lateral recolhida: o quadrado lima com o ícone (`MarcaDoSistema`).

**Contraste (WCAG), conferido:**

- branco sobre `#386B3D`: **6,29:1** (passa no AA)
- branco sobre `#24472A`: **10,45:1**
- `#24472A` sobre `#BAE55C`: **7,19:1**
- `#1D1D1B` sobre `#FBFBFB`: **16,32:1**

Nunca use texto branco sobre o lima `#BAE55C`. Sobre ele, o texto é sempre
`#24472A`.

---

## 3. Tipografia, escala e forma

- **Fonte:** **Inter** em tudo, inclusive títulos, códigos, SKUs e IDs
  técnicos (`--font-mono` também aponta para a Inter; os números usam
  `tabular-nums`). Nos e-mails: Inter, com Arial de reserva no Outlook.
- **Cabeçalho e rodapé:** fundo `card`. Título do cabeçalho em
  `text-base font-semibold`. Rodapé compacto, com a faixa da marca no topo
  (`faixa-da-marca`: verde escuro → verde → lima) e os ícones em círculos
  verdes (`marca/10`).
- **Cards de indicador:** grade de pontos sutil (`fundo-pontilhado`, um ponto
  a cada 1,25rem, cor `--grade-pontilhada`), que se apaga em direção ao número.
  O ícone fica num quadrado verde claro (`marca/10`).
- **Escala da interface:** `html { font-size: 85%; }`, ou seja, 13,6px de
  base. Todas as medidas são em `rem`, então a interface inteira encolhe na
  mesma proporção. Use porcentagem, e não px, para respeitar quem aumenta a
  fonte do navegador.
- **Raio:** `--radius: 0.625rem`, com as derivações `sm` (0,6×), `md` (0,8×),
  `lg` (1×) e `xl` (1,4×). Botões usam `rounded-lg`.
- **Hierarquia:** título de página `text-2xl font-semibold` em
  `--brand-primary-dark`; título de card `text-base font-semibold`; descrição
  `text-sm text-muted-foreground`; KPI `text-3xl font-semibold tabular-nums`.
- **Números:** sempre `tabular-nums`, alinhados à direita nas tabelas e no
  formato pt-BR (`1.447,00`, `R$ 1.447,00`).
- **Barra de rolagem:** `scrollbar-gutter: stable` no `html`, para o
  conteúdo não pular quando a barra aparece ou some.

---

## 4. Tokens: colar no CSS global

> **Formato:** o DRP_AI usa Tailwind v4, com tokens em hex e `@theme inline`.
> O template do Lovable pode vir com Tailwind v3, com
> `hsl(var(--primary))` no `tailwind.config.ts`. Nesse caso, converta os
> valores para triplas HSL (veja a tabela no fim desta seção). Os nomes dos
> tokens continuam os mesmos.

```css
:root {
  /* Marca (verde) */
  --brand-primary: #386b3d;
  --brand-primary-dark: #24472a;
  --brand-accent: #bae55c;
  --brand-graphite: #1d1d1b;
  --brand-gray-light: #f5f5f5;

  --background: #ffffff;
  --foreground: var(--brand-graphite);
  --card: #ffffff;
  --card-foreground: var(--brand-graphite);
  --popover: #ffffff;
  --popover-foreground: var(--brand-graphite);
  --primary: var(--brand-primary);
  --primary-foreground: #ffffff;
  --secondary: var(--brand-gray-light);
  --secondary-foreground: var(--brand-primary-dark);
  --muted: var(--brand-gray-light);
  --muted-foreground: #6b7280;
  --accent: var(--brand-accent);
  --accent-foreground: var(--brand-primary-dark);
  --destructive: oklch(0.577 0.245 27.325);
  --border: #e5e7eb;
  --input: #e5e7eb;
  --ring: var(--brand-primary);
  --radius: 0.625rem;

  --chart-1: var(--brand-primary);
  --chart-2: var(--brand-primary-dark);
  --chart-3: #8cc06f;
  --chart-4: #6b7280;
  --chart-5: var(--brand-graphite);

  --sidebar: var(--brand-primary-dark);
  --sidebar-foreground: #ffffff;
  --sidebar-primary: var(--brand-accent);
  --sidebar-primary-foreground: var(--brand-primary-dark);
  --sidebar-accent: var(--brand-primary);
  --sidebar-accent-foreground: #ffffff;
  --sidebar-border: oklch(1 0 0 / 12%);
  --sidebar-ring: var(--brand-accent);

  /* Dataviz: paleta categórica validada para daltonismo. NÃO reordenar. */
  --viz-cat-1: #2a78d6;
  --viz-cat-2: #eb6834;
  --viz-cat-3: #1baf7a;
  --viz-cat-4: #eda100;
  --viz-cat-5: #e87ba4;
  --viz-cat-6: #008300;
  --viz-outras: #8b8b86;
  --viz-barra: #386b3d; /* barra de magnitude: uma cor só */

  /* Faixas de dias de estoque: cores de NEGÓCIO, não mudam com o tema */
  --faixa-zero: #2b2b2b;
  --faixa-critico: #ff0000;
  --faixa-baixo: #ffff00;
  --faixa-adequado: #008300;
  --faixa-alto: #0070c0;
  --faixa-excesso: #7030a0;
  --faixa-zero-ink: #ffffff;
  --faixa-critico-ink: #ffffff;
  --faixa-baixo-ink: #2b2b2b;
  --faixa-adequado-ink: #ffffff;
  --faixa-alto-ink: #ffffff;
  --faixa-excesso-ink: #ffffff;
}

.dark {
  --background: #141814;
  --foreground: #f5f5f5;
  --card: #1b211c;
  --card-foreground: #f5f5f5;
  --popover: #1b211c;
  --popover-foreground: #f5f5f5;
  --primary: #8cc06f;
  --primary-foreground: #141814;
  --secondary: #242b25;
  --secondary-foreground: #f5f5f5;
  --muted: #242b25;
  --muted-foreground: #9ca89d;
  --accent: var(--brand-accent);
  --accent-foreground: var(--brand-primary-dark);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: #8cc06f;

  --chart-1: #8cc06f;
  --chart-2: #a8c49a;
  --chart-3: var(--brand-accent);
  --chart-4: #9ca89d;
  --chart-5: #f5f5f5;

  --sidebar: #1c3320;
  --sidebar-foreground: #f5f5f5;
  --sidebar-primary: var(--brand-accent);
  --sidebar-primary-foreground: var(--brand-primary-dark);
  --sidebar-accent: var(--brand-primary);
  --sidebar-accent-foreground: #ffffff;
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: var(--brand-accent);

  --viz-cat-1: #3987e5;
  --viz-cat-2: #d95926;
  --viz-cat-3: #199e70;
  --viz-cat-4: #c98500;
  --viz-cat-5: #d55181;
  --viz-cat-6: #008300;
  --viz-outras: #6f6f6a;
  --viz-barra: #8cc06f;

  --faixa-zero: #c9c9c3;       /* preto sumiria no fundo escuro */
  --faixa-adequado: #19a05f;
  --faixa-zero-ink: #2b2b2b;
}

html {
  font-size: 85%;
  scrollbar-gutter: stable;
}
```

**Equivalentes HSL (para Tailwind v3 / template Lovable):**

| Token | Hex | HSL |
|---|---|---|
| primary | `#386B3D` | `126 31% 32%` |
| primary-dark / sidebar | `#24472A` | `130 33% 21%` |
| accent (lima) | `#BAE55C` | `79 72% 63%` |
| foreground (grafite) | `#2B2B2B` | `0 0% 17%` |
| secondary / muted | `#F5F5F5` | `0 0% 96%` |
| muted-foreground | `#6B7280` | `220 9% 46%` |
| border / input | `#E5E7EB` | `220 13% 91%` |
| dark: background | `#141814` | `120 9% 9%` |
| dark: card | `#1B211C` | `130 10% 12%` |
| dark: secondary | `#242B25` | `129 9% 15%` |
| dark: primary | `#8CC06F` | `99 39% 59%` |
| dark: sidebar | `#1C3320` | `130 29% 15%` |

---

## 5. Componentes

### Botões

| Variante | Aparência | Quando usar |
|---|---|---|
| **default** | fundo `--primary` (#386B3D), texto branco, `font-medium`, hover `bg-primary/80` | Ação principal da tela ("Gerar arquivo", "Importar") |
| **outline** | fundo branco, borda e texto `--brand-primary-dark` (#24472A), hover `bg-muted` | Ação secundária ao lado da principal ("Limpar códigos") |
| **secondary** | fundo `--secondary`, texto `--brand-primary-dark` | Ações neutras em toolbars |
| **ghost** | sem fundo, hover `bg-muted` | Ícones, ações em linha de tabela |
| **destructive** | `bg-destructive/10 text-destructive` | Excluir, limpar base |

- Altura padrão `h-8`, `lg` = `h-9`, `rounded-lg`, ícone `size-4` com
  `gap-1.5`.
- Foco: `focus-visible:ring-3 ring-ring/50`. Clique: `active:translate-y-px`.
- **No máximo um botão default por área.** Os outros são outline, secondary
  ou ghost.

### Cabeçalho de tabela (padrão da referência)

- Fundo **`--primary` (#386B3D)**, texto **branco**, `font-semibold`,
  centralizado, divisórias verticais em `--brand-primary-dark`.
- Corpo: linhas brancas, hover `bg-muted`, borda `--border`. Números à
  direita, texto à esquerda.
- **Tabela de solicitações (Início):** cabeçalho discreto (`bg-muted/60`,
  `text-xs` em maiúsculas), linhas separadas por borda **pontilhada**
  (`border-dashed`), número da solicitação em negrito no verde da marca e
  valor em reais **sem centavos** (`formatarMoedaSemCentavos`).
- Tabela longa: cabeçalho `sticky top-0`, paginação embaixo (25 por página) e
  botão "Exportar CSV" no topo, à direita.

### Faixa de topo / barra de ações

- Faixa sólida **`--primary`** em largura total no topo das telas de
  operação, como na referência. Embaixo dela, uma barra branca com os botões à
  esquerda e as opções (checkboxes) à direita.

### Checkbox

- Quadrado `rounded-sm`, borda `--brand-graphite`. Marcado: fundo
  `--primary` com check branco. Rótulo em MAIÚSCULAS, `text-xs`,
  `--brand-graphite`, quando for opção de processamento (ex.: "CONSIDERAR
  ESTOQUE 4BIO").

### Cards

- shadcn `Card`: fundo `--card`, `rounded-xl`, borda `--border`, sombra
  sutil. Padding interno `p-4` a `p-6`.
- Cabeçalho: título + descrição + ação à direita (`CardAction`).
- **Cards de KPI:** rótulo pequeno em `muted-foreground`, número grande
  `text-3xl tabular-nums` em `--brand-primary-dark` e variação em badge.
- **Cards de navegação** (home ou hub): podem ter ícone ou imagem
  sugestiva, como no DRP_AI.

### Sidebar

- Fundo `--sidebar` (#24472A), texto branco. O item ativo usa
  `--sidebar-primary` (lima) com texto verde-escuro. Hover em
  `--sidebar-accent`.
- Pode ser recolhida para `4.5rem` (só ícones) a partir de `md`. No celular,
  vira gaveta. Grupos com título; recolhida, os filhos aparecem como ícones
  soltos.
- Logo no topo, rodapé com usuário e ícone do LinkedIn.

### Badges / chips

- Neutro: `bg-secondary text-secondary-foreground`. Ativo/selecionado:
  `bg-primary text-primary-foreground`. Novo/destaque: `bg-accent
  text-accent-foreground`.
- Badge de dias de estoque: usa **as cores das faixas** (seção 6) com a tinta
  `-ink` correspondente.

### Inputs, selects e dialogs

- Padrão shadcn: borda `--input`, foco com anel `--ring` (verde). Rótulo
  acima, `text-sm font-medium`.
- Toasts via `sonner`. Confirmação destrutiva via `AlertDialog`.

---

## 6. Visualização de dados

- **Séries categóricas:** use `--viz-cat-1…6` **nessa ordem**, sem reordenar
  nem inserir cores no meio. Acima de 6, agrupe em "Outras" (`--viz-outras`).
- **Magnitude (barra única):** uma cor só, `--viz-barra` (verde). O
  comprimento é que codifica o valor.
- **Faixas de dias de estoque** (cores definidas pelo negócio, iguais nos dois
  temas):

| Faixa | Cor | Tinta do rótulo |
|---|---|---|
| 0 dias | `#2B2B2B` preto | branco |
| 0 a 10 | `#FF0000` vermelho | branco |
| 10 a 20 | `#FFFF00` amarelo | grafite + sombra clara |
| 20 a 30 | `#008300` verde | branco |
| 30 a 60 | `#0070C0` azul | branco |
| 60 ou mais | `#7030A0` roxo | branco |

> O **azul das faixas continua azul**: é regra de negócio, não marca. A troca
> azul → verde vale só para a identidade visual.

- Gráficos: grade leve (`--border`), eixos em `muted-foreground`, tooltip
  no estilo de card, números em pt-BR.

---

## 7. Fazer / Não fazer

**Fazer**

- Usar sempre os tokens (`bg-primary`, `text-muted-foreground`...), nunca hex
  solto no componente.
- Manter um único botão principal por área.
- Conferir o contraste ao criar qualquer combinação nova (mínimo 4,5:1 para
  texto).
- Testar os dois temas (claro e escuro).

**Não fazer**

- Usar verde para indicar "status bom". Para isso existem as faixas e as
  cores de status.
- Colocar texto branco sobre o lima `#BAE55C`.
- Reintroduzir turquesa ou azul-petróleo do DRP_AI.
- Criar tamanhos em `px` fixos. Use `rem` para respeitar a escala de 85%.
