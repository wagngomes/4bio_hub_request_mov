import { ErroDeNegocio } from "./erros";

/**
 * Tradução dos erros do Supabase Auth. Regras:
 *   - login com falha é sempre "E-mail ou senha inválidos" (não diz qual errou);
 *   - o erro do trigger de domínio chega genérico ("Database error saving new
 *     user"), por isso o cadastro recusado cita o e-mail corporativo.
 */

export type OperacaoDeAutenticacao = "entrar" | "criar-conta" | "enviar-link" | "redefinir-senha";

export const ERROS_DE_AUTENTICACAO = {
  credenciaisInvalidas: {
    codigo: "AUTH_CREDENCIAIS_INVALIDAS",
    mensagem: "E-mail ou senha inválidos.",
  },
  emailNaoConfirmado: {
    codigo: "AUTH_EMAIL_NAO_CONFIRMADO",
    mensagem: "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  },
  muitasTentativas: {
    codigo: "AUTH_MUITAS_TENTATIVAS",
    mensagem: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.",
  },
  senhaFraca: {
    codigo: "AUTH_SENHA_FRACA",
    mensagem: "Senha fraca. Use uma senha mais longa, misturando letras e números.",
  },
  senhaIgualAAtual: {
    codigo: "AUTH_SENHA_IGUAL",
    mensagem: "A nova senha precisa ser diferente da atual.",
  },
  cadastroRecusado: {
    codigo: "AUTH_CADASTRO_RECUSADO",
    mensagem: "Não foi possível criar a conta. Confira se o e-mail é corporativo.",
  },
  linkInvalido: {
    codigo: "AUTH_LINK_INVALIDO",
    mensagem: "O link expirou ou já foi usado. Peça um novo.",
  },
  falhaInesperada: {
    codigo: "AUTH_FALHA_INESPERADA",
    mensagem: "Não foi possível falar com o servidor. Tente de novo em instantes.",
  },
} as const;

type ChaveDoErro = keyof typeof ERROS_DE_AUTENTICACAO;

const STATUS_DE_LIMITE_DE_REQUISICOES = 429;
const STATUS_DE_ERRO_DO_SERVIDOR = 500;

function lerCampo(erro: unknown, campo: "code" | "status" | "message"): unknown {
  if (typeof erro !== "object" || erro === null || !(campo in erro)) return undefined;
  return (erro as Record<string, unknown>)[campo];
}

function escolherErro(erro: unknown, operacao: OperacaoDeAutenticacao): ChaveDoErro {
  const codigo = lerCampo(erro, "code");
  const status = lerCampo(erro, "status");
  const mensagem = String(lerCampo(erro, "message") ?? "");

  if (
    codigo === "over_request_rate_limit" ||
    codigo === "over_email_send_rate_limit" ||
    status === STATUS_DE_LIMITE_DE_REQUISICOES
  ) {
    return "muitasTentativas";
  }
  if (codigo === "weak_password") return "senhaFraca";
  if (codigo === "same_password") return "senhaIgualAAtual";
  if (codigo === "otp_expired" || codigo === "session_not_found" || codigo === "session_expired") {
    return "linkInvalido";
  }

  if (operacao === "entrar") {
    if (codigo === "email_not_confirmed") return "emailNaoConfirmado";
    if (codigo === "invalid_credentials" || codigo === "user_banned") return "credenciaisInvalidas";
  }

  if (operacao === "criar-conta") {
    const recusadoPeloBanco =
      codigo === "unexpected_failure" ||
      status === STATUS_DE_ERRO_DO_SERVIDOR ||
      mensagem.includes("Database error") ||
      mensagem.includes("USUARIO_DOMINIO_INVALIDO");
    if (
      recusadoPeloBanco ||
      codigo === "email_address_invalid" ||
      codigo === "email_address_not_authorized"
    ) {
      return "cadastroRecusado";
    }
  }

  return "falhaInesperada";
}

export function traduzirErroDeAutenticacao(
  erro: unknown,
  operacao: OperacaoDeAutenticacao,
): ErroDeNegocio {
  const { codigo, mensagem } = ERROS_DE_AUTENTICACAO[escolherErro(erro, operacao)];
  return new ErroDeNegocio(codigo, mensagem);
}
