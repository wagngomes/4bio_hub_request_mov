import { describe, expect, it } from "vitest";

import { lerCsvDeRotas } from "@/infraestrutura/arquivos/csv-de-rotas";
import { juntarErrosDoBanco } from "./use-importacao-de-rotas";

describe("juntarErrosDoBanco", () => {
  it("o indice do banco conta só as linhas enviadas (sem erro de formato)", () => {
    const { linhas } = lerCsvDeRotas(
      "origem;destino;habilitado;sla\n1;62;sim;2\n1;1;sim;1\n62;XX;não;",
    );
    const juntadas = juntarErrosDoBanco(linhas, {
      erros: [
        {
          indice: 2,
          codigo: "ROTA_CD_INVALIDO",
          mensagem: "CD de destino XX inexistente ou inativo.",
        },
      ],
    });
    expect(juntadas.map((linha) => linha.erros)).toEqual([
      [],
      ["A origem deve ser diferente do destino."],
      ["CD de destino XX inexistente ou inativo."],
    ]);
  });
});
