import { supabase } from "@/integrations/supabase/client";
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
