import { z } from "zod";

import { TAMANHO_MINIMO_DA_SENHA } from "./constantes";

/**
 * Regras dos formulários de autenticação.
 *
 * A lista de domínios aceitos vem do banco (listar_dominios_permitidos), e o
 * banco revalida no cadastro (trigger em auth.users). Aqui ela só serve para
 * avisar o usuário antes de enviar: o erro do trigger chega genérico ao front.
 */

export const MENSAGEM_DE_EMAIL_INVALIDO = "Informe um e-mail válido.";
export const MENSAGEM_DE_SENHA_CURTA = `A senha precisa ter pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`;
export const MENSAGEM_DE_SENHAS_DIFERENTES = "As senhas não conferem.";

export function extrairDominioDoEmail(email: string): string {
  const posicaoDaArroba = email.lastIndexOf("@");
  if (posicaoDaArroba < 0) return "";
  return email
    .slice(posicaoDaArroba + 1)
    .trim()
    .toLowerCase();
}

/** Mesma comparação do banco (calcular_dominio_e_permitido): domínio exato, sem subdomínio. */
export function calcularEmailTemDominioPermitido(
  email: string,
  dominiosPermitidos: readonly string[],
): boolean {
  const dominioDoEmail = extrairDominioDoEmail(email);
  return dominiosPermitidos.some((dominio) => dominio.toLowerCase() === dominioDoEmail);
}

/** ["4bio.com.br", "profarma.com.br"] → "@4bio.com.br ou @profarma.com.br". */
export function formatarDominiosParaExibicao(dominiosPermitidos: readonly string[]): string {
  const dominiosComArroba = dominiosPermitidos.map((dominio) => `@${dominio}`);
  if (dominiosComArroba.length <= 1) return dominiosComArroba.join("");
  const ultimoDominio = dominiosComArroba[dominiosComArroba.length - 1];
  return `${dominiosComArroba.slice(0, -1).join(", ")} ou ${ultimoDominio}`;
}

export function montarMensagemDeDominioRecusado(dominiosPermitidos: readonly string[]): string {
  return `Use seu e-mail corporativo (${formatarDominiosParaExibicao(dominiosPermitidos)}).`;
}

const campoDeEmail = z.string().trim().toLowerCase().pipe(z.email(MENSAGEM_DE_EMAIL_INVALIDO));
const campoDeSenhaNova = z.string().min(TAMANHO_MINIMO_DA_SENHA, MENSAGEM_DE_SENHA_CURTA);

export const esquemaDeEntrar = z.object({
  email: campoDeEmail,
  // No login não se valida o tamanho: a mensagem de erro é sempre a genérica.
  senha: z.string().min(1, "Informe a senha."),
});
export type DadosDeEntrar = z.infer<typeof esquemaDeEntrar>;

/** Sem domínios carregados (falha de rede), a checagem fica só no banco. */
export function criarEsquemaDeCriarConta(dominiosPermitidos: readonly string[]) {
  return z
    .object({
      nome: z.string().trim().min(1, "Informe seu nome."),
      email: campoDeEmail,
      senha: campoDeSenhaNova,
      confirmacaoDaSenha: z.string(),
    })
    .refine(
      (dados) =>
        dominiosPermitidos.length === 0 ||
        calcularEmailTemDominioPermitido(dados.email, dominiosPermitidos),
      { path: ["email"], message: montarMensagemDeDominioRecusado(dominiosPermitidos) },
    )
    .refine((dados) => dados.senha === dados.confirmacaoDaSenha, {
      path: ["confirmacaoDaSenha"],
      message: MENSAGEM_DE_SENHAS_DIFERENTES,
    });
}
export type DadosDeCriarConta = z.infer<ReturnType<typeof criarEsquemaDeCriarConta>>;

export const esquemaDeEsqueciSenha = z.object({ email: campoDeEmail });
export type DadosDeEsqueciSenha = z.infer<typeof esquemaDeEsqueciSenha>;

export const esquemaDeRedefinirSenha = z
  .object({ senha: campoDeSenhaNova, confirmacaoDaSenha: z.string() })
  .refine((dados) => dados.senha === dados.confirmacaoDaSenha, {
    path: ["confirmacaoDaSenha"],
    message: MENSAGEM_DE_SENHAS_DIFERENTES,
  });
export type DadosDeRedefinirSenha = z.infer<typeof esquemaDeRedefinirSenha>;
