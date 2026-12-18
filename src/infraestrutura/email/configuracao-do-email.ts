/**
 * Configuração do envio, lida das variáveis do servidor (Secrets do Lovable):
 *
 * - RESEND_API_KEY: chave do Resend (conector do Lovable).
 * - EMAIL_REMETENTE: ex. "4BIO Transferências <avisos@seudominio.com.br>".
 *   O domínio precisa estar verificado no Resend.
 * - URL_DO_APLICATIVO (opcional): endereço publicado, para os links do e-mail.
 *   Sem ela, vale o endereço da própria requisição.
 */
export interface ConfiguracaoDoEmail {
  chaveDoResend: string;
  remetente: string;
  urlDoAplicativo: string;
}

export const CODIGO_DE_ERRO_DA_CONFIGURACAO_DO_EMAIL = "EMAIL_SEM_CONFIGURACAO";

export class ErroDaConfiguracaoDoEmail extends Error {
  readonly codigo = CODIGO_DE_ERRO_DA_CONFIGURACAO_DO_EMAIL;

  constructor(variaveisAusentes: readonly string[]) {
    super(
      `${CODIGO_DE_ERRO_DA_CONFIGURACAO_DO_EMAIL}: faltam as variáveis do servidor ${variaveisAusentes.join(", ")}.`,
    );
    this.name = "ErroDaConfiguracaoDoEmail";
  }
}

type VariaveisDoServidor = Readonly<Record<string, string | undefined>>;

function lerVariavel(variaveis: VariaveisDoServidor, nome: string): string | null {
  const valor = variaveis[nome]?.trim();
  return valor ? valor : null;
}

/** Lança ErroDaConfiguracaoDoEmail antes de reservar qualquer e-mail. */
export function lerConfiguracaoDoEmail(
  variaveis: VariaveisDoServidor,
  origemDaRequisicao: string,
): ConfiguracaoDoEmail {
  const chaveDoResend = lerVariavel(variaveis, "RESEND_API_KEY");
  const remetente = lerVariavel(variaveis, "EMAIL_REMETENTE");
  const ausentes = [
    ...(chaveDoResend ? [] : ["RESEND_API_KEY"]),
    ...(remetente ? [] : ["EMAIL_REMETENTE"]),
  ];
  if (!chaveDoResend || !remetente) throw new ErroDaConfiguracaoDoEmail(ausentes);

  return {
    chaveDoResend,
    remetente,
    urlDoAplicativo: lerVariavel(variaveis, "URL_DO_APLICATIVO") ?? origemDaRequisicao,
  };
}
