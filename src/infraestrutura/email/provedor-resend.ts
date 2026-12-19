import type { ProvedorDeEmail } from "@/aplicacao/email/processar-fila-de-email";

const ENDERECO_DA_API_DO_RESEND = "https://api.resend.com/emails";

interface ConfiguracaoDoResend {
  chaveDaApi: string;
  /** Injetável nos testes. */
  buscar?: typeof fetch;
}

async function lerMensagemDeErro(resposta: Response): Promise<string> {
  try {
    const corpo = (await resposta.json()) as { message?: unknown; name?: unknown };
    if (typeof corpo.message === "string" && corpo.message.trim()) return corpo.message;
  } catch {
    // corpo não é JSON: fica o status
  }
  return resposta.statusText || "sem detalhes";
}

/** Adaptador do Resend (API HTTP). Lança erro com o motivo dado pelo Resend. */
export function criarProvedorResend({
  chaveDaApi,
  buscar = fetch,
}: ConfiguracaoDoResend): ProvedorDeEmail {
  return {
    async enviar(mensagem) {
      const resposta = await buscar(ENDERECO_DA_API_DO_RESEND, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${chaveDaApi}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: mensagem.remetente,
          to: mensagem.para,
          subject: mensagem.assunto,
          html: mensagem.html,
          text: mensagem.texto,
          ...(mensagem.anexos.length > 0 && {
            attachments: mensagem.anexos.map((anexo) => ({
              filename: anexo.nomeDoArquivo,
              content: anexo.conteudoEmBase64,
            })),
          }),
        }),
      });
      if (!resposta.ok) {
        throw new Error(
          `Resend recusou (${resposta.status}): ${await lerMensagemDeErro(resposta)}`,
        );
      }
    },
  };
}
