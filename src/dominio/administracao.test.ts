import { describe, expect, it } from "vitest";

import {
  acrescentarNaLista,
  calcularAbaDaAdministracao,
  calcularDominioEValido,
  calcularEmailEValido,
  calcularNotificacaoDoCdFoiAlterada,
  calcularTravaDoUsuario,
  criarNotificacaoVaziaDoCd,
  contarAdminsAtivos,
  esquemaDoCd,
  formatarNomeDoCd,
  separarItensDaLista,
  type UsuarioDaAdministracao,
} from "./administracao";

const usuario = (dados: Partial<UsuarioDaAdministracao>): UsuarioDaAdministracao => ({
  id: "x",
  nome: "Fulano",
  email: "fulano@4bio.com.br",
  perfil: "comercial",
  estaAtivo: true,
  criadoEm: "2026-12-17T00:00:00Z",
  ...dados,
});

describe("calcularAbaDaAdministracao", () => {
  it("aceita só abas conhecidas", () => {
    expect(calcularAbaDaAdministracao("cds")).toBe("cds");
    expect(calcularAbaDaAdministracao("qualquer")).toBe("usuarios");
    expect(calcularAbaDaAdministracao(undefined)).toBe("usuarios");
  });
});

describe("calcularTravaDoUsuario", () => {
  it("trava o próprio usuário", () => {
    expect(calcularTravaDoUsuario(usuario({ id: "eu" }), "eu", 3)).toMatch(/próprio/);
  });

  it("trava o último admin ativo", () => {
    const admin = usuario({ id: "a", perfil: "admin" });
    expect(calcularTravaDoUsuario(admin, "eu", 1)).toMatch(/pelo menos um admin/);
    expect(calcularTravaDoUsuario(admin, "eu", 2)).toBeNull();
  });

  it("libera os demais", () => {
    expect(calcularTravaDoUsuario(usuario({ id: "b" }), "eu", 1)).toBeNull();
  });

  it("conta só admins ativos", () => {
    const lista = [
      usuario({ perfil: "admin" }),
      usuario({ perfil: "admin", estaAtivo: false }),
      usuario({ perfil: "operacao" }),
    ];
    expect(contarAdminsAtivos(lista)).toBe(1);
  });
});

describe("listas de e-mails e domínios", () => {
  it("separa por vírgula, ponto e vírgula, espaço e linha", () => {
    expect(separarItensDaLista(" A@4bio.com.br, b@4bio.com.br;\nc@4bio.com.br  ")).toEqual([
      "a@4bio.com.br",
      "b@4bio.com.br",
      "c@4bio.com.br",
    ]);
  });

  it("valida e-mail e domínio", () => {
    expect(calcularEmailEValido("a@4bio.com.br")).toBe(true);
    expect(calcularEmailEValido("a@")).toBe(false);
    expect(calcularDominioEValido("profarma.com.br")).toBe(true);
    expect(calcularDominioEValido("@profarma.com.br")).toBe(false);
    expect(calcularDominioEValido("localhost")).toBe(false);
  });

  it("acrescenta sem repetir", () => {
    expect(acrescentarNaLista(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
});

describe("CD", () => {
  it("normaliza código, sigla e UF", () => {
    const dados = esquemaDoCd.parse({
      codigo: " df01 ",
      sigla: " pfs ",
      nome: " PFS ",
      uf: "df",
      estaAtivo: true,
    });
    expect(dados).toEqual({ codigo: "DF01", sigla: "PFS", nome: "PFS", uf: "DF", estaAtivo: true });
  });

  it("recusa UF inválida", () => {
    const resultado = esquemaDoCd.safeParse({
      codigo: "1",
      sigla: "",
      nome: "X",
      uf: "São Paulo",
      estaAtivo: true,
    });
    expect(resultado.success).toBe(false);
  });

  it("mostra código e nome", () => {
    expect(formatarNomeDoCd({ codigo: "76", nome: "SP Varejo" })).toBe("76 · SP Varejo");
  });
});

describe("notificação do CD", () => {
  it("começa vazia e aponta quando alguma das listas muda", () => {
    const salva = criarNotificacaoVaziaDoCd("62");
    expect(salva).toEqual({ cdCodigo: "62", emailsComoOrigem: [], emailsComoDestino: [] });
    expect(calcularNotificacaoDoCdFoiAlterada(salva, salva)).toBe(false);
    expect(
      calcularNotificacaoDoCdFoiAlterada(salva, { ...salva, emailsComoDestino: ["a@4bio.com.br"] }),
    ).toBe(true);
  });

  it("a aba de e-mails por CD existe no endereço", () => {
    expect(calcularAbaDaAdministracao("emails_por_cd")).toBe("emails_por_cd");
  });
});
