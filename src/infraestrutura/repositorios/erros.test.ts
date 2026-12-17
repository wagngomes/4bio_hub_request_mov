import { describe, expect, it } from "vitest";

import { CODIGO_DE_ERRO_INESPERADO, ErroDeNegocio, traduzirErroDoBanco } from "./erros";

describe("traduzirErroDoBanco", () => {
  it("separa código e mensagem do erro de negócio", () => {
    const erro = traduzirErroDoBanco({
      message: "SOL_LIMITE_LINHAS: A solicitação já tem 30 linhas.",
    });
    expect(erro.codigo).toBe("SOL_LIMITE_LINHAS");
    expect(erro.message).toBe("A solicitação já tem 30 linhas.");
  });

  it("erro sem código vira inesperado, sem vazar detalhe técnico", () => {
    const erro = traduzirErroDoBanco({ message: 'relation "x" does not exist' });
    expect(erro.codigo).toBe(CODIGO_DE_ERRO_INESPERADO);
    expect(erro.message).not.toContain("relation");
    expect(traduzirErroDoBanco(null).codigo).toBe(CODIGO_DE_ERRO_INESPERADO);
  });

  it("mantém um ErroDeNegocio já traduzido", () => {
    const original = new ErroDeNegocio("X", "y");
    expect(traduzirErroDoBanco(original)).toBe(original);
  });
});
