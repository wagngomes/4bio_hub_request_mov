import {
  DIAS_PARA_ALERTA_AMBAR,
  DIAS_PARA_ALERTA_VERMELHO,
  FUSO_HORARIO_DO_SISTEMA,
} from "./constantes";

const LOCALIDADE = "pt-BR";
export const TEXTO_PARA_VALOR_AUSENTE = "—";

const formatadorDeMoeda = new Intl.NumberFormat(LOCALIDADE, { style: "currency", currency: "BRL" });
const formatadorDeMoedaSemCentavos = new Intl.NumberFormat(LOCALIDADE, {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const formatadorDeMoedaCompacta = new Intl.NumberFormat(LOCALIDADE, {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const formatadorDeDataHora = new Intl.DateTimeFormat(LOCALIDADE, {
  timeZone: FUSO_HORARIO_DO_SISTEMA,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const formatadorDeHora = new Intl.DateTimeFormat(LOCALIDADE, {
  timeZone: FUSO_HORARIO_DO_SISTEMA,
  hour: "2-digit",
  minute: "2-digit",
});

function estaAusente(valor: number | null | undefined): valor is null | undefined {
  return valor === null || valor === undefined || Number.isNaN(valor);
}

/** 1447 → "1.447"; com casas: 1447.5 → "1.447,50". */
export function formatarNumero(valor: number | null | undefined, casasDecimais = 0): string {
  if (estaAusente(valor)) return TEXTO_PARA_VALOR_AUSENTE;
  return valor.toLocaleString(LOCALIDADE, {
    minimumFractionDigits: casasDecimais,
    maximumFractionDigits: casasDecimais,
  });
}

/** 1447 → "R$ 1.447,00". */
export function formatarMoeda(valor: number | null | undefined): string {
  if (estaAusente(valor)) return TEXTO_PARA_VALOR_AUSENTE;
  return formatadorDeMoeda.format(valor);
}

/** Listas: 1447,50 → "R$ 1.448" (arredonda; o valor exato fica no detalhe). */
export function formatarMoedaSemCentavos(valor: number | null | undefined): string {
  if (estaAusente(valor)) return TEXTO_PARA_VALOR_AUSENTE;
  return formatadorDeMoedaSemCentavos.format(valor);
}

/** Eixos e cards: 1.500.000 → "R$ 1,5 mi"; 50.000 → "R$ 50 mil". */
export function formatarMoedaCompacta(valor: number | null | undefined): string {
  if (estaAusente(valor)) return TEXTO_PARA_VALOR_AUSENTE;
  return formatadorDeMoedaCompacta.format(valor);
}

/** Data do banco ("AAAA-MM-DD", sem fuso) → "DD/MM/AAAA". */
export function formatarData(data: string | null | undefined): string {
  if (!data) return TEXTO_PARA_VALOR_AUSENTE;
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(data);
  if (!partes) return TEXTO_PARA_VALOR_AUSENTE;
  const [, ano, mes, dia] = partes;
  return `${dia}/${mes}/${ano}`;
}

/** Instante (timestamptz) → "DD/MM/AAAA HH:mm" no horário de Brasília. */
export function formatarDataHora(instante: string | Date | null | undefined): string {
  if (!instante) return TEXTO_PARA_VALOR_AUSENTE;
  const data = typeof instante === "string" ? new Date(instante) : instante;
  if (Number.isNaN(data.getTime())) return TEXTO_PARA_VALOR_AUSENTE;
  return formatadorDeDataHora.format(data).replace(",", "");
}

const formatadorDeDataDoSistema = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO_HORARIO_DO_SISTEMA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Instante → "AAAA-MM-DD" no horário de Brasília. */
export function calcularDataNoFusoDoSistema(instante: string | Date): string {
  return formatadorDeDataDoSistema.format(new Date(instante));
}

/** Instante → "HH:mm" no horário de Brasília. */
export function formatarHora(instante: string | Date | null | undefined): string {
  if (!instante) return TEXTO_PARA_VALOR_AUSENTE;
  const data = typeof instante === "string" ? new Date(instante) : instante;
  if (Number.isNaN(data.getTime())) return TEXTO_PARA_VALOR_AUSENTE;
  return formatadorDeHora.format(data);
}

export type NivelDeAlertaDosDias = "normal" | "ambar" | "vermelho";

/** Chip de dias em aberto: âmbar a partir de 3 dias, vermelho a partir de 7. */
export function calcularNivelDeAlertaDosDias(dias: number): NivelDeAlertaDosDias {
  if (dias >= DIAS_PARA_ALERTA_VERMELHO) return "vermelho";
  if (dias >= DIAS_PARA_ALERTA_AMBAR) return "ambar";
  return "normal";
}

/** "1 dia" / "5 dias". */
export function formatarDias(dias: number): string {
  return `${formatarNumero(dias)} ${dias === 1 ? "dia" : "dias"}`;
}

const PERCENTUAL_COMPLETO = 100;

/** 3 de 4 linhas → 75. Sem linhas → 0. */
export function calcularPercentualFinalizado(finalizadas: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(PERCENTUAL_COMPLETO, Math.round((finalizadas / total) * PERCENTUAL_COMPLETO));
}

/**
 * Valor digitado num formulário: aceita "1.447,50", "1447,50", "1447.50",
 * "R$ 1.447" e "1.447" (milhar). Vazio → null; inválido → undefined.
 */
export function converterValorDigitadoEmNumero(texto: string): number | null | undefined {
  const limpo = texto.replace(/R\$/g, "").replace(/\s/g, "");
  if (limpo === "") return null;

  let normalizado: string;
  if (limpo.includes(",")) {
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) {
    normalizado = limpo.replace(/\./g, "");
  } else {
    normalizado = limpo;
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return undefined;
  return Number(normalizado);
}

/** "Ana Paula Souza" → "AS"; "Ana" → "A". Para o avatar do usuário. */
export function calcularIniciaisDoNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? (partes.at(-1)?.[0] ?? "") : "";
  return `${primeira}${ultima}`.toUpperCase();
}
