import { CheckCircle2, Clock, Hourglass, Send, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useIndicadoresDoInicio } from "@/aplicacao/hooks/use-solicitacoes";
import { DIAS_DA_JANELA_DE_CONCLUIDAS } from "@/dominio/constantes";
import { formatarDias, formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { formatarNumeroDaSolicitacao } from "@/dominio/solicitacao";

export function CardsDeIndicadores() {
  const indicadores = useIndicadoresDoInicio();
  const dados = indicadores.data;
  const maisAntiga = dados?.maisAntigaEmAberto ?? null;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <CardDeIndicador
        rotulo="Enviadas, aguardando a operação"
        icone={Send}
        estaCarregando={indicadores.isPending}
        valor={dados ? formatarNumero(dados.enviadas) : null}
      />
      <CardDeIndicador
        rotulo="Em execução"
        icone={Hourglass}
        estaCarregando={indicadores.isPending}
        valor={dados ? formatarNumero(dados.emExecucao) : null}
      />
      <CardDeIndicador
        rotulo={`Concluídas nos últimos ${DIAS_DA_JANELA_DE_CONCLUIDAS} dias`}
        icone={CheckCircle2}
        estaCarregando={indicadores.isPending}
        valor={dados ? formatarNumero(dados.concluidasNaJanela) : null}
      />
      <CardDeIndicador
        rotulo="Mais antiga em aberto"
        icone={Clock}
        estaCarregando={indicadores.isPending}
        valor={maisAntiga ? formatarDias(maisAntiga.diasEmAberto) : TEXTO_PARA_VALOR_AUSENTE}
        complemento={
          maisAntiga ? (
            <span className="font-mono">{formatarNumeroDaSolicitacao(maisAntiga.numero)}</span>
          ) : null
        }
      />
    </div>
  );
}

interface PropriedadesDoCardDeIndicador {
  rotulo: string;
  icone: LucideIcon;
  estaCarregando: boolean;
  valor: string | null;
  complemento?: ReactNode;
}

function CardDeIndicador({
  rotulo,
  icone: Icone,
  estaCarregando,
  valor,
  complemento,
}: PropriedadesDoCardDeIndicador) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{rotulo}</p>
        <Icone aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </div>
      {estaCarregando ? (
        <Skeleton className="mt-2 h-9 w-16" />
      ) : (
        <p className="mt-1 text-3xl font-semibold text-marca-escura tabular-nums dark:text-foreground">
          {valor}
        </p>
      )}
      {complemento && <p className="mt-1 text-xs text-muted-foreground">{complemento}</p>}
    </div>
  );
}
