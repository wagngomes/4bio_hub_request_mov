import { supabase } from "@/integrations/supabase/client";
import type { UsuarioDaAdministracao } from "@/dominio/administracao";
import type { Perfil } from "@/dominio/perfil";
import type { UsuarioAtual } from "@/dominio/usuario";
import { obterIdDoUsuarioDaSessao } from "./repositorio-de-autenticacao";
import { traduzirErroDoBanco } from "./erros";

/**
 * Usuário logado, ou null sem sessão. O RLS deixa cada um ler a própria
 * linha (mesmo inativo), então a ausência da linha também vira null.
 */
export async function obterUsuarioAtual(): Promise<UsuarioAtual | null> {
  const idDoUsuario = await obterIdDoUsuarioDaSessao();
  if (idDoUsuario === null) return null;

  const { data, error } = await supabase
    .from("usuario")
    .select("id, nome, email, perfil, esta_ativo")
    .eq("id", idDoUsuario)
    .maybeSingle();
  if (error) throw traduzirErroDoBanco(error);
  if (data === null) return null;

  return {
    id: data.id,
    nome: data.nome,
    email: data.email,
    perfil: data.perfil,
    estaAtivo: data.esta_ativo,
  };
}

// ------------------------------------------------------------------ administração

/** Todos os usuários (o RLS só devolve a lista inteira para admin). */
export async function listarUsuarios(): Promise<UsuarioDaAdministracao[]> {
  const { data, error } = await supabase
    .from("usuario")
    .select("id, nome, email, perfil, esta_ativo, created_at")
    .order("nome");
  if (error) throw traduzirErroDoBanco(error);
  return data.map((linha) => ({
    id: linha.id,
    nome: linha.nome,
    email: linha.email,
    perfil: linha.perfil,
    estaAtivo: linha.esta_ativo,
    criadoEm: linha.created_at,
  }));
}

/** perfil = null tira o acesso (volta para "aguardando liberação"). */
export async function definirPerfil(idDoUsuario: string, perfil: Perfil | null): Promise<void> {
  const { error } = await supabase.rpc("definir_perfil", {
    id_do_usuario: idDoUsuario,
    // O tipo gerado não aceita null, mas a RPC aceita (tira o acesso).
    novo_perfil: perfil as Perfil,
  });
  if (error) throw traduzirErroDoBanco(error);
}

export async function definirAtivo(idDoUsuario: string, estaAtivo: boolean): Promise<void> {
  const { error } = await supabase.rpc("definir_ativo", {
    id_do_usuario: idDoUsuario,
    novo_esta_ativo: estaAtivo,
  });
  if (error) throw traduzirErroDoBanco(error);
}
