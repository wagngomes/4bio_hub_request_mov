import {
  HORAS_POR_DIA,
  MESES_DOS_PERIODOS_DO_PAINEL,
  MESES_POR_ANO,
  MINUTOS_POR_HORA,
} from "./constantes";
import { formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "./formatos";

/**
 * Dashboard. As views da 0011 devolvem somas e contagens por mês; aqui ficam
 * só a escolha do período e a soma dos meses (média = soma das horas /
 * quantidade, nunca média de médias).
 */

/** Espelho das etapas de painel_tempo_das_etapas, na ordem do fluxo. */
export const ETAPAS_DO_FLUXO = ["rascunho", "fila", "lote", "conferencia", "atendimento"] as const;
export type EtapaDoFluxo = (typeof ETAPAS_DO_FLUXO)[number];

/** Como cada etapa aparece no fluxo do dashboard. */
export const APRESENTACAO_DAS_ETAPAS: Record<EtapaDoFluxo, { rotulo: string; descricao: string }> =
  {
    rascunho: { rotulo: "Rascunho", descricao: "Da criação ao envio da solicitação" },
    fila: {
      rotulo: "Fila da operação",
      descricao: "Do envio até a linha entrar em lote ou ser processada na tela",
    },
    lote: { rotulo: "Em lote", descricao: "Da criação do lote ao retorno do Excel" },
    conferencia: { rotulo: "Conferência", descricao: "Do retorno do Excel ao fechamento" },
    atendimento: { rotulo: "Concluída", descricao: "Tempo total, do envio à conclusão" },
  };

export interface TempoDaEtapaNoMes {
  mes: string;
  etapa: EtapaDoFluxo;
  quantidade: number;
  somaDasHoras: number;
}

export interface SituacaoAtualDoPainel {
  solicitacoesEmRascunho: number;
  linhasNaFila: number;
  linhasEmLote: number;
  linhasEmConferencia: number;
  solicitacoesConcluidas: number;
  solicitacoesEmAberto: number;
  linhasEmAberto: number;
  valorEmAberto: number;
}

export interface RotaNoMes {
  mes: string;
  origemCd: string;
  origemNome: string;
  destinoCd: string;
  destinoNome: string;
  linhasSolicitadas: number;
  quantidadeSolicitada: number;
  valorSolicitado: number;
  quantidadeTransferida: number;
  valorTransferido: number;
}

export interface ProcessadoNoMes {
  mes: string;
  linhasProcessadas: number;
  linhasTransferidas: number;
  linhasNaoRealizadas: number;
  quantidadeTransferida: number;
  valorTransferido: number;
}

export interface DadosDoPainel {
  tempos: TempoDaEtapaNoMes[];
  situacao: SituacaoAtualDoPainel;
  rotas: RotaNoMes[];
  processados: ProcessadoNoMes[];
}

// ------------------------------------------------------------------ período

export type PeriodoDoPainel = (typeof MESES_DOS_PERIODOS_DO_PAINEL)[number] | "tudo";

export const PERIODOS_DO_PAINEL: readonly { valor: PeriodoDoPainel; rotulo: string }[] = [
  ...MESES_DOS_PERIODOS_DO_PAINEL.map((meses) => ({
    valor: meses,
    rotulo: `${meses} meses`,
  })),
  { valor: "tudo", rotulo: "Tudo" },
];

function separarMes(mes: string): { ano: number; mes: number } {
  const [ano, numeroDoMes] = mes.split("-").map(Number);
  return { ano: ano ?? 0, mes: numeroDoMes ?? 1 };
}

function montarMes(ano: number, mes: number): string {
  return `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-01`;
}

/** "2026-12-18" → "2026-12-01". */
export function calcularMesDaData(data: string): string {
  const { ano, mes } = separarMes(data);
  return montarMes(ano, mes);
}

/** Soma (ou subtrai) meses: ("2026-03-01", -3) → "2025-12-01". */
export function somarMeses(mes: string, quantidade: number): string {
  const partes = separarMes(mes);
  const indice = partes.ano * MESES_POR_ANO + (partes.mes - 1) + quantidade;
  return montarMes(Math.floor(indice / MESES_POR_ANO), (indice % MESES_POR_ANO) + 1);
}

/** Primeiro mês do período, contando o mês atual. "tudo" → null (sem corte). */
export function calcularMesInicialDoPeriodo(
  hojeNoSistema: string,
  periodo: PeriodoDoPainel,
): string | null {
  if (periodo === "tudo") return null;
  return somarMeses(calcularMesDaData(hojeNoSistema), -(periodo - 1));
}

export function filtrarPeloPeriodo<Linha extends { mes: string }>(
  linhas: readonly Linha[],
  mesInicial: string | null,
): Linha[] {
  if (mesInicial === null) return [...linhas];
  return linhas.filter((linha) => linha.mes >= mesInicial);
}

// ------------------------------------------------------------------ tempos

export interface TempoMedioDaEtapa {
  mediaEmHoras: number | null;
  quantidade: number;
}

export function calcularTemposMediosDasEtapas(
  tempos: readonly TempoDaEtapaNoMes[],
): Record<EtapaDoFluxo, TempoMedioDaEtapa> {
  const somas = Object.fromEntries(
    ETAPAS_DO_FLUXO.map((etapa) => [etapa, { horas: 0, quantidade: 0 }]),
  ) as Record<EtapaDoFluxo, { horas: number; quantidade: number }>;
  for (const tempo of tempos) {
    somas[tempo.etapa].horas += tempo.somaDasHoras;
    somas[tempo.etapa].quantidade += tempo.quantidade;
  }
  return Object.fromEntries(
    ETAPAS_DO_FLUXO.map((etapa) => {
      const { horas, quantidade } = somas[etapa];
      return [etapa, { mediaEmHoras: quantidade > 0 ? horas / quantidade : null, quantidade }];
    }),
  ) as Record<EtapaDoFluxo, TempoMedioDaEtapa>;
}

const CASAS_DECIMAIS_DA_DURACAO = 1;

/** 0,4 h → "24 min"; 5,25 h → "5,3 h"; 60 h → "2,5 dias"; null → "—". */
export function formatarDuracao(horas: number | null): string {
  if (horas === null) return TEXTO_PARA_VALOR_AUSENTE;
  if (horas < 1) return `${formatarNumero(Math.round(horas * MINUTOS_POR_HORA))} min`;
  if (horas < HORAS_POR_DIA) return `${formatarNumeroCurto(horas)} h`;
  const dias = horas / HORAS_POR_DIA;
  return `${formatarNumeroCurto(dias)} ${dias < 2 ? "dia" : "dias"}`;
}

/** Uma casa decimal, sem ",0": 5 → "5"; 5,25 → "5,3". */
function formatarNumeroCurto(valor: number): string {
  const arredondado = Number(valor.toFixed(CASAS_DECIMAIS_DA_DURACAO));
  return formatarNumero(arredondado, Number.isInteger(arredondado) ? 0 : CASAS_DECIMAIS_DA_DURACAO);
}

// ------------------------------------------------------------------ rotas

export type RotaDoPainel = Omit<RotaNoMes, "mes">;

/** Soma os meses de cada rota e devolve as mais solicitadas (linhas, depois valor). */
export function calcularRotasMaisSolicitadas(
  rotas: readonly RotaNoMes[],
  limite: number,
): RotaDoPainel[] {
  const porRota = new Map<string, RotaDoPainel>();
  for (const { mes: _mes, ...rota } of rotas) {
    const chave = `${rota.origemCd}→${rota.destinoCd}`;
    const acumulada = porRota.get(chave);
    if (!acumulada) {
      porRota.set(chave, { ...rota });
      continue;
    }
    acumulada.linhasSolicitadas += rota.linhasSolicitadas;
    acumulada.quantidadeSolicitada += rota.quantidadeSolicitada;
    acumulada.valorSolicitado += rota.valorSolicitado;
    acumulada.quantidadeTransferida += rota.quantidadeTransferida;
    acumulada.valorTransferido += rota.valorTransferido;
  }
  return [...porRota.values()]
    .sort(
      (primeira, segunda) =>
        segunda.linhasSolicitadas - primeira.linhasSolicitadas ||
        segunda.valorTransferido - primeira.valorTransferido,
    )
    .slice(0, limite);
}

// ------------------------------------------------------------------ processado

export type ProcessadoDoPeriodo = Omit<ProcessadoNoMes, "mes">;

function processadoVazio(): ProcessadoDoPeriodo {
  return {
    linhasProcessadas: 0,
    linhasTransferidas: 0,
    linhasNaoRealizadas: 0,
    quantidadeTransferida: 0,
    valorTransferido: 0,
  };
}

/** Um ponto por mês, do início ao mês atual, com zero nos meses sem execução. */
export function montarSerieMensal(
  processados: readonly ProcessadoNoMes[],
  mesInicial: string | null,
  mesAtual: string,
): ProcessadoNoMes[] {
  const porMes = new Map(processados.map((processado) => [processado.mes, processado]));
  const primeiroComDados = [...porMes.keys()].sort()[0];
  let mes =
    mesInicial ?? (primeiroComDados && primeiroComDados < mesAtual ? primeiroComDados : mesAtual);
  const serie: ProcessadoNoMes[] = [];
  while (mes <= mesAtual) {
    serie.push(porMes.get(mes) ?? { mes, ...processadoVazio() });
    mes = somarMeses(mes, 1);
  }
  return serie;
}

export function somarProcessados(processados: readonly ProcessadoNoMes[]): ProcessadoDoPeriodo {
  return processados.reduce((total, processado) => {
    total.linhasProcessadas += processado.linhasProcessadas;
    total.linhasTransferidas += processado.linhasTransferidas;
    total.linhasNaoRealizadas += processado.linhasNaoRealizadas;
    total.quantidadeTransferida += processado.quantidadeTransferida;
    total.valorTransferido += processado.valorTransferido;
    return total;
  }, processadoVazio());
}

const NOMES_CURTOS_DOS_MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;
const NOMES_DOS_MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "2026-03-01" → "mar/26". */
export function formatarMesCurto(mes: string): string {
  const partes = separarMes(mes);
  return `${NOMES_CURTOS_DOS_MESES[partes.mes - 1]}/${String(partes.ano).slice(-2)}`;
}

/** "2026-03-01" → "março de 2026". */
export function formatarMesPorExtenso(mes: string): string {
  const partes = separarMes(mes);
  return `${NOMES_DOS_MESES[partes.mes - 1]} de ${partes.ano}`;
}
