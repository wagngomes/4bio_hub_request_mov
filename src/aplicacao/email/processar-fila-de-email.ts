import {
  montarMensagemDoEmail,
  type EmailDaFila,
  type MensagemDeEmail,
  type PedidoDeAnexo,
} from "@/dominio/email";

/** Arquivo pronto para anexar. */
export interface AnexoDoEmail {
  nomeDoArquivo: string;
  conteudoEmBase64: string;
}

/** O que o provedor recebe: a mensagem com os anexos já gerados. */
export type MensagemParaEnvio = Omit<MensagemDeEmail, "anexos"> & {
  remetente: string;
  anexos: AnexoDoEmail[];
};

/** Porta: quem entrega o e-mail (Resend, SMTP...). Lança erro se não entregar. */
export interface ProvedorDeEmail {
  enviar(mensagem: MensagemParaEnvio): Promise<void>;
}

/** Porta: quem gera os anexos pedidos pela mensagem (o Excel do relatório). */
export interface GeradorDeAnexos {
  gerar(pedido: PedidoDeAnexo): Promise<AnexoDoEmail>;
}

/** Porta: a fila no banco (reservar_emails_para_envio, marcar_email_*). */
export interface FilaDeEmail {
  /** null = rodada agendada (os mais antigos); com ids = só aqueles. */
  reservar(ids: readonly string[] | null): Promise<EmailDaFila[]>;
  /** Antes da rodada agendada: enfileira o que tem hora (relatórios devidos). */
  prepararRodadaAgendada(): Promise<void>;
  marcarComoEnviado(id: string): Promise<void>;
  marcarComErro(id: string, erro: string): Promise<void>;
}

export interface DependenciasDoProcessamento {
  fila: FilaDeEmail;
  provedor: ProvedorDeEmail;
  geradorDeAnexos: GeradorDeAnexos;
  remetente: string;
  urlDoAplicativo: string;
  /** Pausa entre envios, para respeitar o limite de requisições do provedor. */
  esperar: () => Promise<void>;
}

export interface ResumoDoProcessamento {
  enviados: number;
  comErro: number;
  /** Falha ao enfileirar os relatórios: a rodada segue com o que já estava na fila. */
  erroAoPrepararRodada?: string;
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
  const resumo: ResumoDoProcessamento = { enviados: 0, comErro: 0 };
  if (ids === null) {
    try {
      await dependencias.fila.prepararRodadaAgendada();
    } catch (erro) {
      resumo.erroAoPrepararRodada = descreverErroDoEnvio(erro);
    }
  }
  const emails = await dependencias.fila.reservar(ids);

  for (const [posicao, email] of emails.entries()) {
    if (posicao > 0) await dependencias.esperar();
    try {
      const { anexos: pedidosDeAnexo = [], ...mensagem } = montarMensagemDoEmail(
        email,
        dependencias.urlDoAplicativo,
      );
      // Anexo que não sai é erro do e-mail: ele não vai pela metade.
      const anexos = await Promise.all(
        pedidosDeAnexo.map((pedido) => dependencias.geradorDeAnexos.gerar(pedido)),
      );
      await dependencias.provedor.enviar({
        ...mensagem,
        anexos,
        remetente: dependencias.remetente,
      });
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
