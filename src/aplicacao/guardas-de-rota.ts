import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

import {
  CAMINHO_DE_LOGIN,
  calcularCaminhoInicialDoUsuario,
  calcularDestinoSeguro,
  calcularRedirecionamentoDaAreaLogada,
} from "@/dominio/navegacao";
import { calcularUsuarioEstaLiberado, type UsuarioLiberado } from "@/dominio/usuario";
import { consultaDoUsuarioAtual } from "./hooks/use-usuario-atual";

/**
 * Guardas usadas no beforeLoad das rotas. As regras ficam no domínio
 * (navegacao.ts); aqui só se carrega o usuário e se converte em redirect.
 * As rotas que usam estas guardas têm ssr: false, porque a sessão fica no
 * navegador (localStorage) e o servidor não a enxerga.
 */

interface ContextoDaGuarda {
  context: { queryClient: QueryClient };
  location: { pathname: string; href: string };
}

function carregarUsuario(clienteDeConsultas: QueryClient) {
  return clienteDeConsultas.ensureQueryData({ ...consultaDoUsuarioAtual, revalidateIfStale: true });
}

/** Área logada: exige sessão, perfil ativo e acesso ao caminho. */
export async function exigirAcessoAAreaLogada({
  context,
  location,
}: ContextoDaGuarda): Promise<{ usuario: UsuarioLiberado }> {
  const usuario = await carregarUsuario(context.queryClient);
  const destino = calcularRedirecionamentoDaAreaLogada(usuario, location.pathname);

  if (destino === CAMINHO_DE_LOGIN) {
    throw redirect({ to: "/login", search: { destino: location.href } });
  }
  if (destino !== null) throw redirect({ href: destino });
  if (usuario === null || !calcularUsuarioEstaLiberado(usuario)) {
    throw redirect({ to: "/login" });
  }
  return { usuario };
}

/** Login e cadastro: quem já está logado segue para a própria tela. */
export async function desviarQuemJaEstaLogado(
  { context }: ContextoDaGuarda,
  destinoPedido: string | undefined,
): Promise<void> {
  const usuario = await carregarUsuario(context.queryClient);
  if (usuario === null) return;
  throw redirect({ href: calcularDestinoDepoisDeEntrar(usuario, destinoPedido) });
}

/** /aguardando: só para quem está logado e ainda não foi liberado. */
export async function exigirUsuarioAguardandoLiberacao({ context }: ContextoDaGuarda) {
  const usuario = await carregarUsuario(context.queryClient);
  if (usuario === null) throw redirect({ to: "/login" });
  if (calcularUsuarioEstaLiberado(usuario)) {
    throw redirect({ href: calcularCaminhoInicialDoUsuario(usuario) });
  }
  return { usuario };
}

/** Destino pedido (?destino=) se for interno; senão a tela inicial do usuário. */
export function calcularDestinoDepoisDeEntrar(
  usuario: Parameters<typeof calcularCaminhoInicialDoUsuario>[0],
  destinoPedido: string | undefined,
): string {
  const caminhoInicial = calcularCaminhoInicialDoUsuario(usuario);
  const usuarioEstaLiberado = usuario !== null && calcularUsuarioEstaLiberado(usuario);
  if (!usuarioEstaLiberado) return caminhoInicial;
  return calcularDestinoSeguro(destinoPedido) ?? caminhoInicial;
}
