import { describe, expect, it } from "vitest";

import { SLA_MAXIMO_EM_DIAS_UTEIS } from "./constantes";
import {
  descreverSla,
  esquemaDaRota,
  filtrarRotas,
  lerHabilitacao,
  lerSla,
  type Rota,
} from "./rota";

describe("lerHabilitacao", () => {
  it("aceita sim/não em vários formatos", () => {
    for (const texto of ["Sim", " SIM ", "s", "true", "1"])
      expect(lerHabilitacao(texto)).toBe(true);
    for (const texto of ["Não", "nao", "N", "false", "0"])
      expect(lerHabilitacao(texto)).toBe(false);
    expect(lerHabilitacao("talvez")).toBeNull();
    expect(lerHabilitacao("")).toBeNull();
  });
});

describe("lerSla", () => {
  it("vazio, número e inválido", () => {
    expect(lerSla(" ")).toBeNull();
    expect(lerSla("3")).toBe(3);
    expect(lerSla("0")).toBe(0);
    expect(lerSla("2,5")).toBeUndefined();
    expect(lerSla("-1")).toBeUndefined();
    expect(lerSla(String(SLA_MAXIMO_EM_DIAS_UTEIS + 1))).toBeUndefined();
  });
});

describe("descreverSla", () => {
  it("singular, plural e sem SLA", () => {
    expect(descreverSla(1)).toBe("1 dia útil");
    expect(descreverSla(3)).toBe("3 dias úteis");
    expect(descreverSla(null)).toBe("Sem SLA");
  });
});

describe("esquemaDaRota", () => {
  const valida = { origem: "1", destino: "62", estaHabilitada: true, slaEmDiasUteis: 2 };
  it("aceita rota válida e desabilitada sem SLA", () => {
    expect(esquemaDaRota.safeParse(valida).success).toBe(true);
    expect(
      esquemaDaRota.safeParse({ ...valida, estaHabilitada: false, slaEmDiasUteis: null }).success,
    ).toBe(true);
  });
  it("recusa origem = destino e habilitada sem SLA", () => {
    expect(esquemaDaRota.safeParse({ ...valida, destino: "1" }).success).toBe(false);
    expect(esquemaDaRota.safeParse({ ...valida, slaEmDiasUteis: null }).success).toBe(false);
  });
});

describe("filtrarRotas", () => {
  const rotas: Rota[] = [
    { id: "a", origemCd: "1", destinoCd: "62", estaHabilitada: true, slaEmDiasUteis: 2 },
    { id: "b", origemCd: "62", destinoCd: "83", estaHabilitada: false, slaEmDiasUteis: null },
  ];
  const nomes: Record<string, string> = {
    "1": "1 · SP Varejo",
    "62": "62 · Goiás",
    "83": "83 · Recife",
  };
  const nomear = (codigo: string) => nomes[codigo] ?? codigo;

  it("filtra por habilitação e busca sem acento", () => {
    expect(filtrarRotas(rotas, "habilitadas", "", nomear).map((rota) => rota.id)).toEqual(["a"]);
    expect(filtrarRotas(rotas, "desabilitadas", "", nomear).map((rota) => rota.id)).toEqual(["b"]);
    expect(filtrarRotas(rotas, "todas", "goias", nomear).map((rota) => rota.id)).toEqual([
      "a",
      "b",
    ]);
    expect(filtrarRotas(rotas, "todas", "recife", nomear).map((rota) => rota.id)).toEqual(["b"]);
  });
});
