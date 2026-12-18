import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatarNumero } from "@/dominio/formatos";
import {
  APRESENTACAO_DAS_ETAPAS,
  ETAPAS_DO_FLUXO,
  formatarDuracao,
  type EtapaDoFluxo,
  type SituacaoAtualDoPainel,
  type TempoMedioDaEtapa,
} from "@/dominio/painel";

interface PropriedadesDoFluxo {
  temposMedios: Record<EtapaDoFluxo, TempoMedioDaEtapa> | null;
  situacao: SituacaoAtualDoPainel | null;
}

function descreverQuantidadeAgora(etapa: EtapaDoFluxo, situacao: SituacaoAtualDoPainel): string {
  const textos: Record<EtapaDoFluxo, [number, string, string]> = {
    rascunho: [situacao.solicitacoesEmRascunho, "rascunho seu", "rascunhos seus"],
    fila: [situacao.linhasNaFila, "linha na fila", "linhas na fila"],
    lote: [situacao.linhasEmLote, "linha em lote", "linhas em lote"],
    conferencia: [situacao.linhasEmConferencia, "linha em conferência", "linhas em conferência"],
    atendimento: [situacao.solicitacoesConcluidas, "concluída no total", "concluídas no total"],
  };
  const [quantidade, singular, plural] = textos[etapa];
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? singular : plural}`;
}

/** As etapas da solicitação, numeradas e ligadas por uma linha, com o tempo médio de cada uma. */
export function FluxoDasEtapas({ temposMedios, situacao }: PropriedadesDoFluxo) {
  return (
    <ol className="relative grid gap-6 lg:grid-cols-5 lg:gap-4">
      {/* Linha que liga os círculos (só lado a lado). */}
      <div
        aria-hidden="true"
        className="absolute top-5 right-[10%] left-[10%] hidden h-0.5 bg-marca/25 lg:block dark:bg-primary/30"
      />
      {ETAPAS_DO_FLUXO.map((etapa, indice) => {
        const apresentacao = APRESENTACAO_DAS_ETAPAS[etapa];
        const tempo = temposMedios?.[etapa] ?? null;
        const eAUltima = etapa === "atendimento";
        return (
          <li
            key={etapa}
            className="relative flex gap-4 lg:flex-col lg:items-center lg:gap-3 lg:text-center"
          >
            <span
              className={cn(
                "relative grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold ring-4 ring-card",
                eAUltima
                  ? "bg-marca-destaque text-marca-escura"
                  : "bg-marca text-white dark:bg-primary dark:text-primary-foreground",
              )}
            >
              {indice + 1}
            </span>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{apresentacao.rotulo}</p>
              {tempo === null ? (
                <Skeleton className="h-7 w-20 lg:mx-auto" />
              ) : (
                <p className="text-2xl font-semibold tracking-tight text-marca-escura tabular-nums dark:text-foreground">
                  {formatarDuracao(tempo.mediaEmHoras)}
                </p>
              )}
              <p className="text-xs text-muted-foreground">{apresentacao.descricao}</p>
              {situacao && (
                <p className="inline-flex rounded-full bg-marca/10 px-2 py-0.5 text-xs font-medium text-marca tabular-nums dark:bg-primary/15 dark:text-primary">
                  {descreverQuantidadeAgora(etapa, situacao)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
