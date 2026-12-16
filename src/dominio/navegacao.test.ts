import { describe, expect, it } from "vitest";

import {
  calcularCaminhoInicialDoPerfil,
  listarNavegacaoDoPerfil,
  perfilPodeAcessar,
} from "./navegacao";

function caminhosDoPerfil(perfil: Parameters<typeof listarNavegacaoDoPerfil>[0]): string[] {
  return listarNavegacaoDoPerfil(perfil).flatMap((grupo) =>
    grupo.itens.map((item) => item.caminho),
  );
}

describe("listarNavegacaoDoPerfil", () => {
  it("comercial e planejamento veem só as solicitações", () => {
    expect(caminhosDoPerfil("comercial")).toEqual(["/", "/solicitacoes/nova"]);
    expect(caminhosDoPerfil("planejamento")).toEqual(["/", "/solicitacoes/nova"]);
  });

  it("operação vê só a operação", () => {
    expect(caminhosDoPerfil("operacao")).toEqual([
      "/operacao",
      "/operacao/lake",
      "/operacao/lotes",
    ]);
  });

  it("admin vê tudo", () => {
    expect(listarNavegacaoDoPerfil("admin").map((grupo) => grupo.titulo)).toEqual([
      "Solicitações",
      "Operação",
      "Administração",
    ]);
  });

  it("sem perfil não vê nada", () => {
    expect(listarNavegacaoDoPerfil(null)).toEqual([]);
  });
});

describe("calcularCaminhoInicialDoPerfil", () => {
  it.each([
    ["comercial", "/"],
    ["planejamento", "/"],
    ["admin", "/"],
    ["operacao", "/operacao"],
    [null, "/aguardando"],
  ] as const)("%s → %s", (perfil, caminho) => {
    expect(calcularCaminhoInicialDoPerfil(perfil)).toBe(caminho);
  });
});

describe("perfilPodeAcessar", () => {
  it("vale para as sub-rotas", () => {
    expect(perfilPodeAcessar("operacao", "/operacao/lotes")).toBe(true);
    expect(perfilPodeAcessar("comercial", "/solicitacoes/123")).toBe(true);
  });

  it("bloqueia o que não é do perfil", () => {
    expect(perfilPodeAcessar("comercial", "/operacao")).toBe(false);
    expect(perfilPodeAcessar("operacao", "/")).toBe(false);
    expect(perfilPodeAcessar("operacao", "/solicitacoes/nova")).toBe(false);
    expect(perfilPodeAcessar("planejamento", "/admin")).toBe(false);
  });

  it("sem perfil não acessa nada", () => {
    expect(perfilPodeAcessar(null, "/")).toBe(false);
  });
});
