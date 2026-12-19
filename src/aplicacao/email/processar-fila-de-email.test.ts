import { describe, expect, it, vi } from "vitest";

import type { EmailDaFila } from "@/dominio/email";
import { criarRelatorioDeExemplo } from "@/dominio/relatorio-de-exemplo";
import {
  descreverErroDoEnvio,
  processarFilaDeEmail,
  type DependenciasDoProcessamento,
  type FilaDeEmail,
  type GeradorDeAnexos,
  type ProvedorDeEmail,
} from "./processar-fila-de-email";

const payloadValido = {
  solicitacao_id: "s1",
  numero: "SOL-2026-0001",
  titulo: "Teste",
  solicitante_nome: "Ana",
  motivo_inativacao: null,
  linhas: [],
};

function criarEmail(id: string, payload: unknown = payloadValido): EmailDaFila {
  return { id, evento: "solicitacao_enviada", destinatarios: ["ana@4bio.com.br"], payload };
}

function criarDependencias(
  emails: EmailDaFila[],
  enviar: ProvedorDeEmail["enviar"] = vi.fn().mockResolvedValue(undefined),
) {
  const fila = {
    reservar: vi.fn<FilaDeEmail["reservar"]>().mockResolvedValue(emails),
    prepararRodadaAgendada: vi
      .fn<FilaDeEmail["prepararRodadaAgendada"]>()
      .mockResolvedValue(undefined),
    marcarComoEnviado: vi.fn<FilaDeEmail["marcarComoEnviado"]>().mockResolvedValue(undefined),
    marcarComErro: vi.fn<FilaDeEmail["marcarComErro"]>().mockResolvedValue(undefined),
  };
  const esperar = vi.fn().mockResolvedValue(undefined);
  const gerar = vi.fn<GeradorDeAnexos["gerar"]>().mockImplementation(async (pedido) => ({
    nomeDoArquivo: pedido.nomeDoArquivo,
    conteudoEmBase64: "QUJD",
  }));
  const dependencias: DependenciasDoProcessamento = {
    fila,
    provedor: { enviar },
    geradorDeAnexos: { gerar },
    remetente: "4BIO <avisos@exemplo.com.br>",
    urlDoAplicativo: "https://app.exemplo.com.br",
    esperar,
  };
  return { dependencias, fila, esperar, enviar, gerar };
}

