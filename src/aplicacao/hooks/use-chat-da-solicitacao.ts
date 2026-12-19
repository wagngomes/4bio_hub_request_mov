import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import {
  INTERVALO_DE_ATUALIZACAO_DAS_NAO_LIDAS_EM_MS,
  INTERVALO_DE_ATUALIZACAO_DO_CHAT_EM_MS,
} from "@/dominio/constantes";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  enviarMensagem,
  listarMensagens,
  listarMensagensNaoLidas,
  marcarMensagensComoLidas,
} from "@/infraestrutura/repositorios/repositorio-de-mensagens";

const CHAVE_DO_CHAT = ["chat"] as const;
const CHAVE_DAS_NAO_LIDAS = [...CHAVE_DO_CHAT, "nao-lidas"] as const;

function calcularChaveDasMensagens(idDaSolicitacao: string) {
  return [...CHAVE_DO_CHAT, "mensagens", idDaSolicitacao] as const;
}

/** Mensagens do chat aberto; busca as novas de tempos em tempos. */
export function useMensagensDoChat(idDaSolicitacao: string, estaHabilitado: boolean) {
  return useQuery({
    queryKey: calcularChaveDasMensagens(idDaSolicitacao),
    queryFn: () => listarMensagens(idDaSolicitacao),
    enabled: estaHabilitado,
    refetchInterval: INTERVALO_DE_ATUALIZACAO_DO_CHAT_EM_MS,
  });
}

export function useEnviarMensagem(idDaSolicitacao: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (texto: string) => enviarMensagem(idDaSolicitacao, texto),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () =>
      clienteDeConsultas.invalidateQueries({
        queryKey: calcularChaveDasMensagens(idDaSolicitacao),
      }),
  });
}

/**
 * Com o chat aberto, marca como lidas sempre que chega mensagem nova. Falha ao
 * marcar não incomoda ninguém: só o selo de não lidas fica para trás.
 */
export function useMarcarChatComoLido(idDaSolicitacao: string, idDaUltimaMensagem: string | null) {
  const clienteDeConsultas = useQueryClient();
  useEffect(() => {
    if (idDaUltimaMensagem === null) return;
    marcarMensagensComoLidas(idDaSolicitacao)
      .then(() => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_NAO_LIDAS }))
      .catch((erro: unknown) => console.warn("Não deu para marcar o chat como lido.", erro));
  }, [idDaSolicitacao, idDaUltimaMensagem, clienteDeConsultas]);
}

/** Para os selos das listas: solicitação → não lidas. */
export function useMensagensNaoLidas() {
  return useQuery({
    queryKey: CHAVE_DAS_NAO_LIDAS,
    queryFn: listarMensagensNaoLidas,
    refetchInterval: INTERVALO_DE_ATUALIZACAO_DAS_NAO_LIDAS_EM_MS,
  });
}
