import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { MensagemDoChat } from "@/dominio/chat";
import { PERFIS, type Perfil } from "@/dominio/perfil";
import { traduzirErroDoBanco } from "./erros";

// As tabelas, views e RPCs da 0014 ainda não estão nos tipos gerados: até o
// Lovable aplicar a migration e regenerar os tipos, o acesso é sem tipo. O zod
// confere o que volta.
const clienteDoChat = supabase as unknown as SupabaseClient;

function lerPerfil(valor: string | null): Perfil | null {
  return PERFIS.find((perfil) => perfil === valor) ?? null;
}

const esquemaDaMensagem = z
  .object({
    id: z.string(),
    solicitacao_id: z.string(),
    autor_id: z.string(),
    autor_nome: z.string().nullable(),
    autor_perfil: z.string().nullable(),
    texto: z.string(),
    created_at: z.string(),
    e_minha: z.boolean(),
  })
  .transform((linha): MensagemDoChat => ({
    id: linha.id,
    solicitacaoId: linha.solicitacao_id,
    autorId: linha.autor_id,
    autorNome: linha.autor_nome,
    autorPerfil: lerPerfil(linha.autor_perfil),
    texto: linha.texto,
    criadaEm: linha.created_at,
    eMinha: linha.e_minha,
  }));

/** Da mais antiga para a mais nova (RLS: só quem vê a solicitação). */
export async function listarMensagens(idDaSolicitacao: string): Promise<MensagemDoChat[]> {
  const { data, error } = await clienteDoChat
    .from("solicitacao_mensagem_detalhada")
    .select("id, solicitacao_id, autor_id, autor_nome, autor_perfil, texto, created_at, e_minha")
    .eq("solicitacao_id", idDaSolicitacao)
    .order("created_at");
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDaMensagem).parse(data);
}

export async function enviarMensagem(idDaSolicitacao: string, texto: string): Promise<string> {
  const { data, error } = await clienteDoChat.rpc("enviar_mensagem", {
    id_da_solicitacao: idDaSolicitacao,
    texto,
  });
  if (error) throw traduzirErroDoBanco(error);
  return z.string().parse(data);
}

export async function marcarMensagensComoLidas(idDaSolicitacao: string): Promise<void> {
  const { error } = await clienteDoChat.rpc("marcar_mensagens_como_lidas", {
    id_da_solicitacao: idDaSolicitacao,
  });
  if (error) throw traduzirErroDoBanco(error);
}

/** Solicitação → quantidade de mensagens dos outros ainda não lidas (só as com alguma). */
export async function listarMensagensNaoLidas(): Promise<Map<string, number>> {
  const { data, error } = await clienteDoChat
    .from("resumo_das_mensagens_da_solicitacao")
    .select("solicitacao_id, quantidade_nao_lida")
    .gt("quantidade_nao_lida", 0);
  if (error) throw traduzirErroDoBanco(error);
  const linhas = z
    .array(z.object({ solicitacao_id: z.string(), quantidade_nao_lida: z.coerce.number() }))
    .parse(data);
  return new Map(linhas.map((linha) => [linha.solicitacao_id, linha.quantidade_nao_lida]));
}
