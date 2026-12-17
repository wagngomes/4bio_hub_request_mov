import { describe, expect, it } from "vitest";

import { ERROS_DE_AUTENTICACAO, traduzirErroDeAutenticacao } from "./erros-de-autenticacao";

describe("traduzirErroDeAutenticacao", () => {
  it("login inválido é sempre genérico", () => {
    const erro = traduzirErroDeAutenticacao({ code: "invalid_credentials", status: 400 }, "entrar");
    expect(erro.message).toBe("E-mail ou senha inválidos.");
  });

  it("e-mail não confirmado tem aviso próprio", () => {
    expect(traduzirErroDeAutenticacao({ code: "email_not_confirmed" }, "entrar").codigo).toBe(
      ERROS_DE_AUTENTICACAO.emailNaoConfirmado.codigo,
    );
  });

  it("recusa do trigger de domínio vira cadastro recusado", () => {
    const erro = traduzirErroDeAutenticacao(
      { status: 500, message: "Database error saving new user" },
      "criar-conta",
    );
    expect(erro.codigo).toBe(ERROS_DE_AUTENTICACAO.cadastroRecusado.codigo);
  });

  it("limite de tentativas e link expirado", () => {
    expect(traduzirErroDeAutenticacao({ status: 429 }, "entrar").codigo).toBe(
      ERROS_DE_AUTENTICACAO.muitasTentativas.codigo,
    );
    expect(
      traduzirErroDeAutenticacao({ code: "session_not_found" }, "redefinir-senha").codigo,
    ).toBe(ERROS_DE_AUTENTICACAO.linkInvalido.codigo);
  });

  it("falha de rede não se passa por senha errada", () => {
    expect(traduzirErroDeAutenticacao(new TypeError("Failed to fetch"), "entrar").codigo).toBe(
      ERROS_DE_AUTENTICACAO.falhaInesperada.codigo,
    );
  });
});
