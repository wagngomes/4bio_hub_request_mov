/**
 * Erro com código de negócio. O banco lança "CODIGO: mensagem"
 * (lancar_erro_de_negocio); o repositório converte para esta classe, e a
 * interface decide pelo código e mostra a mensagem.
 */
export class ErroDeNegocio extends Error {
  readonly codigo: string;

  constructor(codigo: string, mensagem: string) {
    super(mensagem);
    this.name = "ErroDeNegocio";
    this.codigo = codigo;
  }
}

export const CODIGO_DE_ERRO_INESPERADO = "ERRO_INESPERADO";
const MENSAGEM_DE_ERRO_INESPERADO = "Algo deu errado. Tente de novo em instantes.";

const FORMATO_DO_ERRO_DE_NEGOCIO = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s;

/** Converte qualquer erro vindo do Supabase em ErroDeNegocio. */
export function traduzirErroDoBanco(erro: unknown): ErroDeNegocio {
  if (erro instanceof ErroDeNegocio) return erro;
  const mensagem =
    typeof erro === "object" &&
    erro !== null &&
    "message" in erro &&
    typeof erro.message === "string"
      ? erro.message
      : "";
  const partes = FORMATO_DO_ERRO_DE_NEGOCIO.exec(mensagem);
  if (partes?.[1] && partes[2]) return new ErroDeNegocio(partes[1], partes[2]);
  return new ErroDeNegocio(CODIGO_DE_ERRO_INESPERADO, MENSAGEM_DE_ERRO_INESPERADO);
}

/** Texto para mostrar ao usuário, qualquer que seja o erro. */
export function obterMensagemDoErro(erro: unknown): string {
  return traduzirErroDoBanco(erro).message;
}
