import { describe, expect, it } from "vitest";

import {
  montarAssuntoDoRelatorio,
  montarHtmlDoRelatorio,
  montarMensagemDoRelatorio,
  montarTextoDoRelatorio,
} from "./email-do-relatorio";
import { LINHAS_POR_BLOCO_NO_EMAIL } from "./constantes";
import { montarMensagemDoEmail } from "./email";
import {
  calcularBlocosDisponiveis,
  calcularDataNoFusoDoSistema,
  criarRelatorioNovo,
  descreverAgenda,
  esquemaDosDadosGerados,
  incluirBloco,
  montarNomeDoExcelDoRelatorio,
  moverBloco,
  TIPOS_DE_BLOCO,
  validarDadosDoRelatorio,
  type BlocoDeSolicitacoes,
} from "./relatorio";
import { criarRelatorioDeExemplo } from "./relatorio-de-exemplo";

describe("blocos", () => {
  it("disponíveis = os que não estão no relatório", () => {
    expect(calcularBlocosDisponiveis(["resumo_em_numeros"])).toEqual(
      TIPOS_DE_BLOCO.filter((tipo) => tipo !== "resumo_em_numeros"),
    );
  });

  it("moverBloco troca a ordem e ignora posição inválida", () => {
    const blocos = ["resumo_em_numeros", "status_na_fila", "lotes_abertos"] as const;
    expect(moverBloco(blocos, 0, 2)).toEqual([
      "status_na_fila",
      "lotes_abertos",
      "resumo_em_numeros",
    ]);
    expect(moverBloco(blocos, 2, 0)).toEqual([
      "lotes_abertos",
      "resumo_em_numeros",
      "status_na_fila",
    ]);
    expect(moverBloco(blocos, 5, 0)).toEqual([...blocos]);
  });

  it("incluirBloco põe na posição e não repete", () => {
    expect(incluirBloco(["status_na_fila"], "resumo_em_numeros", 0)).toEqual([
      "resumo_em_numeros",
      "status_na_fila",
    ]);
    expect(incluirBloco(["status_na_fila"], "status_na_fila")).toEqual(["status_na_fila"]);
    expect(incluirBloco(["status_na_fila"], "lotes_abertos")).toEqual([
      "status_na_fila",
      "lotes_abertos",
    ]);
  });
});

describe("descreverAgenda", () => {
  it("todos os dias, dias úteis e lista", () => {
    expect(descreverAgenda([0, 1, 2, 3, 4, 5, 6], "07:00")).toBe("Todos os dias às 07:00");
    expect(descreverAgenda([5, 4, 3, 2, 1], "08:30")).toBe("Dias úteis às 08:30");
    expect(descreverAgenda([5, 1, 3], "07:00")).toBe("Seg, Qua e Sex às 07:00");
    expect(descreverAgenda([0], "07:00")).toBe("Dom às 07:00");
  });
});

describe("validarDadosDoRelatorio", () => {
  const valido = { ...criarRelatorioNovo(), nome: "Diário", destinatarios: ["ana@4bio.com.br"] };

  it("aceita um relatório completo", () => {
    expect(validarDadosDoRelatorio(valido)).toBeNull();
  });

  it("aponta o primeiro problema", () => {
    expect(validarDadosDoRelatorio({ ...valido, nome: " " })).toBe("Dê um nome ao relatório.");
    expect(validarDadosDoRelatorio({ ...valido, destinatarios: [] })).toBe(
      "Informe pelo menos um destinatário.",
    );
    expect(validarDadosDoRelatorio({ ...valido, destinatarios: ["x"] })).toBe(
      "Há um e-mail inválido.",
    );
    expect(validarDadosDoRelatorio({ ...valido, diasDaSemana: [] })).toBe(
      "Escolha pelo menos um dia da semana.",
    );
    expect(validarDadosDoRelatorio({ ...valido, horario: "25:00" })).toBe(
      "Informe o horário no formato HH:MM.",
    );
    expect(validarDadosDoRelatorio({ ...valido, blocos: [] })).toBe(
      "Coloque pelo menos um bloco no relatório.",
    );
  });
});

describe("nome do anexo", () => {
  it("usa a data de Brasília e tira acentos", () => {
    // 01:00 UTC do dia 22 ainda é dia 21 em Brasília.
    expect(calcularDataNoFusoDoSistema("2026-12-22T01:00:00Z")).toBe("2026-12-21");
    expect(montarNomeDoExcelDoRelatorio("Relatório diário / SP", "2026-12-21T10:00:00Z")).toBe(
      "Relatorio-diario-SP-2026-12-21.xlsx",
    );
    expect(montarNomeDoExcelDoRelatorio("***", "2026-12-21T10:00:00Z")).toBe(
      "Relatorio-2026-12-21.xlsx",
    );
  });
});

