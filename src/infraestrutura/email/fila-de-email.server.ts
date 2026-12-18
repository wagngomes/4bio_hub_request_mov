import { z } from "zod";

import type { FilaDeEmail } from "@/aplicacao/email/processar-fila-de-email";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Só no servidor: as funções da fila são executáveis apenas pela service role.

const esquemaDoEmailReservado = z.object({
  id: z.string(),
  evento: z.string(),
  destinatarios: z.array(z.string()),
  payload: z.unknown(),
});

type ResultadoDaRpc = { data: unknown; error: { message: string } | null };

// As RPCs da 0007 entram nos tipos gerados depois que o Lovable aplicar a
// migration; até lá, a chamada passa sem o tipo da função.
async function chamarRpc(nome: string, argumentos: Record<string, unknown>): Promise<unknown> {
  const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
    nome: string,
    argumentos: Record<string, unknown>,
  ) => PromiseLike<ResultadoDaRpc>;
  const { data, error } = await rpc(nome, argumentos);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data;
}

export const filaDeEmailNoBanco: FilaDeEmail = {
  async reservar(ids) {
    const dados = await chamarRpc("reservar_emails_para_envio", {
      ids_dos_emails: ids ? [...ids] : null,
    });
    return z.array(esquemaDoEmailReservado).parse(dados ?? []);
  },
  async marcarComoEnviado(id) {
    await chamarRpc("marcar_email_como_enviado", { id_do_email: id });
  },
  async marcarComErro(id, erro) {
    await chamarRpc("marcar_email_com_erro", { id_do_email: id, erro });
  },
};
