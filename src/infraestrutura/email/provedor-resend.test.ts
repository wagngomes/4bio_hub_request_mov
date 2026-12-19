import { describe, expect, it, vi } from "vitest";

import { criarProvedorResend } from "./provedor-resend";

const mensagem = {
  remetente: "4BIO <avisos@exemplo.com.br>",
  para: ["ana@4bio.com.br"],
  assunto: "Assunto",
  html: "<p>Oi</p>",
  texto: "Oi",
  anexos: [],
};

describe("criarProvedorResend", () => {
  it("chama a API com a chave e o corpo no formato do Resend", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "x" }));
    await criarProvedorResend({ chaveDaApi: "re_teste", buscar }).enviar(mensagem);

    const [endereco, opcoes] = buscar.mock.calls[0] ?? [];
    expect(endereco).toBe("https://api.resend.com/emails");
    expect(opcoes?.method).toBe("POST");
    expect(new Headers(opcoes?.headers).get("Authorization")).toBe("Bearer re_teste");
    expect(JSON.parse(String(opcoes?.body))).toEqual({
      from: "4BIO <avisos@exemplo.com.br>",
      to: ["ana@4bio.com.br"],
      subject: "Assunto",
      html: "<p>Oi</p>",
      text: "Oi",
    });
  });

  it("anexos vão em attachments, em base64", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "x" }));
    await criarProvedorResend({ chaveDaApi: "re_teste", buscar }).enviar({
      ...mensagem,
      anexos: [{ nomeDoArquivo: "relatorio.xlsx", conteudoEmBase64: "QUJD" }],
    });
    const [, opcoes] = buscar.mock.calls[0] ?? [];
    expect(JSON.parse(String(opcoes?.body)).attachments).toEqual([
      { filename: "relatorio.xlsx", content: "QUJD" },
    ]);
  });

  it("recusa do Resend vira erro com status e motivo", async () => {
    const buscar = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json(
          { name: "validation_error", message: "Domain not verified" },
          { status: 403 },
        ),
      );
    await expect(
      criarProvedorResend({ chaveDaApi: "re_teste", buscar }).enviar(mensagem),
    ).rejects.toThrow("Resend recusou (403): Domain not verified");
  });

  it("resposta sem JSON usa o status", async () => {
    const buscar = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response("falha", { status: 500, statusText: "Internal Server Error" }),
      );
    await expect(
      criarProvedorResend({ chaveDaApi: "re_teste", buscar }).enviar(mensagem),
    ).rejects.toThrow("Resend recusou (500): Internal Server Error");
  });
});