describe("processarFilaDeEmail", () => {
  it("envia com o remetente e marca como enviado", async () => {
    const { dependencias, fila, enviar } = criarDependencias([criarEmail("a")]);
    const resumo = await processarFilaDeEmail(dependencias, ["a"]);

    expect(fila.reservar).toHaveBeenCalledWith(["a"]);
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        remetente: "4BIO <avisos@exemplo.com.br>",
        para: ["ana@4bio.com.br"],
        assunto: "SOL-2026-0001 enviada: Teste",
      }),
    );
    expect(fila.marcarComoEnviado).toHaveBeenCalledWith("a");
    expect(resumo).toEqual({ enviados: 1, comErro: 0 });
  });

  it("rodada agendada prepara a fila antes; envio na hora não", async () => {
    const agendada = criarDependencias([]);
    await processarFilaDeEmail(agendada.dependencias, null);
    expect(agendada.fila.prepararRodadaAgendada).toHaveBeenCalledTimes(1);

    const naHora = criarDependencias([]);
    await processarFilaDeEmail(naHora.dependencias, ["a"]);
    expect(naHora.fila.prepararRodadaAgendada).not.toHaveBeenCalled();
  });

  it("falha ao preparar a rodada não impede o envio do que já está na fila", async () => {
    const { dependencias, fila } = criarDependencias([criarEmail("a")]);
    fila.prepararRodadaAgendada.mockRejectedValueOnce(new Error("sem conexão"));
    const resumo = await processarFilaDeEmail(dependencias, null);
    expect(resumo).toEqual({ enviados: 1, comErro: 0, erroAoPrepararRodada: "sem conexão" });
  });

  it("relatório vai com o Excel anexo gerado pela porta", async () => {
    const email: EmailDaFila = {
      id: "r",
      evento: "relatorio",
      destinatarios: ["ana@4bio.com.br"],
      payload: criarRelatorioDeExemplo(),
    };
    const { dependencias, enviar, gerar } = criarDependencias([email]);
    await processarFilaDeEmail(dependencias, ["r"]);

    expect(gerar).toHaveBeenCalledWith(expect.objectContaining({ tipo: "excel_do_relatorio" }));
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        anexos: [{ nomeDoArquivo: "Relatorio-diario-2026-12-21.xlsx", conteudoEmBase64: "QUJD" }],
      }),
    );
  });

  it("anexo que falha vira erro do e-mail, sem enviar pela metade", async () => {
    const email: EmailDaFila = {
      id: "r",
      evento: "relatorio",
      destinatarios: ["ana@4bio.com.br"],
      payload: criarRelatorioDeExemplo(),
    };
    const { dependencias, enviar, gerar, fila } = criarDependencias([email]);
    gerar.mockRejectedValueOnce(new Error("exceljs indisponível"));
    const resumo = await processarFilaDeEmail(dependencias, ["r"]);

    expect(enviar).not.toHaveBeenCalled();
    expect(fila.marcarComErro).toHaveBeenCalledWith("r", "exceljs indisponível");
    expect(resumo).toEqual({ enviados: 0, comErro: 1 });
  });

  it("erro do provedor marca só aquele e-mail e segue com os outros", async () => {
    const enviar = vi
      .fn<ProvedorDeEmail["enviar"]>()
      .mockRejectedValueOnce(new Error("Resend recusou (403): domínio não verificado"))
      .mockResolvedValueOnce(undefined);
    const { dependencias, fila } = criarDependencias([criarEmail("a"), criarEmail("b")], enviar);

    const resumo = await processarFilaDeEmail(dependencias, null);

    expect(fila.marcarComErro).toHaveBeenCalledWith(
      "a",
      "Resend recusou (403): domínio não verificado",
    );
    expect(fila.marcarComoEnviado).toHaveBeenCalledWith("b");
    expect(resumo).toEqual({ enviados: 1, comErro: 1 });
  });

  it("conteúdo inválido não chega ao provedor e vira erro", async () => {
    const { dependencias, fila, enviar } = criarDependencias([criarEmail("a", { titulo: "x" })]);
    const resumo = await processarFilaDeEmail(dependencias, null);

    expect(enviar).not.toHaveBeenCalled();
    expect(fila.marcarComErro).toHaveBeenCalledWith(
      "a",
      expect.stringContaining("EMAIL_CONTEUDO_INVALIDO"),
    );
    expect(resumo).toEqual({ enviados: 0, comErro: 1 });
  });

  it("espera entre os envios, não antes do primeiro", async () => {
    const { dependencias, esperar } = criarDependencias([
      criarEmail("a"),
      criarEmail("b"),
      criarEmail("c"),
    ]);
    await processarFilaDeEmail(dependencias, null);
    expect(esperar).toHaveBeenCalledTimes(2);
  });

  it("fila vazia não envia nada", async () => {
    const { dependencias, enviar } = criarDependencias([]);
    expect(await processarFilaDeEmail(dependencias, null)).toEqual({ enviados: 0, comErro: 0 });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe("descreverErroDoEnvio", () => {
  it("usa a mensagem do erro, ou um texto padrão", () => {
    expect(descreverErroDoEnvio(new Error("falhou"))).toBe("falhou");
    expect(descreverErroDoEnvio("texto")).toBe("texto");
    expect(descreverErroDoEnvio(undefined)).toBe("Erro desconhecido no envio.");
    expect(descreverErroDoEnvio(new Error("  "))).toBe("Erro desconhecido no envio.");
  });
});
