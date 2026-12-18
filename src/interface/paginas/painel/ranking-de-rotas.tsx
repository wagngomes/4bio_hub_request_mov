import { ArrowRight, Route } from "lucide-react";

import { formatarNomeDoCd } from "@/dominio/administracao";
import { formatarMoeda, formatarNumero } from "@/dominio/formatos";
import type { RotaDoPainel } from "@/dominio/painel";
import { EstadoVazio } from "@/interface/comum/estado-vazio";

const PERCENTUAL_COMPLETO = 100;

/** As rotas mais solicitadas, com uma barra fina proporcional às linhas da primeira. */
export function RankingDeRotas({ rotas }: { rotas: RotaDoPainel[] }) {
  if (rotas.length === 0) {
    return (
      <EstadoVazio
        icone={Route}
        titulo="Nenhuma rota no período"
        descricao="As rotas aparecem quando houver solicitações enviadas."
        className="py-8"
      />
    );
  }
  const maiorQuantidadeDeLinhas = rotas[0]?.linhasSolicitadas ?? 1;

  return (
    <ol className="space-y-4">
      {rotas.map((rota, indice) => {
        const percentual = (rota.linhasSolicitadas / maiorQuantidadeDeLinhas) * PERCENTUAL_COMPLETO;
        return (
          <li key={`${rota.origemCd}-${rota.destinoCd}`} className="space-y-1.5">
            <div className="flex items-start justify-between gap-3 text-sm">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold text-muted-foreground tabular-nums">
                  {indice + 1}
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-1 font-medium">
                  <span className="truncate">
                    {formatarNomeDoCd({ codigo: rota.origemCd, nome: rota.origemNome })}
                  </span>
                  <ArrowRight
                    aria-label="para"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  <span className="truncate">
                    {formatarNomeDoCd({ codigo: rota.destinoCd, nome: rota.destinoNome })}
                  </span>
                </span>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular-nums">{formatarMoeda(rota.valorTransferido)}</p>
                <p className="text-xs text-muted-foreground">transferido</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-marca dark:bg-primary"
                  style={{ width: `${percentual}%` }}
                />
              </div>
              <p className="w-28 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {formatarNumero(rota.linhasSolicitadas)}{" "}
                {rota.linhasSolicitadas === 1 ? "linha" : "linhas"} ·{" "}
                {formatarNumero(rota.quantidadeSolicitada)} un.
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
