import { createFileRoute } from "@tanstack/react-router";

/**
 * Rodada agendada da fila de e-mail (workflow do Lovable, a cada 5 minutos).
 * Antes, enfileira os relatórios que chegaram na hora (0013). Depois envia o que
 * estiver pendente ou com erro, até o máximo de tentativas.
 * Protegida pela chave do agendamento (LOVABLE_CRON_SECRET).
 */
export const Route = createFileRoute("/api/emails/processar-fila")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const recusa = await authenticateCronRequest(request);
        if (recusa) return recusa;

        const { processarFilaNoServidor } =
          await import("@/infraestrutura/email/processar-fila.server");
        try {
          const resumo = await processarFilaNoServidor(null, new URL(request.url).origin);
          if (resumo.erroAoPrepararRodada) console.error(resumo.erroAoPrepararRodada);
          return Response.json(resumo);
        } catch (erro) {
          console.error(erro);
          const mensagem = erro instanceof Error ? erro.message : "Erro ao processar a fila.";
          return Response.json({ erro: mensagem }, { status: 500 });
        }
      },
    },
  },
});
