import { describe, expect, it } from "vitest";

import {
  CODIGO_DE_ERRO_DA_CONFIGURACAO_DO_EMAIL,
  lerConfiguracaoDoEmail,
} from "./configuracao-do-email";

const ORIGEM = "https://app.exemplo.com.br";

describe("lerConfiguracaoDoEmail", () => {
  it("lê chave e remetente; sem URL_DO_APLICATIVO, usa a origem da requisição", () => {
    expect(
      lerConfiguracaoDoEmail(
        { RESEND_API_KEY: " re_x ", EMAIL_REMETENTE: "4BIO <avisos@exemplo.com.br>" },
        ORIGEM,
      ),
    ).toEqual({
      chaveDoResend: "re_x",
      remetente: "4BIO <avisos@exemplo.com.br>",
      urlDoAplicativo: ORIGEM,
    });
  });

  it("URL_DO_APLICATIVO tem prioridade", () => {
    expect(
      lerConfiguracaoDoEmail(
        { RESEND_API_KEY: "re_x", EMAIL_REMETENTE: "a@b.com", URL_DO_APLICATIVO: "https://outro" },
        ORIGEM,
      ).urlDoAplicativo,
    ).toBe("https://outro");
  });

  it("lista o que falta", () => {
    expect(() => lerConfiguracaoDoEmail({ RESEND_API_KEY: "  " }, ORIGEM)).toThrow(
      `${CODIGO_DE_ERRO_DA_CONFIGURACAO_DO_EMAIL}: faltam as variáveis do servidor RESEND_API_KEY, EMAIL_REMETENTE.`,
    );
  });
});
