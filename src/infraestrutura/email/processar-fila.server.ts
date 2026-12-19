import {
  processarFilaDeEmail,
  type ResumoDoProcessamento,
} from "@/aplicacao/email/processar-fila-de-email";
import { INTERVALO_ENTRE_ENVIOS_DE_EMAIL_EM_MS } from "@/dominio/constantes";
import { lerConfiguracaoDoEmail } from "./configuracao-do-email";
import { filaDeEmailNoBanco } from "./fila-de-email.server";
import { geradorDeAnexosDoServidor } from "./gerador-de-anexos.server";
import { criarProvedorResend } from "./provedor-resend";

function esperarEntreEnvios(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, INTERVALO_ENTRE_ENVIOS_DE_EMAIL_EM_MS));
}

/**
 * Monta as dependências reais (banco + Resend) e processa a fila.
 * ids null = rodada agendada; com ids = envio na hora daqueles e-mails.
 */
export async function processarFilaNoServidor(
  ids: readonly string[] | null,
  origemDaRequisicao: string,
): Promise<ResumoDoProcessamento> {
  const configuracao = lerConfiguracaoDoEmail(process.env, origemDaRequisicao);
  return processarFilaDeEmail(
    {
      fila: filaDeEmailNoBanco,
      provedor: criarProvedorResend({ chaveDaApi: configuracao.chaveDoResend }),
      geradorDeAnexos: geradorDeAnexosDoServidor,
      remetente: configuracao.remetente,
      urlDoAplicativo: configuracao.urlDoAplicativo,
      esperar: esperarEntreEnvios,
    },
    ids,
  );
}
