import { describe, expect, it } from "vitest";

import { PERFIS } from "@/dominio/perfil";
import { STATUS_DA_LINHA, STATUS_DA_SOLICITACAO } from "@/dominio/status";
import { Constants } from "@/integrations/supabase/types";

// O domínio não importa os tipos do Supabase; este teste garante que o espelho
// em TS continua igual aos enums do banco depois de cada migration.
const enumsDoBanco = Constants.public.Enums;

function ordenar(valores: readonly string[]): string[] {
  return [...valores].sort();
}

describe("espelho dos enums do banco", () => {
  it.each([
    ["perfil_usuario", PERFIS, enumsDoBanco.perfil_usuario],
    ["status_solicitacao", STATUS_DA_SOLICITACAO, enumsDoBanco.status_solicitacao],
    ["status_item", STATUS_DA_LINHA, enumsDoBanco.status_item],
  ] as const)("%s", (_nome, espelho, banco) => {
    expect(ordenar(espelho)).toEqual(ordenar(banco));
  });
});
