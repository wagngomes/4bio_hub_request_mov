import { ChartColumn, ClipboardList, Truck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  LogoDa4bio,
  LogoDa4bioAdaptavel,
  NOME_DO_SISTEMA,
  SUBTITULO_DO_SISTEMA,
} from "@/interface/layout/logo";
import { cn } from "@/lib/utils";

interface DestaqueDoSistema {
  titulo: string;
  descricao: string;
  icone: LucideIcon;
}

const DESTAQUES_DO_SISTEMA: readonly DestaqueDoSistema[] = [
  { titulo: "Solicitar", descricao: "Monte o pedido entre CDs", icone: ClipboardList },
  { titulo: "Executar", descricao: "A operação gera os lotes", icone: Truck },
  { titulo: "Rastrear", descricao: "Acompanhe cada linha", icone: ChartColumn },
];

/**
 * Tela de entrada em dois painéis (PRD, Parte E): gradiente da marca à
 * esquerda (só em telas grandes) e o card do formulário à direita.
 */
const LARGURA_DO_CARD = {
  padrao: "max-w-md",
  /** Para conteúdo visual, como o fluxo animado da tela de aguardando. */
  larga: "max-w-2xl",
} as const;

export function EstruturaDeAutenticacao({
  children,
  larguraDoCard = "padrao",
}: {
  children: ReactNode;
  larguraDoCard?: keyof typeof LARGURA_DO_CARD;
}) {
  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="fundo-do-painel-de-entrada relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex lg:w-1/2">
        <CirculosDecorativos />

        <div className="relative flex items-center gap-4">
          <LogoDa4bio variante="branco" className="h-12" />
          <div className="border-l border-white/25 pl-4">
            <p className="text-lg font-bold">{NOME_DO_SISTEMA}</p>
            <p className="text-sm text-white/70">{SUBTITULO_DO_SISTEMA}</p>
          </div>
        </div>

        <div className="relative space-y-4">
          <h1 className="text-4xl leading-tight font-bold">
            Transferências entre CDs
            <br />
            <span className="text-marca-destaque">rastreadas do pedido à execução</span>
          </h1>
          <p className="max-w-sm text-lg text-white/80">
            Peça, acompanhe e execute as transferências de estoque num lugar só.
          </p>
        </div>

        <ul className="relative grid grid-cols-3 gap-3">
          {DESTAQUES_DO_SISTEMA.map(({ titulo, descricao, icone: Icone }) => (
            <li key={titulo} className="rounded-xl bg-white/10 p-4 backdrop-blur">
              <Icone aria-hidden="true" className="mb-2 size-5 text-marca-destaque" />
              <p className="font-semibold">{titulo}</p>
              <p className="text-xs text-white/70">{descricao}</p>
            </li>
          ))}
        </ul>
      </aside>

      {/* my-auto (e não justify-center): em tela baixa o card rola em vez de cortar o topo. */}
      <main className="flex flex-1 flex-col items-center overflow-y-auto bg-muted p-8">
        <div className="my-auto flex w-full flex-col items-center">
          <div className="mb-6 flex flex-col items-center gap-1 lg:hidden">
            <LogoDa4bioAdaptavel className="h-10" />
            <span className="text-sm text-muted-foreground">{SUBTITULO_DO_SISTEMA}</span>
          </div>
          <div
            className={cn(
              "w-full rounded-2xl border bg-card p-8 shadow-xl",
              LARGURA_DO_CARD[larguraDoCard],
            )}
          >
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

function CirculosDecorativos() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -top-24 -right-24 size-80 rounded-full border border-white/10" />
      <div className="absolute -top-8 -right-8 size-48 rounded-full border border-white/10" />
      <div className="absolute -bottom-32 -left-20 size-96 rounded-full border border-white/10" />
    </div>
  );
}

/** Título e descrição centralizados do card. */
export function CabecalhoDoCard({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div className="mb-6 space-y-1 text-center">
      <h2 className="text-2xl font-bold text-marca-escura dark:text-foreground">{titulo}</h2>
      <p className="text-sm text-muted-foreground">{descricao}</p>
    </div>
  );
}
