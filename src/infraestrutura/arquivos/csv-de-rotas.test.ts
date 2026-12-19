import { describe, expect, it } from "vitest";

import { gerarCsvDeRotas, gerarModeloDoCsvDeRotas, lerCsvDeRotas } from "./csv-de-rotas";

describe("lerCsvDeRotas", () => {
  it("lê cabeçalho em qualquer ordem e caixa, e valida cada linha", () => {
    const texto =
      "\uFEFFDestino;Origem;Habilitado;SLA\r\n62;1;Sim;2\r\n1;62;não;\r\n;;;\r\n1;1;sim;1\r\n83;1;talvez;x";
    const { colunasAusentes, linhas } = lerCsvDeRotas(texto);
    expect(colunasAusentes).toEqual([]);
    expect(linhas.map((linha) => linha.numeroDaLinha)).toEqual([2, 3, 5, 6]);
    expect(linhas[0]?.rota).toEqual({
      origem: "1",
      destino: "62",
      estaHabilitada: true,
      slaEmDiasUteis: 2,
    });
    expect(linhas[1]?.rota).toEqual({
      origem: "62",
      destino: "1",
      estaHabilitada: false,
      slaEmDiasUteis: null,
    });
    expect(linhas[2]?.erros).toEqual(["A origem deve ser diferente do destino."]);
    expect(linhas[3]?.erros).toEqual([
      'Habilitado deve ser "sim" ou "não".',
      "SLA inválido (número inteiro de dias úteis).",
    ]);
  });

  it("habilitada sem SLA é erro", () => {
    const { linhas } = lerCsvDeRotas("origem;destino;habilitado;sla\n1;62;sim;");
    expect(linhas[0]?.erros).toEqual(["Rota habilitada precisa de SLA."]);
  });

  it("aponta as colunas ausentes", () => {
    expect(lerCsvDeRotas("origem;destino\n1;62").colunasAusentes).toEqual(["habilitado", "sla"]);
  });
});

describe("modelo e exportação", () => {
  it("o modelo e o exportado voltam pelo importador", () => {
    expect(
      lerCsvDeRotas(gerarModeloDoCsvDeRotas()).linhas.every((linha) => linha.erros.length === 0),
    ).toBe(true);
    const csv = gerarCsvDeRotas([
      { id: "a", origemCd: "1", destinoCd: "62", estaHabilitada: true, slaEmDiasUteis: 3 },
      { id: "b", origemCd: "62", destinoCd: "1", estaHabilitada: false, slaEmDiasUteis: null },
    ]);
    expect(lerCsvDeRotas(csv).linhas.map((linha) => linha.rota)).toEqual([
      { origem: "1", destino: "62", estaHabilitada: true, slaEmDiasUteis: 3 },
      { origem: "62", destino: "1", estaHabilitada: false, slaEmDiasUteis: null },
    ]);
  });
});
