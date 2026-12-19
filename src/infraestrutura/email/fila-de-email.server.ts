import { z } from "zod";

import type { FilaDeEmail } from "@/aplicacao/email/processar-fila-de-email";
import {
  chamarRpcDoServidor,
  chamarRpcDoServidorSemTipo,
} from "@/infraestrutura/servidor/rpc-do-servidor.server";

// Só no servidor: as funções da fila são executáveis apenas pela service role.

const esquemaDoEmailReservado = z.object({
  id: z.string(),
  evento: z.string(),
  destinatarios: z.array(z.string()),
  payload: z.unknown(),
});

export const filaDeEmailNoBanco: FilaDeEmail = {
  async reservar(ids) {
    // Sem ids: o banco usa o padrão (null) e faz a rodada completa.
    const dados = await chamarRpcDoServidor(
      "reservar_emails_para_envio",
      ids ? { ids_dos_emails: [...ids] } : {},
    );
    return z.array(esquemaDoEmailReservado).parse(dados ?? []);
  },
  async prepararRodadaAgendada() {
    // 0013: enfileira os relatórios na hora (sem tipo até o Lovable regenerar types.ts).
    await chamarRpcDoServidorSemTipo("enfileirar_relatorios_devidos");
  },
  async marcarComoEnviado(id) {
    await chamarRpcDoServidor("marcar_email_como_enviado", { id_do_email: id });
  },
  async marcarComErro(id, erro) {
    await chamarRpcDoServidor("marcar_email_com_erro", { id_do_email: id, erro });
  },
};
