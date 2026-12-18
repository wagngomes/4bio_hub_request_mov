import { describe, expect, it, vi } from "vitest";

import type { EmailDaFila } from "@/dominio/email";
import {
  descreverErroDoEnvio,
  processarFilaDeEmail,
  type DependenciasDoProcessamento,
  type FilaDeEmail,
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
    marcarComoEnviado: vi.fn<FilaDeEmail["marcarComoEnviado"]>().mockResolvedValue(undefined),
    marcarComErro: vi.fn<FilaDeEmail["marcarComErro"]>().mockResolvedValue(undefined),
  };
  const esperar = vi.fn().mockResolvedValue(undefined);
  const dependencias: DependenciasDoProcessamento = {
    fila,
    provedor: { enviar },
    remetente: "4BIO <avisos@exemplo.com.br>",
    urlDoAplicativo: "https://app.exemplo.com.br",
    esperar,
  };
  return { dependencias, fila, esperar, enviar };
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
