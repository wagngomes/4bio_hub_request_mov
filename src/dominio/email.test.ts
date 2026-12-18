import { describe, expect, it } from "vitest";

import {
  CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL,
  escaparHtml,
  montarEnderecoNoAplicativo,
  montarMensagemDoEmail,
  type EmailDaFila,
} from "./email";

const URL_DO_APLICATIVO = "https://transferencias.exemplo.com.br/";

const dadosDaSolicitacao = {
  solicitacao_id: "11111111-1111-4111-8111-111111111111",
  numero: "SOL-2026-0007",
  titulo: "Reposição <urgente>",
  status: "enviada",
  solicitante_nome: "Ana Teste",
  solicitante_email: "ana@4bio.com.br",
  motivo_inativacao: null,
  linhas: [
    {
      linha: 1,
      produto_codigo: 999999901,
      produto_descricao: "PRODUTO FICTÍCIO",
      origem_codigo: "1",
      origem_nome: "SP Varejo",
      destino_codigo: "62",
      destino_nome: "GO",
      quantidade_solicitada: 1500,
    },
  ],
};

function criarEmail(evento: string, payload: unknown): EmailDaFila {
  return { id: "e1", evento, destinatarios: ["ana@4bio.com.br", "op@4bio.com.br"], payload };
}

describe("montarMensagemDoEmail: solicitação enviada", () => {
  const mensagem = montarMensagemDoEmail(
    criarEmail("solicitacao_enviada", dadosDaSolicitacao),
    URL_DO_APLICATIVO,
  );

  it("assunto com número e título", () => {
    expect(mensagem.assunto).toBe("SOL-2026-0007 enviada: Reposição <urgente>");
  });

  it("vai para os destinatários da fila", () => {
    expect(mensagem.para).toEqual(["ana@4bio.com.br", "op@4bio.com.br"]);
  });

  it("HTML escapa o título e traz as linhas com CD código · nome e quantidade pt-BR", () => {
    expect(mensagem.html).toContain("Reposição &lt;urgente&gt;");
    expect(mensagem.html).not.toContain("<urgente>");
    expect(mensagem.html).toContain("999999901 · PRODUTO FICTÍCIO");
    expect(mensagem.html).toContain("1 · SP Varejo");
    expect(mensagem.html).toContain("62 · GO");
    expect(mensagem.html).toContain("1.500");
  });

  it("link para a solicitação, sem barra dupla", () => {
    const link =
      "https://transferencias.exemplo.com.br/solicitacoes/11111111-1111-4111-8111-111111111111";
    expect(mensagem.html).toContain(`href="${link}"`);
    expect(mensagem.texto).toContain(link);
  });

  it("versão em texto com as linhas", () => {
    expect(mensagem.texto).toContain(
      "1. 999999901 PRODUTO FICTÍCIO | 1 · SP Varejo → 62 · GO | 1.500",
    );
  });
});

describe("montarMensagemDoEmail: outros eventos", () => {
  it("inativada traz o motivo", () => {
    const mensagem = montarMensagemDoEmail(
      criarEmail("solicitacao_inativada", {
        ...dadosDaSolicitacao,
        motivo_inativacao: "Duplicada",
      }),
      URL_DO_APLICATIVO,
    );
    expect(mensagem.assunto).toBe("SOL-2026-0007 inativada: Reposição <urgente>");
    expect(mensagem.texto).toContain("Motivo: Duplicada");
  });

  it("e-mail anterior à 0007 (sem linhas) ainda é montado", () => {
    const { linhas: _semLinhas, ...dadosSemLinhas } = dadosDaSolicitacao;
    const mensagem = montarMensagemDoEmail(
      criarEmail("solicitacao_enviada", dadosSemLinhas),
      URL_DO_APLICATIVO,
    );
    expect(mensagem.html).not.toContain('<table role="presentation"');
  });

  it("promoção a admin aponta para /admin", () => {
    const mensagem = montarMensagemDoEmail(
      criarEmail("usuario_promovido_a_admin", {
        usuario_id: "u1",
        usuario_nome: "Bruno",
        usuario_email: "bruno@4bio.com.br",
        promovido_por_nome: "Ana",
      }),
      URL_DO_APLICATIVO,
    );
    expect(mensagem.assunto).toBe("Bruno agora é admin");
    expect(mensagem.texto).toContain("foi promovido(a) a admin por Ana.");
    expect(mensagem.html).toContain('href="https://transferencias.exemplo.com.br/admin"');
  });

  it("evento desconhecido vira erro com código", () => {
    expect(() => montarMensagemDoEmail(criarEmail("evento_novo", {}), URL_DO_APLICATIVO)).toThrow(
      CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL,
    );
  });

  it("conteúdo incompleto vira erro com código", () => {
    expect(() =>
      montarMensagemDoEmail(criarEmail("solicitacao_enviada", { titulo: "x" }), URL_DO_APLICATIVO),
    ).toThrow(CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL);
  });
});

describe("utilitários", () => {
  it("escaparHtml", () => {
    expect(escaparHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });

  it("montarEnderecoNoAplicativo tira barras do fim", () => {
    expect(montarEnderecoNoAplicativo("https://a.com//", "/admin")).toBe("https://a.com/admin");
    expect(montarEnderecoNoAplicativo("https://a.com", "/admin")).toBe("https://a.com/admin");
  });
});
