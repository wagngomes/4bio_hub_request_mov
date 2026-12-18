import { describe, expect, it } from "vitest";

import { descreverEventoDoHistorico, type EventoDoHistorico } from "./historico";

function evento(dados: Partial<EventoDoHistorico>): EventoDoHistorico {
  return {
    id: 1,
    tabela: "solicitacao",
    acao: "alteracao",
    antes: null,
    depois: null,
    usuarioNome: "Pessoa de Teste",
    criadoEm: "2026-12-17T12:00:00Z",
    ...dados,
  };
}

const solicitacaoBase = {
  titulo: "Reposição",
  observacao: null,
  status: "rascunho",
  numero: null,
  inativada_em: null,
  motivo_inativacao: null,
};

const linhaBase = {
  linha: 3,
  produto_codigo: 1234,
  origem_cd: "1",
  destino_cd: "62",
  quantidade_solicitada: 5,
  status: "pendente",
  lote_id: null,
  quantidade_executada: null,
  motivo: null,
  executado_em: null,
};

describe("descreverEventoDoHistorico: solicitação", () => {
  it("criação", () => {
    expect(
      descreverEventoDoHistorico(evento({ acao: "inclusao", depois: solicitacaoBase })).titulo,
    ).toBe("Criou a solicitação");
  });

  it("envio mostra o número gerado", () => {
    const descricao = descreverEventoDoHistorico(
      evento({
        antes: solicitacaoBase,
        depois: { ...solicitacaoBase, numero: "SOL-2026-0001", status: "enviada" },
      }),
    );
    expect(descricao.titulo).toBe("Enviou a solicitação SOL-2026-0001");
  });

  it("inativação mostra o motivo", () => {
    const descricao = descreverEventoDoHistorico(
      evento({
        antes: { ...solicitacaoBase, status: "enviada" },
        depois: {
          ...solicitacaoBase,
          status: "inativa",
          inativada_em: "2026-12-17T12:00:00Z",
          motivo_inativacao: "Pedido duplicado",
        },
      }),
    );
    expect(descricao).toEqual({
      titulo: "Inativou a solicitação",
      detalhes: ["Motivo: Pedido duplicado"],
    });
  });

  it("mudança só de status (pelo trigger)", () => {
    const descricao = descreverEventoDoHistorico(
      evento({
        antes: { ...solicitacaoBase, status: "enviada" },
        depois: { ...solicitacaoBase, status: "em_execucao" },
      }),
    );
    expect(descricao).toEqual({
      titulo: "Status atualizado",
      detalhes: ["Status: Enviada → Em execução"],
    });
  });

  it("edição do título", () => {
    const descricao = descreverEventoDoHistorico(
      evento({ antes: solicitacaoBase, depois: { ...solicitacaoBase, titulo: "Reposição SP" } }),
    );
    expect(descricao).toEqual({
      titulo: "Alterou a solicitação",
      detalhes: ["Título: Reposição → Reposição SP"],
    });
  });
});

describe("descreverEventoDoHistorico: linha", () => {
  const nomearCd = (codigo: string) => `CD ${codigo}`;

  it("inclusão resume produto, rota e quantidade", () => {
    expect(
      descreverEventoDoHistorico(
        evento({ tabela: "solicitacao_item", acao: "inclusao", depois: linhaBase }),
        nomearCd,
      ),
    ).toEqual({
      titulo: "Incluiu a linha 3",
      detalhes: ["Produto 1234 · CD 1 → CD 62 · Qtd. 5"],
    });
  });

  it("alteração lista só o que mudou", () => {
    expect(
      descreverEventoDoHistorico(
        evento({
          tabela: "solicitacao_item",
          antes: linhaBase,
          depois: { ...linhaBase, quantidade_solicitada: 8, destino_cd: "67" },
        }),
        nomearCd,
      ),
    ).toEqual({
      titulo: "Alterou a linha 3",
      detalhes: ["Destino: CD 62 → CD 67", "Quantidade: 5 → 8"],
    });
  });

  it("resultado da operação", () => {
    const descricao = descreverEventoDoHistorico(
      evento({
        tabela: "solicitacao_item",
        antes: { ...linhaBase, status: "em_processamento", lote_id: "x" },
        depois: {
          ...linhaBase,
          status: "transferido_parcial",
          lote_id: "x",
          quantidade_executada: 3,
          motivo: "Falta de estoque",
          executado_em: "2026-12-16",
        },
      }),
    );
    expect(descricao.detalhes).toEqual([
      "Status: Em processamento → Parcial",
      "Executado: 3",
      "Data da execução: 16/12/2026",
      "Motivo: Falta de estoque",
    ]);
  });

  it("remoção", () => {
    expect(
      descreverEventoDoHistorico(
        evento({ tabela: "solicitacao_item", acao: "exclusao", antes: linhaBase }),
      ).titulo,
    ).toBe("Removeu a linha 3");
  });
});
