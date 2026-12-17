import { describe, expect, it } from "vitest";

import { TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES } from "./constantes";
import {
  calcularLinhaDeveSerGravada,
  calcularResumoDaPrevia,
  dividirEmLotes,
  EXTENSOES_DE_CSV,
  montarCaminhoDoArquivoDeProdutos,
  normalizarNomeDoArquivo,
  validarArquivoDeImportacao,
  type LinhaDaPrevia,
} from "./importacao";

describe("validarArquivoDeImportacao", () => {
  it("aceita CSV dentro do limite, sem diferenciar maiúsculas", () => {
    expect(
      validarArquivoDeImportacao({ name: "PRODUTOS.CSV", size: 10 }, EXTENSOES_DE_CSV),
    ).toBeNull();
  });

  it("recusa extensão, arquivo vazio e arquivo grande", () => {
    expect(validarArquivoDeImportacao({ name: "a.xlsx", size: 10 }, EXTENSOES_DE_CSV)).toBe(
      "Envie um arquivo .csv.",
    );
    expect(validarArquivoDeImportacao({ name: "a.csv", size: 0 }, EXTENSOES_DE_CSV)).toBe(
      "O arquivo está vazio.",
    );
    expect(
      validarArquivoDeImportacao(
        { name: "a.csv", size: TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES + 1 },
        EXTENSOES_DE_CSV,
      ),
    ).toBe("O arquivo passa de 10 MB.");
  });
});

describe("caminho no Storage", () => {
  it("normaliza o nome", () => {
    expect(normalizarNomeDoArquivo("Tabela Produção (1).CSV")).toBe("tabela-producao-1-.csv");
  });

  it("monta produtos/AAAA/MM/instante-nome", () => {
    const instante = new Date("2026-12-17T14:08:59.123Z");
    expect(montarCaminhoDoArquivoDeProdutos(instante, "Produtos ERP.csv")).toBe(
      "produtos/2026/12/20261217T140859-produtos-erp.csv",
    );
  });
});

describe("dividirEmLotes", () => {
  it("divide e mantém a ordem", () => {
    expect(dividirEmLotes([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    expect(dividirEmLotes([], 500)).toEqual([]);
  });
});

describe("prévia", () => {
  const linha = (situacao: LinhaDaPrevia["situacao"]): LinhaDaPrevia => ({
    numeroDaLinha: 2,
    codigo: 1,
    situacao,
    colunasAlteradas: [],
    erro: null,
  });

  it("conta por situação", () => {
    const linhas = [
      linha("novo"),
      linha("novo"),
      linha("alterado"),
      linha("erro"),
      linha("sem_alteracao"),
    ];
    expect(calcularResumoDaPrevia(linhas)).toEqual({
      novos: 2,
      alterados: 1,
      semAlteracao: 1,
      erros: 1,
    });
  });

  it("grava só novos e alterados", () => {
    expect(calcularLinhaDeveSerGravada(linha("novo"))).toBe(true);
    expect(calcularLinhaDeveSerGravada(linha("alterado"))).toBe(true);
    expect(calcularLinhaDeveSerGravada(linha("sem_alteracao"))).toBe(false);
    expect(calcularLinhaDeveSerGravada(linha("erro"))).toBe(false);
  });
});
