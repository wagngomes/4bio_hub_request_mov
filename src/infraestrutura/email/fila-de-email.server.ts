import { z } from "zod";

import type { FilaDeEmail } from "@/aplicacao/email/processar-fila-de-email";
import { chamarRpcDoServidor } from "@/infraestrutura/servidor/rpc-do-servidor.server";

// Só no servidor: as funções da fila são executáveis apenas pela service role.

const esquemaDoEmailReservado = z.object({
  id: z.string(),
  evento: z.string(),
  destinatarios: z.array(z.string()),
  payload: z.unknown(),
});

export const filaDeEmailNoBanco: FilaDeEmail = {
  async reservar(ids) {
    const dados = await chamarRpcDoServidor("reservar_emails_para_envio", {
      ids_dos_emails: ids ? [...ids] : null,
    });
    return z.array(esquemaDoEmailReservado).parse(dados ?? []);
  },
  async marcarComoEnviado(id) {
    await chamarRpcDoServidor("marcar_email_como_enviado", { id_do_email: id });
  },
  async marcarComErro(id, erro) {
    await chamarRpcDoServidor("marcar_email_com_erro", { id_do_email: id, erro });
  },
};
