import type { TomDoStatus } from "./status";

/**
 * Visual comum dos e-mails. Cliente de e-mail não lê CSS externo nem variáveis,
 * então os tokens do style.md vão escritos aqui, uma vez só.
 */
export const CORES_DO_EMAIL = {
  marca: "#386b3d",
  marcaEscura: "#24472a",
  marcaClara: "#eef4ee",
  texto: "#1d1d1b",
  textoSecundario: "#6b7280",
  textoSobreMarca: "#ffffff",
  borda: "#e5e7eb",
  fundo: "#f4f6f4",
  card: "#ffffff",
} as const;

/** Espelho dos tokens --status-* (tema claro) de styles.css. */
export const COR_DO_TOM_NO_EMAIL: Record<TomDoStatus, string> = {
  neutro: "#4b5563",
  inativo: "#52525b",
  enviado: "#44607f",
  andamento: "#a14b06",
  sucesso: "#137034",
  pendencia: "#b03a0a",
  falha: "#b91c1c",
  conferencia: "#6d28d9",
};

/** Inter quando o cliente carrega fontes externas (Gmail, Apple Mail); senão Arial (Outlook). */
export const ENDERECO_DA_FONTE_DO_EMAIL =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap";
export const FONTE_DO_EMAIL = "Inter,Arial,Helvetica,sans-serif";

export const NOME_DO_SISTEMA = "4BIO · Transferências entre CDs";

export const AVISO_DE_EMAIL_AUTOMATICO = "E-mail automático. Não responda.";

const ENTIDADES_DO_HTML: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (caractere) => ENTIDADES_DO_HTML[caractere] ?? caractere);
}

/** "https://app.exemplo.com/" + "/solicitacoes/x" sem barra dupla. */
export function montarEnderecoNoAplicativo(urlDoAplicativo: string, caminho: string): string {
  return `${urlDoAplicativo.replace(/\/+$/, "")}${caminho}`;
}

/** Botão compatível com clientes de e-mail. */
export function montarBotaoDoEmail(rotulo: string, endereco: string): string {
  return `<a href="${escaparHtml(endereco)}" style="display:inline-block;background:${CORES_DO_EMAIL.marca};color:${CORES_DO_EMAIL.textoSobreMarca};text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600;">${escaparHtml(rotulo)}</a>`;
}

/** Selo de status (fundo claro, texto no tom). */
export function montarSeloDoEmail(rotulo: string, tom: TomDoStatus): string {
  const cor = COR_DO_TOM_NO_EMAIL[tom];
  return `<span style="display:inline-block;white-space:nowrap;padding:2px 8px;border-radius:999px;border:1px solid ${cor};color:${cor};font-size:11px;font-weight:600;">${escaparHtml(rotulo)}</span>`;
}
