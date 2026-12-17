import type { Perfil } from "./perfil";

/** Quem está logado, como a tabela `usuario` o descreve. */
export interface UsuarioAtual {
  id: string;
  nome: string;
  email: string;
  /** null = ainda sem perfil: aguarda liberação de um admin. */
  perfil: Perfil | null;
  estaAtivo: boolean;
}

/** Usuário que já pode usar o sistema: ativo e com perfil. */
export type UsuarioLiberado = UsuarioAtual & { perfil: Perfil };

export function calcularUsuarioEstaLiberado(usuario: UsuarioAtual): usuario is UsuarioLiberado {
  return usuario.estaAtivo && usuario.perfil !== null;
}

/** "Wagner Gomes" → "Wagner"; sem nome, o próprio texto. */
export function extrairPrimeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}
