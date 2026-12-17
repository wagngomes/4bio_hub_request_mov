import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { TEMPO_DE_VALIDADE_DO_USUARIO_EM_CACHE_EM_MS } from "@/dominio/constantes";
import type { Perfil } from "@/dominio/perfil";
import type { UsuarioAtual } from "@/dominio/usuario";
import { obterUsuarioAtual } from "@/infraestrutura/repositorios/repositorio-de-usuario";

export const CHAVE_DO_USUARIO_ATUAL = ["sessao", "usuario-atual"] as const;

/** Usada pelas guardas de rota (beforeLoad) e pelos componentes. */
export const consultaDoUsuarioAtual = queryOptions({
  queryKey: CHAVE_DO_USUARIO_ATUAL,
  queryFn: obterUsuarioAtual,
  staleTime: TEMPO_DE_VALIDADE_DO_USUARIO_EM_CACHE_EM_MS,
});

/** Usuário logado. As guardas já carregaram o dado antes da página abrir. */
export function useUsuarioAtual(): UsuarioAtual | null {
  return useSuspenseQuery(consultaDoUsuarioAtual).data;
}

/** Perfil do usuário logado (null = sem perfil, inativo ou sem sessão). */
export function usePerfil(): Perfil | null {
  const usuario = useUsuarioAtual();
  if (usuario === null || !usuario.estaAtivo) return null;
  return usuario.perfil;
}
