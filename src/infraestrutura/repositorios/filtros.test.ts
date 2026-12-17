import { describe, expect, it } from "vitest";

import { limparTermoDeBusca, montarBuscaPorTexto } from "./filtros";

describe("filtros de busca", () => {
  it("remove os caracteres especiais do PostgREST", () => {
    expect(limparTermoDeBusca(" abc,(def)%_* ")).toBe("abc def");
  });

  it("monta o ilike de cada coluna", () => {
    expect(montarBuscaPorTexto(["numero", "titulo"], "sol")).toBe(
      "numero.ilike.%sol%,titulo.ilike.%sol%",
    );
  });
});
