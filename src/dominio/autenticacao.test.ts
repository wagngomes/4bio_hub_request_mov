import { describe, expect, it } from "vitest";

import {
  calcularEmailTemDominioPermitido,
  criarEsquemaDeCriarConta,
  esquemaDeEntrar,
  esquemaDeRedefinirSenha,
  extrairDominioDoEmail,
  formatarDominiosParaExibicao,
  MENSAGEM_DE_SENHA_CURTA,
  MENSAGEM_DE_SENHAS_DIFERENTES,
} from "./autenticacao";

const DOMINIOS = ["4bio.com.br", "profarma.com.br"];

describe("extrairDominioDoEmail", () => {
  it("pega o que vem depois da última arroba, em minúsculas", () => {
    expect(extrairDominioDoEmail("Fulano@4BIO.com.br")).toBe("4bio.com.br");
    expect(extrairDominioDoEmail("sem-arroba")).toBe("");
  });
});

describe("calcularEmailTemDominioPermitido", () => {
  it("aceita os dois domínios, sem diferenciar maiúsculas", () => {
    expect(calcularEmailTemDominioPermitido("a@4bio.com.br", DOMINIOS)).toBe(true);
    expect(calcularEmailTemDominioPermitido("a@PROFARMA.com.br", DOMINIOS)).toBe(true);
  });

  it("recusa outros domínios e subdomínios, como o banco", () => {
    expect(calcularEmailTemDominioPermitido("a@gmail.com", DOMINIOS)).toBe(false);
    expect(calcularEmailTemDominioPermitido("a@sub.4bio.com.br", DOMINIOS)).toBe(false);
    expect(calcularEmailTemDominioPermitido("a@4bio.com.br.evil.com", DOMINIOS)).toBe(false);
  });
});

describe("formatarDominiosParaExibicao", () => {
  it("junta com vírgula e 'ou'", () => {
    expect(formatarDominiosParaExibicao(["4bio.com.br"])).toBe("@4bio.com.br");
    expect(formatarDominiosParaExibicao(DOMINIOS)).toBe("@4bio.com.br ou @profarma.com.br");
    expect(formatarDominiosParaExibicao(["a.com", "b.com", "c.com"])).toBe(
      "@a.com, @b.com ou @c.com",
    );
    expect(formatarDominiosParaExibicao([])).toBe("");
  });
});

describe("esquemaDeEntrar", () => {
  it("normaliza o e-mail e não valida tamanho de senha", () => {
    const resultado = esquemaDeEntrar.parse({ email: "  Fulano@4bio.com.br ", senha: "x" });
    expect(resultado.email).toBe("fulano@4bio.com.br");
  });
});

describe("criarEsquemaDeCriarConta", () => {
  const dadosValidos = {
    nome: "Fulano",
    email: "fulano@profarma.com.br",
    senha: "senha-forte",
    confirmacaoDaSenha: "senha-forte",
  };

  function mensagensDoCampo(dados: typeof dadosValidos, dominios: string[], campo: string) {
    const resultado = criarEsquemaDeCriarConta(dominios).safeParse(dados);
    if (resultado.success) return [];
    return resultado.error.issues
      .filter((problema) => problema.path[0] === campo)
      .map((problema) => problema.message);
  }

  it("aceita e-mail corporativo com senhas iguais", () => {
    expect(criarEsquemaDeCriarConta(DOMINIOS).safeParse(dadosValidos).success).toBe(true);
  });

  it("recusa domínio de fora, citando os domínios aceitos", () => {
    const dados = { ...dadosValidos, email: "fulano@gmail.com" };
    expect(mensagensDoCampo(dados, DOMINIOS, "email")).toEqual([
      "Use seu e-mail corporativo (@4bio.com.br ou @profarma.com.br).",
    ]);
  });

  it("sem lista de domínios, deixa a checagem para o banco", () => {
    const dados = { ...dadosValidos, email: "fulano@gmail.com" };
    expect(criarEsquemaDeCriarConta([]).safeParse(dados).success).toBe(true);
  });

  it("exige senha mínima e confirmação igual", () => {
    expect(
      mensagensDoCampo(
        { ...dadosValidos, senha: "curta", confirmacaoDaSenha: "curta" },
        DOMINIOS,
        "senha",
      ),
    ).toEqual([MENSAGEM_DE_SENHA_CURTA]);
    expect(
      mensagensDoCampo(
        { ...dadosValidos, confirmacaoDaSenha: "outra-senha" },
        DOMINIOS,
        "confirmacaoDaSenha",
      ),
    ).toEqual([MENSAGEM_DE_SENHAS_DIFERENTES]);
  });
});

describe("esquemaDeRedefinirSenha", () => {
  it("exige confirmação igual", () => {
    const resultado = esquemaDeRedefinirSenha.safeParse({
      senha: "senha-forte",
      confirmacaoDaSenha: "senha-fraca",
    });
    expect(resultado.success).toBe(false);
  });
});
