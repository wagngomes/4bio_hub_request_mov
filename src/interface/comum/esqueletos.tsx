import { Skeleton } from "@/components/ui/skeleton";

const LINHAS_PADRAO = 5;
const COLUNAS_PADRAO = 6;
const CARDS_PADRAO = 4;

export function EsqueletoDeTabela({ linhas = LINHAS_PADRAO, colunas = COLUNAS_PADRAO }) {
  return (
    <div
      className="overflow-hidden rounded-xl border bg-card"
      aria-busy="true"
      aria-label="Carregando"
    >
      <div className="h-10 bg-primary/80" />
      {Array.from({ length: linhas }, (_, linha) => (
        <div key={linha} className="flex gap-4 border-t px-4 py-3">
          {Array.from({ length: colunas }, (_, coluna) => (
            <Skeleton key={coluna} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EsqueletoDeCards({ quantidade = CARDS_PADRAO }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Carregando"
    >
      {Array.from({ length: quantidade }, (_, indice) => (
        <div key={indice} className="space-y-3 rounded-xl border bg-card p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-16" />
        </div>
      ))}
    </div>
  );
}
