import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { DadosDoRelatorio } from "@/dominio/relatorio";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { pedirEnvioImediatoDosEmails } from "@/infraestrutura/repositorios/repositorio-de-emails";
import {
  calcularPreviaDoRelatorio,
  enviarRelatorioAgora,
  excluirRelatorio,
  listarRelatorios,
  salvarRelatorio,
  type PedidoDePrevia,
} from "@/infraestrutura/repositorios/repositorio-de-relatorios";

const CHAVE_DOS_RELATORIOS = ["relatorios"] as const;

export function useRelatorios() {
  return useQuery({ queryKey: CHAVE_DOS_RELATORIOS, queryFn: listarRelatorios });
}

export function useSalvarRelatorio() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (dados: DadosDoRelatorio) => salvarRelatorio(dados),
    onSuccess: () => toast.success("Relatório salvo."),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_RELATORIOS }),
  });
}

export function useExcluirRelatorio() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => excluirRelatorio(id),
    onSuccess: () => toast.success("Relatório excluído."),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_RELATORIOS }),
  });
}

/** Enfileira o teste e já pede o envio; se o envio na hora falhar, a rodada agendada manda. */
export function useEnviarRelatorioAgora() {
  return useMutation({
    mutationFn: async (id: string) => {
      const idDoEmail = await enviarRelatorioAgora(id);
      await pedirEnvioImediatoDosEmails([idDoEmail]);
    },
    onSuccess: () => toast.success("Relatório de teste enviado para os destinatários salvos."),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
  });
}

/** Prévia com os dados de agora. Sem blocos não há o que mostrar. */
export function usePreviaDoRelatorio(pedido: PedidoDePrevia) {
  return useQuery({
    queryKey: [...CHAVE_DOS_RELATORIOS, "previa", pedido],
    queryFn: () => calcularPreviaDoRelatorio(pedido),
    enabled: pedido.blocos.length > 0,
    placeholderData: keepPreviousData,
  });
}
