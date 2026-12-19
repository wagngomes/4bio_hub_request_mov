import { describe, expect, it } from "vitest";

import { CARDS_DO_PORTAL, listarCardsDoPortal } from "./portal";

function liberados(perfil: Parameters<typeof listarCardsDoPortal>[0]) {
  return listarCardsDoPortal(perfil)
    .filter((card) => card.estaLiberado)
    .map((card) => card.area);
}

describe("listarCardsDoPortal", () => {
  it("sempre os seis cards, na ordem", () => {
    expect(listarCardsDoPortal("comercial").map((card) => card.area)).toEqual(
      CARDS_DO_PORTAL.map((card) => card.area),
    );
    expect(CARDS_DO_PORTAL).toHaveLength(6);
  });

  it("libera conforme o perfil", () => {
    expect(liberados("admin")).toEqual([
      "planejamento",
      "operacao",
      "comercial",
      "relatorios",
      "admin",
      "dashboard",
    ]);
    expect(liberados("comercial")).toEqual(["planejamento", "comercial", "dashboard"]);
    expect(liberados("operacao")).toEqual(["operacao", "dashboard"]);
    expect(liberados(null)).toEqual([]);
  });
});
