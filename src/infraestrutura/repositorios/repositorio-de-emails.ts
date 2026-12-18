import { supabase } from "@/integrations/supabase/client";
import type { EmailComErro } from "@/dominio/email";
import { enviarEmailsDaFila } from "@/infraestrutura/email/enviar-emails.functions";
import { traduzirErroDoBanco } from "./erros";

const QUANTIDADE_MAXIMA_DE_EMAILS_COM_ERRO = 200;

/** E-mails com erro, do mais recente ao mais antigo (RLS: só admin lê a fila). */
export async function listarEmailsComErro(): Promise<EmailComErro[]> {
  const { data, error } = await supabase
    .from("fila_email")
    .select("id, evento, destinatarios, tentativas, erro, created_at")
    .eq("status", "erro")
    .order("created_at", { ascending: false })
    .limit(QUANTIDADE_MAXIMA_DE_EMAILS_COM_ERRO);
  if (error) throw traduzirErroDoBanco(error);
  return data.map((linha) => ({
    id: linha.id,
    evento: linha.evento,
    destinatarios: linha.destinatarios,
    tentativas: linha.tentativas,
    erro: linha.erro,
    criadoEm: linha.created_at,
  }));
}

/** Zera as tentativas do e-mail (admin). Devolve o id para o envio na hora. */
export async function reenviarEmail(id: string): Promise<string> {
  // reenviar_email (0007) entra nos tipos gerados quando o Lovable aplicar a migration.
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    nome: string,
    argumentos: Record<string, unknown>,
  ) => PromiseLike<{ error: unknown }>;
  const { error } = await rpc("reenviar_email", { id_do_email: id });
  if (error) throw traduzirErroDoBanco(error);
  return id;
}

/**
 * Pede ao servidor o envio na hora. Nunca falha para quem chamou: se não der,
 * o e-mail continua na fila e a rodada agendada tenta de novo.
 */
export async function pedirEnvioImediatoDosEmails(
  ids: readonly (string | null | undefined)[],
): Promise<void> {
  const idsValidos = ids.filter((id): id is string => Boolean(id));
  if (idsValidos.length === 0) return;
  try {
    await enviarEmailsDaFila({ data: { ids: idsValidos } });
  } catch (erro) {
    console.warn("Envio na hora falhou; a fila tenta de novo.", erro);
  }
}
