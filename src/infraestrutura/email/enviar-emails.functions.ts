import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { EMAILS_POR_RODADA_DE_ENVIO } from "@/dominio/constantes";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Envio na hora: o front chama logo depois de uma RPC que enfileirou e-mail
 * (enviar, inativar, reenviar). Exige usuário logado; só processa os ids
 * pedidos. Se falhar, a rodada agendada tenta de novo.
 */
export const enviarEmailsDaFila = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ ids: z.array(z.uuid()).min(1).max(EMAILS_POR_RODADA_DE_ENVIO) }))
  .handler(async ({ data }) => {
    // Imports dentro do handler: estes módulos só existem no servidor.
    const { getRequest } = await import("@tanstack/react-start/server");
    const { processarFilaNoServidor } = await import("./processar-fila.server");
    return processarFilaNoServidor(data.ids, new URL(getRequest().url).origin);
  });
