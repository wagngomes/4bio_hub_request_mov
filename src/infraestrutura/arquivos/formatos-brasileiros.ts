/**
 * Conversores dos formatos brasileiros que chegam nos arquivos do ERP.
 * Toda conversão de texto de arquivo para valor passa por aqui.
 */

export class ErroDeFormato extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroDeFormato";
  }
}

const VALORES_QUE_SIGNIFICAM_VAZIO = new Set(["", "-"]);
const VALORES_SIM = new Set(["S", "SIM"]);
const VALORES_NAO = new Set(["N", "NAO", "NÃO"]);

/** Remove espaços das pontas. "", "-" e ausente viram null. */
export function converterTextoOpcional(valor: string | null | undefined): string | null {
  const texto = (valor ?? "").trim();
  return VALORES_QUE_SIGNIFICAM_VAZIO.has(texto) ? null : texto;
}

/**
 * Número no formato pt-BR, com ou sem "R$":
 * "R$ 1.447,00" → 1447, "R$ -" → null, "0.000.000.000.000" → 0.
 */
export function converterNumeroBrasileiro(valor: string | null | undefined): number | null {
  const texto = converterTextoOpcional((valor ?? "").replace(/R\$/g, ""));
  if (texto === null) return null;

  const numeroNormalizado = texto.replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(numeroNormalizado)) {
    throw new ErroDeFormato(`número inválido: "${texto}"`);
  }
  return Number(numeroNormalizado);
}

export function converterInteiro(valor: string | null | undefined): number | null {
  const texto = converterTextoOpcional(valor);
  if (texto === null) return null;
  if (!/^\d+$/.test(texto)) {
    throw new ErroDeFormato(`inteiro inválido: "${texto}"`);
  }
  return Number(texto);
}

/** "S"/"SIM" → true, "N"/"NÃO" → false, vazio → null. */
export function converterSimNao(valor: string | null | undefined): boolean | null {
  const texto = converterTextoOpcional(valor)?.toUpperCase() ?? null;
  if (texto === null) return null;
  if (VALORES_SIM.has(texto)) return true;
  if (VALORES_NAO.has(texto)) return false;
  throw new ErroDeFormato(`esperado S ou N: "${texto}"`);
}

/** Data "DD/MM/AAAA" → "AAAA-MM-DD" (formato do banco). Vazio → null. */
export function converterDataBrasileira(valor: string | null | undefined): string | null {
  const texto = converterTextoOpcional(valor);
  if (texto === null) return null;

  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!partes) throw new ErroDeFormato(`data inválida (use DD/MM/AAAA): "${texto}"`);

  const [, dia, mes, ano] = partes;
  const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
  const existeNoCalendario =
    data.getUTCFullYear() === Number(ano) &&
    data.getUTCMonth() === Number(mes) - 1 &&
    data.getUTCDate() === Number(dia);
  if (!existeNoCalendario) throw new ErroDeFormato(`data inexistente: "${texto}"`);

  return `${ano}-${mes}-${dia}`;
}

/** Lê os bytes do arquivo como UTF-8; se não for UTF-8 válido, como cp1252 (padrão do Excel/ERP). */
export function decodificarTextoDoArquivo(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
