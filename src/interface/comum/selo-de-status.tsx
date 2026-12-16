import { cn } from "@/lib/utils";
import {
  APARENCIA_DA_CONFERENCIA,
  APARENCIA_DO_STATUS_DA_LINHA,
  APARENCIA_DO_STATUS_DA_SOLICITACAO,
  type StatusDaLinha,
  type StatusDaSolicitacao,
  type TomDoStatus,
} from "@/dominio/status";

// Classes literais: o Tailwind só gera o que aparece escrito no código.
const CLASSES_DO_TOM: Record<TomDoStatus, { selo: string; ponto: string }> = {
  neutro: { selo: "bg-status-neutro/12 text-status-neutro", ponto: "bg-status-neutro" },
  inativo: { selo: "bg-status-inativo/12 text-status-inativo", ponto: "bg-status-inativo" },
  enviado: { selo: "bg-status-enviado/12 text-status-enviado", ponto: "bg-status-enviado" },
  andamento: { selo: "bg-status-andamento/12 text-status-andamento", ponto: "bg-status-andamento" },
  sucesso: { selo: "bg-status-sucesso/12 text-status-sucesso", ponto: "bg-status-sucesso" },
  pendencia: { selo: "bg-status-pendencia/12 text-status-pendencia", ponto: "bg-status-pendencia" },
  falha: { selo: "bg-status-falha/12 text-status-falha", ponto: "bg-status-falha" },
  conferencia: {
    selo: "bg-status-conferencia/12 text-status-conferencia",
    ponto: "bg-status-conferencia",
  },
};

interface PropriedadesDoSeloDeStatus {
  tom: TomDoStatus;
  rotulo: string;
  className?: string;
}

/** Selo suave: fundo a 12% da cor, texto forte e ponto colorido. */
export function SeloDeStatus({ tom, rotulo, className }: PropriedadesDoSeloDeStatus) {
  const classes = CLASSES_DO_TOM[tom];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        classes.selo,
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", classes.ponto)} />
      {rotulo}
    </span>
  );
}

export function SeloDoStatusDaSolicitacao({ status }: { status: StatusDaSolicitacao }) {
  return <SeloDeStatus {...APARENCIA_DO_STATUS_DA_SOLICITACAO[status]} />;
}

interface PropriedadesDoSeloDaLinha {
  status: StatusDaLinha;
  estaEmConferencia?: boolean;
}

/** Status da linha; com resultado ainda não fechado, mostra também "Em conferência". */
export function SeloDoStatusDaLinha({
  status,
  estaEmConferencia = false,
}: PropriedadesDoSeloDaLinha) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <SeloDeStatus {...APARENCIA_DO_STATUS_DA_LINHA[status]} />
      {estaEmConferencia && <SeloDeStatus {...APARENCIA_DA_CONFERENCIA} />}
    </span>
  );
}
