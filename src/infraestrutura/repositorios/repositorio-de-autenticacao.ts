import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type {
  DadosDeCriarConta,
  DadosDeEntrar,
  DadosDeEsqueciSenha,
  DadosDeRedefinirSenha,
} from "@/dominio/autenticacao";
import { traduzirErroDeAutenticacao } from "./erros-de-autenticacao";
import { traduzirErroDoBanco } from "./erros";

/** Única porta do front para o Supabase Auth. */

const CAMINHO_DE_RETORNO_DA_CONFIRMACAO = "/";
const CAMINHO_DE_RETORNO_DA_REDEFINICAO = "/redefinir-senha";

function montarEnderecoDeRetorno(caminho: string): string {
  return `${window.location.origin}${caminho}`;
}

export async function entrar({ email, senha }: DadosDeEntrar): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) throw traduzirErroDeAutenticacao(error, "entrar");
}

/**
 * Com a confirmação de e-mail ligada, o Supabase não diz se o e-mail já
 * existe (responde igual): a tela mostra sempre "enviamos um link".
 */
export async function criarConta({ nome, email, senha }: DadosDeCriarConta): Promise<void> {
  const { error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      data: { nome },
      emailRedirectTo: montarEnderecoDeRetorno(CAMINHO_DE_RETORNO_DA_CONFIRMACAO),
    },
  });
  if (error) throw traduzirErroDeAutenticacao(error, "criar-conta");
}

export async function enviarLinkDeRedefinicaoDeSenha({
  email,
}: DadosDeEsqueciSenha): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: montarEnderecoDeRetorno(CAMINHO_DE_RETORNO_DA_REDEFINICAO),
  });
  if (error) throw traduzirErroDeAutenticacao(error, "enviar-link");
}

export async function redefinirSenha({ senha }: DadosDeRedefinirSenha): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) throw traduzirErroDeAutenticacao(error, "redefinir-senha");
}

export async function sair(): Promise<void> {
  await supabase.auth.signOut();
}

export async function obterIdDoUsuarioDaSessao(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export type EventoDaSessao = "entrou" | "saiu" | "recuperacao-de-senha" | "atualizou";

/** Avisa mudanças de sessão (inclusive de outra aba). Devolve a função de cancelar. */
export function observarMudancasDaSessao(aoMudar: (evento: EventoDaSessao) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_IN") aoMudar("entrou");
    else if (evento === "SIGNED_OUT") aoMudar("saiu");
    else if (evento === "PASSWORD_RECOVERY") aoMudar("recuperacao-de-senha");
    else if (evento === "USER_UPDATED") aoMudar("atualizou");
  });
  return () => data.subscription.unsubscribe();
}

// listar_dominios_permitidos entra em types.ts quando o Lovable aplicar a
// docs/sql/0004 e regenerar os tipos; até lá a chamada não é tipada.
interface ClienteComRpcSemTipo {
  rpc(nome: string): PromiseLike<{ data: unknown; error: PostgrestError | null }>;
}

const esquemaDosDominios = z.array(z.string());

/** Domínios aceitos no cadastro (config_app), lidos sem sessão. */
export async function listarDominiosPermitidos(): Promise<string[]> {
  const cliente = supabase as unknown as ClienteComRpcSemTipo;
  const { data, error } = await cliente.rpc("listar_dominios_permitidos");
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDosDominios.parse(data ?? []);
}
