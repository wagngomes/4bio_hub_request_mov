import { montarMensagemDoEmail, type EmailDaFila, type MensagemDeEmail } from "@/dominio/email";

/** Porta: quem entrega o e-mail (Resend, SMTP...). Lança erro se não entregar. */
export interface ProvedorDeEmail {
  enviar(mensagem: MensagemDeEmail & { remetente: string }): Promise<void>;
}

/** Porta: a fila no banco (reservar_emails_para_envio, marcar_email_*). */
export interface FilaDeEmail {
  /** null = rodada agendada (os mais antigos); com ids = só aqueles. */
  reservar(ids: readonly string[] | null): Promise<EmailDaFila[]>;
  marcarComoEnviado(id: string): Promise<void>;
  marcarComErro(id: string, erro: string): Promise<void>;
}

export interface DependenciasDoProcessamento {
  fila: FilaDeEmail;
  provedor: ProvedorDeEmail;
  remetente: string;
  urlDoAplicativo: string;
  /** Pausa entre envios, para respeitar o limite de requisições do provedor. */
  esperar: () => Promise<void>;
}

export interface ResumoDoProcessamento {
  enviados: number;
  comErro: number;
}

export function descreverErroDoEnvio(erro: unknown): string {
  if (erro instanceof Error && erro.message.trim()) return erro.message;
  if (typeof erro === "string" && erro.trim()) return erro;
  return "Erro desconhecido no envio.";
}

/**
 * Reserva os e-mails, monta cada mensagem, envia e grava o resultado. Um e-mail
 * com erro não interrompe os outros: fica na fila com o erro e é tentado de
 * novo na próxima rodada (até o máximo de tentativas do banco).
 */
export async function processarFilaDeEmail(
  dependencias: DependenciasDoProcessamento,
  ids: readonly string[] | null,
): Promise<ResumoDoProcessamento> {
  const emails = await dependencias.fila.reservar(ids);
  const resumo: ResumoDoProcessamento = { enviados: 0, comErro: 0 };

  for (const [posicao, email] of emails.entries()) {
    if (posicao > 0) await dependencias.esperar();
    try {
      const mensagem = montarMensagemDoEmail(email, dependencias.urlDoAplicativo);
      await dependencias.provedor.enviar({ ...mensagem, remetente: dependencias.remetente });
    } catch (erro) {
      await dependencias.fila.marcarComErro(email.id, descreverErroDoEnvio(erro));
      resumo.comErro += 1;
      continue;
    }
    // Fora do try: o e-mail já saiu, então uma falha ao marcar não é erro de
    // envio. Ela sobe para o log do servidor.
    await dependencias.fila.marcarComoEnviado(email.id);
    resumo.enviados += 1;
  }
  return resumo;
}
