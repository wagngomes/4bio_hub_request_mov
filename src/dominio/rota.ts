import { z } from "zod";

import { SLA_MAXIMO_EM_DIAS_UTEIS } from "./constantes";
import { formatarNumero } from "./formatos";

/**
 * Rotas entre CDs (0015): só rota cadastrada e habilitada aceita linha nova; o
 * SLA em dias úteis dá a previsão de entrega da linha processada.
 */
export interface Rota {
  id: string;
  origemCd: string;
  destinoCd: string;
  estaHabilitada: boolean;
  slaEmDiasUteis: number | null;
}

/** O que vai para o banco (importar_rotas / salvar_rota). Origem e destino: código ou sigla. */
export interface RotaParaGravar {
  origem: string;
  destino: string;
  estaHabilitada: boolean;
  slaEmDiasUteis: number | null;
}

const TEXTOS_DE_SIM = ["sim", "s", "yes", "y", "true", "1", "habilitada", "habilitado"];
const TEXTOS_DE_NAO = ["nao", "n", "no", "false", "0", "desabilitada", "desabilitado"];

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** "Sim" / "não" / "N" / "true"... → boolean; outro texto → null. */
export function lerHabilitacao(texto: string): boolean | null {
  const normalizado = normalizarTexto(texto);
  if (TEXTOS_DE_SIM.includes(normalizado)) return true;
  if (TEXTOS_DE_NAO.includes(normalizado)) return false;
  return null;
}

/** "" → null (sem SLA); "3" → 3; inválido ou acima do máximo → undefined. */
export function lerSla(texto: string): number | null | undefined {
  const limpo = texto.trim();
  if (limpo === "") return null;
  if (!/^\d{1,4}$/.test(limpo)) return undefined;
  const valor = Number(limpo);
  return valor > SLA_MAXIMO_EM_DIAS_UTEIS ? undefined : valor;
}

export function descreverSla(sla: number | null): string {
  if (sla === null) return "Sem SLA";
  return `${formatarNumero(sla)} ${sla === 1 ? "dia útil" : "dias úteis"}`;
}

export function descreverHabilitacao(estaHabilitada: boolean): string {
  return estaHabilitada ? "Sim" : "Não";
}

/** Mesmas regras de calcular_erro_da_rota (o banco revalida). */
export const esquemaDaRota = z
  .object({
    origem: z.string().trim().min(1, "Escolha a origem."),
    destino: z.string().trim().min(1, "Escolha o destino."),
    estaHabilitada: z.boolean(),
    slaEmDiasUteis: z
      .number()
      .int("O SLA é um número inteiro.")
      .min(0, "O SLA não pode ser negativo.")
      .max(SLA_MAXIMO_EM_DIAS_UTEIS, `O SLA vai até ${SLA_MAXIMO_EM_DIAS_UTEIS} dias úteis.`)
      .nullable(),
  })
  .refine((rota) => rota.origem !== rota.destino, {
    message: "A origem deve ser diferente do destino.",
    path: ["destino"],
  })
  .refine((rota) => !rota.estaHabilitada || rota.slaEmDiasUteis !== null, {
    message: "Rota habilitada precisa de SLA.",
    path: ["slaEmDiasUteis"],
  });

export type FiltroDeRotas = "todas" | "habilitadas" | "desabilitadas";

export const ROTULO_DO_FILTRO_DE_ROTAS: Record<FiltroDeRotas, string> = {
  todas: "Todas",
  habilitadas: "Habilitadas",
  desabilitadas: "Desabilitadas",
};

/** Busca pelo código ou nome da origem ou do destino. */
export function filtrarRotas(
  rotas: readonly Rota[],
  filtro: FiltroDeRotas,
  busca: string,
  nomearCd: (codigo: string) => string,
): Rota[] {
  const termo = normalizarTexto(busca);
  return rotas.filter((rota) => {
    if (filtro === "habilitadas" && !rota.estaHabilitada) return false;
    if (filtro === "desabilitadas" && rota.estaHabilitada) return false;
    if (termo === "") return true;
    return [nomearCd(rota.origemCd), nomearCd(rota.destinoCd)].some((texto) =>
      normalizarTexto(texto).includes(termo),
    );
  });
}
