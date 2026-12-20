import { describe, expect, it } from "vitest";

import {
  calcularCaminhoInicialDoPerfil,
  calcularCaminhoInicialDoUsuario,
  calcularDestinoSeguro,
  calcularRedirecionamentoDaAreaLogada,
  calcularTituloDoCaminho,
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
    expect(caminhosDoPerfil("comercial")).toEqual([
      "/",
      "/painel",
      "/inicio",
      "/solicitacoes/nova",
    ]);
    expect(caminhosDoPerfil("planejamento")).toEqual([
      "/",
      "/painel",
      "/inicio",
      "/solicitacoes/nova",
    ]);
  });

  it("operação vê o dashboard e a operação", () => {
    expect(caminhosDoPerfil("operacao")).toEqual([
      "/",
      "/painel",
      "/operacao",
      "/operacao/lake",
      "/operacao/lotes",
    ]);
  });

  it("admin vê tudo", () => {
    expect(listarNavegacaoDoPerfil("admin").map((grupo) => grupo.titulo)).toEqual([
      "Visão geral",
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
    ["operacao", "/"],
    [null, "/aguardando"],
  ] as const)("%s → %s", (perfil, caminho) => {
    expect(calcularCaminhoInicialDoPerfil(perfil)).toBe(caminho);
  });
});

describe("perfilPodeAcessar", () => {
  it("todos os perfis abrem o dashboard", () => {
    for (const perfil of ["comercial", "planejamento", "operacao", "admin"] as const) {
      expect(perfilPodeAcessar(perfil, "/painel")).toBe(true);
    }
  });

  it("vale para as sub-rotas", () => {
    expect(perfilPodeAcessar("operacao", "/operacao/lotes")).toBe(true);
    expect(perfilPodeAcessar("comercial", "/solicitacoes/123")).toBe(true);
  });

  it("a página de uma solicitação abre para todos; criar, só para os solicitantes", () => {
    expect(perfilPodeAcessar("operacao", "/solicitacoes/123")).toBe(true);
    expect(perfilPodeAcessar("planejamento", "/solicitacoes/nova")).toBe(true);
  });

  it("o portal abre para todos os perfis, e só com perfil", () => {
    for (const perfil of ["comercial", "planejamento", "operacao", "admin"] as const) {
      expect(perfilPodeAcessar(perfil, "/")).toBe(true);
    }
    expect(perfilPodeAcessar(null, "/")).toBe(false);
  });

  it("bloqueia o que não é do perfil", () => {
    expect(perfilPodeAcessar("comercial", "/operacao")).toBe(false);
    expect(perfilPodeAcessar("operacao", "/inicio")).toBe(false);
    expect(perfilPodeAcessar("operacao", "/solicitacoes/nova")).toBe(false);
    expect(perfilPodeAcessar("planejamento", "/admin")).toBe(false);
    expect(perfilPodeAcessar("operacao", "/relatorios")).toBe(false);
    expect(perfilPodeAcessar("admin", "/relatorios/novo")).toBe(true);
  });

  it("a prévia da tela de espera é só da administração", () => {
    expect(perfilPodeAcessar("admin", "/admin/tela-de-espera")).toBe(true);
    expect(perfilPodeAcessar("operacao", "/admin/tela-de-espera")).toBe(false);
    expect(perfilPodeAcessar("comercial", "/admin/tela-de-espera")).toBe(false);
  });

  it("sem perfil não acessa nada", () => {
    expect(perfilPodeAcessar(null, "/inicio")).toBe(false);
  });
});

describe("guarda da área logada", () => {
  const base = { id: "1", nome: "Fulano", email: "fulano@4bio.com.br", estaAtivo: true };
  const comercial = { ...base, perfil: "comercial" as const };
  const operacao = { ...base, perfil: "operacao" as const };
  const admin = { ...base, perfil: "admin" as const };
  const semPerfil = { ...base, perfil: null };
  const inativo = { ...comercial, estaAtivo: false };

  it("sem sessão vai para o login", () => {
    expect(calcularRedirecionamentoDaAreaLogada(null, "/")).toBe("/login");
    expect(calcularCaminhoInicialDoUsuario(null)).toBe("/login");
  });

  it("sem perfil ou inativo só vê /aguardando", () => {
    expect(calcularRedirecionamentoDaAreaLogada(semPerfil, "/")).toBe("/aguardando");
    expect(calcularRedirecionamentoDaAreaLogada(inativo, "/operacao")).toBe("/aguardando");
    expect(calcularCaminhoInicialDoUsuario(inativo)).toBe("/aguardando");
  });

  it("todo perfil entra pelo portal e volta a ele fora do seu alcance", () => {
    expect(calcularCaminhoInicialDoUsuario(comercial)).toBe("/");
    expect(calcularCaminhoInicialDoUsuario(operacao)).toBe("/");
    expect(calcularRedirecionamentoDaAreaLogada(comercial, "/operacao/lotes")).toBe("/");
    expect(calcularRedirecionamentoDaAreaLogada(operacao, "/inicio")).toBe("/");
    expect(calcularRedirecionamentoDaAreaLogada(operacao, "/admin")).toBe("/");
    expect(calcularRedirecionamentoDaAreaLogada(operacao, "/")).toBeNull();
  });

  it("libera o que o perfil pode abrir", () => {
    expect(calcularRedirecionamentoDaAreaLogada(comercial, "/solicitacoes/nova")).toBeNull();
    expect(calcularRedirecionamentoDaAreaLogada(operacao, "/operacao/lake")).toBeNull();
    expect(calcularRedirecionamentoDaAreaLogada(admin, "/admin")).toBeNull();
    expect(calcularRedirecionamentoDaAreaLogada(admin, "/operacao")).toBeNull();
  });

  it("admin abre e altera as telas da operação (fila, Lake e lotes)", () => {
    for (const caminho of ["/operacao", "/operacao/lake", "/operacao/lotes"]) {
      expect(perfilPodeAcessar("admin", caminho)).toBe(true);
      expect(calcularRedirecionamentoDaAreaLogada(admin, caminho)).toBeNull();
    }
    expect(caminhosDoPerfil("admin")).toEqual(
      expect.arrayContaining(["/operacao", "/operacao/lake", "/operacao/lotes"]),
    );
  });

  it("o caminho inicial de cada perfil é sempre liberado para ele (sem laço)", () => {
    for (const usuario of [comercial, operacao, admin]) {
      const caminhoInicial = calcularCaminhoInicialDoUsuario(usuario);
      expect(calcularRedirecionamentoDaAreaLogada(usuario, caminhoInicial)).toBeNull();
    }
  });
});

describe("calcularTituloDoCaminho", () => {
  it("usa o item mais específico", () => {
    expect(calcularTituloDoCaminho("/operacao/lake")).toBe("Lake");
    expect(calcularTituloDoCaminho("/operacao")).toBe("Fila da operação");
    expect(calcularTituloDoCaminho("/nao-existe")).toBeUndefined();
  });
});

describe("calcularDestinoSeguro", () => {
  it("aceita só caminhos internos", () => {
    expect(calcularDestinoSeguro("/operacao/lotes")).toBe("/operacao/lotes");
    expect(calcularDestinoSeguro("//site.com")).toBeUndefined();
    expect(calcularDestinoSeguro("/\\site.com")).toBeUndefined();
    expect(calcularDestinoSeguro("https://site.com")).toBeUndefined();
    expect(calcularDestinoSeguro(42)).toBeUndefined();
  });
});
