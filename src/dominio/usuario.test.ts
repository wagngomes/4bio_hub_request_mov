import { describe, expect, it } from "vitest";

import { extrairPrimeiroNome } from "./usuario";

describe("extrairPrimeiroNome", () => {
  it("pega o primeiro nome", () => {
    expect(extrairPrimeiroNome("  Wagner   Gomes ")).toBe("Wagner");
    expect(extrairPrimeiroNome("fulano")).toBe("fulano");
  });
});
