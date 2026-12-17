import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import type {
  DadosDeCriarConta,
  DadosDeEntrar,
  DadosDeEsqueciSenha,
  DadosDeRedefinirSenha,
} from "@/dominio/autenticacao";
import { CAMINHO_DE_LOGIN } from "@/dominio/navegacao";
import {
  criarConta,
  entrar,
  enviarLinkDeRedefinicaoDeSenha,
  listarDominiosPermitidos,
  observarMudancasDaSessao,
  redefinirSenha,
  sair,
} from "@/infraestrutura/repositorios/repositorio-de-autenticacao";
import { CHAVE_DO_USUARIO_ATUAL, consultaDoUsuarioAtual } from "./use-usuario-atual";

export const CHAVE_DOS_DOMINIOS_PERMITIDOS = ["autenticacao", "dominios-permitidos"] as const;

/** Domínios aceitos no cadastro. Sem eles (falha de rede), o banco ainda barra. */
export function useDominiosPermitidos() {
  return useQuery({
    queryKey: CHAVE_DOS_DOMINIOS_PERMITIDOS,
    queryFn: listarDominiosPermitidos,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });
}

/** Entra e devolve o usuário recarregado, para a tela decidir o destino. */
export function useEntrar() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: async (dados: DadosDeEntrar) => {
      await entrar(dados);
      return clienteDeConsultas.fetchQuery({ ...consultaDoUsuarioAtual, staleTime: 0 });
    },
  });
}

export function useCriarConta() {
  return useMutation({ mutationFn: (dados: DadosDeCriarConta) => criarConta(dados) });
}

export function useEnviarLinkDeRedefinicaoDeSenha() {
  return useMutation({
    mutationFn: (dados: DadosDeEsqueciSenha) => enviarLinkDeRedefinicaoDeSenha(dados),
  });
}

export function useRedefinirSenha() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: async (dados: DadosDeRedefinirSenha) => {
      await redefinirSenha(dados);
      return clienteDeConsultas.fetchQuery({ ...consultaDoUsuarioAtual, staleTime: 0 });
    },
  });
}

/** Sai, limpa todo o cache (dados de outro usuário não podem sobrar) e vai ao login. */
export function useSair() {
  const clienteDeConsultas = useQueryClient();
  const navegar = useNavigate();
  return useMutation({
    mutationFn: sair,
    onSettled: async () => {
      clienteDeConsultas.clear();
      await navegar({ href: CAMINHO_DE_LOGIN, replace: true });
    },
  });
}

/**
 * Mantém a tela coerente com a sessão: saiu em outra aba → login;
 * entrou ou mudou o usuário → recarrega o usuário e reavalia as guardas.
 */
export function useSincronizarSessao() {
  const clienteDeConsultas = useQueryClient();
  const roteador = useRouter();

  useEffect(() => {
    return observarMudancasDaSessao((evento) => {
      if (evento === "saiu") {
        clienteDeConsultas.clear();
        void roteador.navigate({ href: CAMINHO_DE_LOGIN, replace: true });
        return;
      }
      if (evento === "entrou" || evento === "atualizou") {
        void clienteDeConsultas
          .invalidateQueries({ queryKey: CHAVE_DO_USUARIO_ATUAL })
          .then(() => roteador.invalidate());
      }
    });
  }, [clienteDeConsultas, roteador]);
}