describe("payload do banco", () => {
  it("o exemplo passa no esquema, com números em texto convertidos", () => {
    const comTexto = JSON.parse(JSON.stringify(criarRelatorioDeExemplo()));
    comTexto.blocos[0].valor_pendente = "60.00";
    const lido = esquemaDosDadosGerados.parse(comTexto);
    const resumo = lido.blocos[0];
    expect(resumo?.tipo === "resumo_em_numeros" && resumo.valor_pendente).toBe(60);
  });
});

describe("e-mail do relatório", () => {
  const dados = criarRelatorioDeExemplo();

  it("assunto com o fim do período; teste ganha prefixo", () => {
    expect(montarAssuntoDoRelatorio(dados)).toBe("Relatório diário · 21/12/2026 07:00");
    expect(montarAssuntoDoRelatorio({ ...dados, e_teste: true })).toMatch(/^\[Teste\] /);
  });

  it("HTML tem os blocos na ordem, escapa o texto e mostra o estado vazio", () => {
    const html = montarHtmlDoRelatorio(dados, "https://app.exemplo.com/");
    const posicoes = [
      "Resumo em números",
      "Status na fila da operação",
      "Lotes abertos e em conferência",
      "Linhas não realizadas",
    ].map((titulo) => html.indexOf(titulo));
    expect(posicoes.every((posicao) => posicao > 0)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
    expect(html).toContain("Reposição &lt;urgente&gt;");
    expect(html).not.toContain("<urgente>");
    expect(html).toContain("Nada para mostrar neste período.");
    expect(html).toContain("Em conferência");
    expect(html).toContain("https://app.exemplo.com/painel");
    expect(html).toContain("Todos os CDs");
  });

  it("limita as linhas no corpo e avisa quantas foram para o anexo", () => {
    const solicitacao = (dados.blocos[1] as BlocoDeSolicitacoes).solicitacoes[0]!;
    const muitas = Array.from({ length: LINHAS_POR_BLOCO_NO_EMAIL + 3 }, (_, posicao) => ({
      ...solicitacao,
      numero: `SOL-2026-${String(posicao + 1).padStart(4, "0")}`,
    }));
    const html = montarHtmlDoRelatorio(
      { ...dados, blocos: [{ tipo: "solicitacoes_em_aberto", solicitacoes: muitas, linhas: [] }] },
      "https://app.exemplo.com",
    );
    expect(html).toContain("+ 3 no Excel anexo.");
    expect(html).toContain(`SOL-2026-${String(LINHAS_POR_BLOCO_NO_EMAIL).padStart(4, "0")}`);
    expect(html).not.toContain(
      `SOL-2026-${String(LINHAS_POR_BLOCO_NO_EMAIL + 1).padStart(4, "0")}`,
    );
  });

  it("texto puro traz os blocos e o filtro de CDs", () => {
    const texto = montarTextoDoRelatorio(
      { ...dados, cds: [{ codigo: "1", nome: "SP Varejo" }] },
      "https://app.exemplo.com",
    );
    expect(texto).toContain("CDs: 1 · SP Varejo");
    expect(texto).toContain("- Solicitações em aberto: 2");
    expect(texto).toContain("Lotes abertos e em conferência (1)");
  });

  it("a mensagem pede o Excel anexo", () => {
    const mensagem = montarMensagemDoRelatorio(
      ["ana@4bio.com.br"],
      dados,
      "https://app.exemplo.com",
    );
    expect(mensagem.anexos).toEqual([
      { tipo: "excel_do_relatorio", nomeDoArquivo: "Relatorio-diario-2026-12-21.xlsx", dados },
    ]);
  });

  it("montarMensagemDoEmail entende o evento relatorio e valida o conteúdo", () => {
    const mensagem = montarMensagemDoEmail(
      { id: "x", evento: "relatorio", destinatarios: ["ana@4bio.com.br"], payload: dados },
      "https://app.exemplo.com",
    );
    expect(mensagem.para).toEqual(["ana@4bio.com.br"]);
    expect(mensagem.anexos).toHaveLength(1);
    expect(() =>
      montarMensagemDoEmail(
        { id: "x", evento: "relatorio", destinatarios: [], payload: { nome: "x" } },
        "https://app.exemplo.com",
      ),
    ).toThrow("EMAIL_CONTEUDO_INVALIDO");
  });
});
