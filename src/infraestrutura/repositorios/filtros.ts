/** Tira os caracteres que mudam o sentido do filtro do PostgREST (, ( ) % _ * \). */
export function limparTermoDeBusca(busca: string): string {
  return busca
    .replace(/[,()%_*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "coluna.ilike.%termo%" para cada coluna, prontos para o .or() do PostgREST. */
export function montarBuscaPorTexto(colunas: readonly string[], termo: string): string {
  return colunas.map((coluna) => `${coluna}.ilike.%${termo}%`).join(",");
}
