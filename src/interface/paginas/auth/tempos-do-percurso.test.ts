import { describe, expect, it } from "vitest";

import { calcularTemposDoPercurso } from "./tempos-do-percurso";

describe("calcularTemposDoPercurso", () => {
  it("para em cada etapa e anda proporcionalmente à distância", () => {
    const { pontos, tempos, chegadas } = calcularTemposDoPercurso([0, 0.25, 1], 0.1);
    // 70% do tempo em movimento: 0 → 0,25 leva 17,5%; 0,25 → 1 leva 52,5%.
    expect(pontos).toEqual([0, 0, 0.25, 0.25, 1, 1]);
    expect(tempos).toEqual([0, 0.1, 0.275, 0.375, 0.9, 1]);
    expect(chegadas).toEqual([0, 0.275, 0.9]);
  });

  it("começa em 0, termina em 1 e nunca volta no tempo", () => {
    const { tempos } = calcularTemposDoPercurso([0, 0.18, 0.36, 0.64, 0.82, 1], 0.06);
    expect(tempos[0]).toBe(0);
    expect(tempos[tempos.length - 1]).toBe(1);
    tempos.slice(1).forEach((tempo, indice) => expect(tempo).toBeGreaterThan(tempos[indice] ?? 0));
  });
});
