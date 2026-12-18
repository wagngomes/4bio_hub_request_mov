import { z } from "zod";

import { chamarRpcDoServidor } from "@/infraestrutura/servidor/rpc-do-servidor.server";

const esquemaDoResumoDoFechamento = z.object({
  execucoes: z.number(),
  lotes: z.number(),
  emails: z.number(),
});
export type ResumoDoFechamentoAutomatico = z.infer<typeof esquemaDoResumoDoFechamento>;

/**
 * Fecha as execuções em conferência de dias anteriores (horário de Brasília)
 * e os lotes que ficaram completos; enfileira os e-mails de retorno, que a
 * rodada da fila de e-mail envia.
 */
export async function fecharExecucoesPendentes(): Promise<ResumoDoFechamentoAutomatico> {
  return esquemaDoResumoDoFechamento.parse(
    await chamarRpcDoServidor("fechar_execucoes_pendentes", {}),
  );
}
