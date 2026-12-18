import { createFileRoute } from "@tanstack/react-router";

/**
 * Fechamento automático (workflow diário do Lovable, logo depois da meia-noite
 * de Brasília): torna definitivo o que ficou em conferência nos dias
 * anteriores, como o fechamento das 23h59 do PRD.
 * Protegida pela chave do agendamento (LOVABLE_CRON_SECRET).
 */
export const Route = createFileRoute("/api/operacao/fechar-execucoes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const recusa = await authenticateCronRequest(request);
        if (recusa) return recusa;

        const { fecharExecucoesPendentes } =
          await import("@/infraestrutura/operacao/fechamento-automatico.server");
        try {
          return Response.json(await fecharExecucoesPendentes());
        } catch (erro) {
          console.error(erro);
          const mensagem = erro instanceof Error ? erro.message : "Erro no fechamento automático.";
          return Response.json({ erro: mensagem }, { status: 500 });
        }
      },
    },
  },
});
