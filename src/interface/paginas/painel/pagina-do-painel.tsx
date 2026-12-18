import { useMemo, useState, type ReactNode } from "react";
import { PackageCheck, Timer, Wallet, WalletCards } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDadosDoPainel } from "@/aplicacao/hooks/use-painel";
import {
  MESES_DO_PERIODO_PADRAO_DO_PAINEL,
  QUANTIDADE_DE_ROTAS_NO_PAINEL,
} from "@/dominio/constantes";
import { formatarMoeda, formatarNumero } from "@/dominio/formatos";
import { calcularDataDeHojeNoSistema } from "@/dominio/operacao";
import {
  calcularMesDaData,
  calcularMesInicialDoPeriodo,
  calcularRotasMaisSolicitadas,
  calcularTemposMediosDasEtapas,
  filtrarPeloPeriodo,
  formatarDuracao,
  montarSerieMensal,
  PERIODOS_DO_PAINEL,
  somarProcessados,
  type DadosDoPainel,
  type PeriodoDoPainel,
} from "@/dominio/painel";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { CardDeIndicador } from "@/interface/comum/card-de-indicador";
import { FluxoDasEtapas } from "./fluxo-das-etapas";
import { GraficoDoValorPorMes } from "./grafico-do-valor-por-mes";
import { cn } from "@/lib/utils";
import { RankingDeRotas } from "./ranking-de-rotas";

function Secao({
  titulo,
  descricao,
  children,
  className,
}: {
  titulo: string;
  descricao: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card p-5 shadow-xs", className)}>
      <header className="mb-5">
        <h2 className="font-semibold tracking-tight">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{descricao}</p>
      </header>
      {children}
    </section>
  );
}

function plural(quantidade: number, singular: string, varios: string): string {
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? singular : varios}`;
}

/** Recorta os dados no período escolhido; tudo vem de uma leitura só. */
function calcularVisaoDoPeriodo(dados: DadosDoPainel, periodo: PeriodoDoPainel) {
  const hoje = calcularDataDeHojeNoSistema();
  const mesInicial = calcularMesInicialDoPeriodo(hoje, periodo);
  const processados = filtrarPeloPeriodo(dados.processados, mesInicial);
  return {
    temposMedios: calcularTemposMediosDasEtapas(filtrarPeloPeriodo(dados.tempos, mesInicial)),
    rotas: calcularRotasMaisSolicitadas(
      filtrarPeloPeriodo(dados.rotas, mesInicial),
      QUANTIDADE_DE_ROTAS_NO_PAINEL,
    ),
    serie: montarSerieMensal(processados, mesInicial, calcularMesDaData(hoje)),
    totais: somarProcessados(processados),
  };
}

export function PaginaDoPainel() {
  const [periodo, setPeriodo] = useState<PeriodoDoPainel>(MESES_DO_PERIODO_PADRAO_DO_PAINEL);
  const consulta = useDadosDoPainel();
  const dados = consulta.data;
  const visao = useMemo(
    () => (dados ? calcularVisaoDoPeriodo(dados, periodo) : null),
    [dados, periodo],
  );
  const estaCarregando = consulta.isPending;
  const atendimento = visao?.temposMedios.atendimento ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Visão geral das transferências</h2>
          <p className="text-sm text-muted-foreground">
            Tempos e valores das solicitações enviadas no período. Os números em aberto são de
            agora.
          </p>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={String(periodo)}
          onValueChange={(valor) => {
            const escolhido = PERIODOS_DO_PAINEL.find((opcao) => String(opcao.valor) === valor);
            if (escolhido) setPeriodo(escolhido.valor);
          }}
          aria-label="Período"
        >
          {PERIODOS_DO_PAINEL.map((opcao) => (
            <ToggleGroupItem
              key={opcao.rotulo}
              value={String(opcao.valor)}
              className="px-3 data-[state=on]:bg-marca data-[state=on]:text-white dark:data-[state=on]:bg-primary dark:data-[state=on]:text-primary-foreground"
            >
              {opcao.rotulo}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {consulta.isError && <AvisoDeErro mensagem={obterMensagemDoErro(consulta.error)} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CardDeIndicador
          rotulo="Tempo médio de atendimento"
          icone={Timer}
          estaCarregando={estaCarregando}
          valor={atendimento ? formatarDuracao(atendimento.mediaEmHoras) : null}
          complemento={
            atendimento
              ? `do envio à conclusão · ${plural(atendimento.quantidade, "solicitação", "solicitações")}`
              : null
          }
        />
        <CardDeIndicador
          rotulo="Itens transferidos"
          icone={PackageCheck}
          estaCarregando={estaCarregando}
          valor={visao ? formatarNumero(visao.totais.quantidadeTransferida) : null}
          complemento={
            visao
              ? `unidades · ${plural(visao.totais.linhasTransferidas, "linha transferida", "linhas transferidas")}`
              : null
          }
        />
        <CardDeIndicador
          rotulo="Valor transferido no período"
          icone={Wallet}
          estaCarregando={estaCarregando}
          valor={visao ? formatarMoeda(visao.totais.valorTransferido) : null}
          complemento={
            visao
              ? plural(
                  visao.totais.linhasNaoRealizadas,
                  "linha não realizada",
                  "linhas não realizadas",
                )
              : null
          }
        />
        <CardDeIndicador
          rotulo="Valor em aberto agora"
          icone={WalletCards}
          estaCarregando={estaCarregando}
          valor={dados ? formatarMoeda(dados.situacao.valorEmAberto) : null}
          complemento={
            dados
              ? `${plural(dados.situacao.linhasEmAberto, "linha", "linhas")} em ${plural(
                  dados.situacao.solicitacoesEmAberto,
                  "solicitação",
                  "solicitações",
                )}`
              : null
          }
        />
      </div>

      <Secao
        titulo="Fluxo da solicitação"
        descricao="Tempo médio em cada etapa, do rascunho à conclusão, e quanto está em cada uma agora."
      >
        <FluxoDasEtapas
          temposMedios={visao?.temposMedios ?? null}
          situacao={dados?.situacao ?? null}
        />
      </Secao>

      <div className="grid gap-6 xl:grid-cols-5">
        <Secao
          titulo="Valor transferido por mês"
          descricao="Pelo mês do fechamento da execução."
          className="xl:col-span-3"
        >
          {visao ? (
            <GraficoDoValorPorMes serie={visao.serie} />
          ) : (
            <Skeleton className="h-64 w-full" />
          )}
        </Secao>
        <Secao
          titulo="Rotas mais solicitadas"
          descricao="Por linhas solicitadas no período, com o valor já transferido."
          className="xl:col-span-2"
        >
          {visao ? (
            <RankingDeRotas rotas={visao.rotas} />
          ) : (
            <div className="space-y-4">
              {Array.from({ length: QUANTIDADE_DE_ROTAS_NO_PAINEL }, (_, indice) => (
                <Skeleton key={indice} className="h-10 w-full" />
              ))}
            </div>
          )}
        </Secao>
      </div>
    </div>
  );
}
