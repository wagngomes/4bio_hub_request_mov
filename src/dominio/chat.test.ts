import { describe, expect, it } from "vitest";

import {
  agruparMensagensPorDia,
  calcularMensagemContinuaAnterior,
  nomearDiaDoChat,
  validarTextoDaMensagem,
  type MensagemDoChat,
} from "./chat";
import { TAMANHO_MAXIMO_DA_MENSAGEM } from "./constantes";

function criarMensagem(id: string, criadaEm: string, autorId = "a"): MensagemDoChat {
  return {
    id,
    solicitacaoId: "s",
    autorId,
    autorNome: "Ana",
    autorPerfil: "comercial",
    texto: "oi",
    criadaEm,
    eMinha: false,
  };
}

// 21/12/2026 15:00 em Brasília.
const AGORA = new Date("2026-12-21T18:00:00Z");

describe("nomearDiaDoChat", () => {
  it("hoje, ontem e data", () => {
    expect(nomearDiaDoChat("2026-12-21", AGORA)).toBe("Hoje");
    expect(nomearDiaDoChat("2026-12-20", AGORA)).toBe("Ontem");
    expect(nomearDiaDoChat("2026-12-18", AGORA)).toBe("18/12/2026");
  });
});

describe("agruparMensagensPorDia", () => {
  it("agrupa pelo dia de Brasília, mantendo a ordem", () => {
    const dias = agruparMensagensPorDia(
      [
        criarMensagem("1", "2026-12-20T12:00:00Z"),
        // 01:00 UTC do dia 21 ainda é dia 20 em Brasília.
        criarMensagem("2", "2026-12-21T01:00:00Z"),
        criarMensagem("3", "2026-12-21T12:00:00Z"),
      ],
      AGORA,
    );
    expect(dias.map((dia) => [dia.rotulo, dia.mensagens.map((mensagem) => mensagem.id)])).toEqual([
      ["Ontem", ["1", "2"]],
      ["Hoje", ["3"]],
    ]);
  });

  it("sem mensagens, sem dias", () => {
    expect(agruparMensagensPorDia([], AGORA)).toEqual([]);
  });
});

describe("validarTextoDaMensagem", () => {
  it("recusa vazio e longo demais", () => {
    expect(validarTextoDaMensagem("  \n ")).toBe("Escreva a mensagem.");
    expect(validarTextoDaMensagem("a".repeat(TAMANHO_MAXIMO_DA_MENSAGEM + 1))).toMatch(/passa de/);
    expect(validarTextoDaMensagem(` ${"a".repeat(TAMANHO_MAXIMO_DA_MENSAGEM)} `)).toBeNull();
  });
});

describe("calcularMensagemContinuaAnterior", () => {
  it("mesmo autor continua; outro autor ou primeira não", () => {
    const primeira = criarMensagem("1", "2026-12-21T12:00:00Z");
    expect(calcularMensagemContinuaAnterior(undefined, primeira)).toBe(false);
    expect(
      calcularMensagemContinuaAnterior(primeira, criarMensagem("2", "2026-12-21T12:01:00Z")),
    ).toBe(true);
    expect(
      calcularMensagemContinuaAnterior(primeira, criarMensagem("3", "2026-12-21T12:02:00Z", "b")),
    ).toBe(false);
  });
});
