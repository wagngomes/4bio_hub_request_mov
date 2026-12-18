import { CheckCircle2, Clock, Hourglass, Send } from "lucide-react";

import { useIndicadoresDoInicio } from "@/aplicacao/hooks/use-solicitacoes";
import { DIAS_DA_JANELA_DE_CONCLUIDAS } from "@/dominio/constantes";
import { formatarDias, formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { formatarNumeroDaSolicitacao } from "@/dominio/solicitacao";
import { CardDeIndicador } from "@/interface/comum/card-de-indicador";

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
