import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import {
  EVENTOS_DE_NOTIFICACAO,
  type ConfiguracaoDeNotificacao,
  type ConfiguracaoDoAplicativo,
  type EventoDeNotificacao,
  type NotificacaoDoCd,
} from "@/dominio/administracao";
import { traduzirErroDoBanco } from "./erros";

// A tabela e as RPCs da 0012 ainda não estão nos tipos gerados: até o Lovable
// aplicar a migration e regenerar os tipos, o acesso a elas é sem tipo. O zod
// confere o que volta.
const clienteDaNotificacaoPorCd = supabase as unknown as SupabaseClient;

function calcularEventoConhecido(evento: string): evento is EventoDeNotificacao {
  return (EVENTOS_DE_NOTIFICACAO as readonly string[]).includes(evento);
}

/** Na ordem de EVENTOS_DE_NOTIFICACAO (a do fluxo da solicitação). */
export async function listarConfiguracoesDeNotificacao(): Promise<ConfiguracaoDeNotificacao[]> {
  const { data, error } = await supabase.from("config_notificacao").select("evento, esta_ativo");
  if (error) throw traduzirErroDoBanco(error);

  const configuracoes = data
    .filter((linha) => calcularEventoConhecido(linha.evento))
    .map((linha) => ({
      evento: linha.evento as EventoDeNotificacao,
      estaAtivo: linha.esta_ativo,
    }));
  return configuracoes.sort(
    (primeira, segunda) =>
      EVENTOS_DE_NOTIFICACAO.indexOf(primeira.evento) -
      EVENTOS_DE_NOTIFICACAO.indexOf(segunda.evento),
  );
}

/** Liga ou desliga o evento (vale para todos os CDs). */
export async function ligarNotificacao(configuracao: ConfiguracaoDeNotificacao): Promise<void> {
  const { error } = await clienteDaNotificacaoPorCd.rpc("ligar_notificacao", {
    evento: configuracao.evento,
    esta_ativo: configuracao.estaAtivo,
  });
  if (error) throw traduzirErroDoBanco(error);
}

const esquemaDaNotificacaoDoCd = z
  .object({
    cd_codigo: z.string(),
    emails_como_origem: z.array(z.string()),
    emails_como_destino: z.array(z.string()),
  })
  .transform((linha): NotificacaoDoCd => ({
    cdCodigo: linha.cd_codigo,
    emailsComoOrigem: linha.emails_como_origem,
    emailsComoDestino: linha.emails_como_destino,
  }));

/** Só os CDs que já têm listas salvas; os outros não têm linha. */
export async function listarNotificacoesDosCds(): Promise<NotificacaoDoCd[]> {
  const { data, error } = await clienteDaNotificacaoPorCd
    .from("cd_notificacao")
    .select("cd_codigo, emails_como_origem, emails_como_destino");
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDaNotificacaoDoCd).parse(data);
}

export async function salvarNotificacaoDoCd(notificacao: NotificacaoDoCd): Promise<void> {
  const { error } = await clienteDaNotificacaoPorCd.rpc("salvar_notificacao_do_cd", {
    cd_codigo: notificacao.cdCodigo,
    emails_como_origem: notificacao.emailsComoOrigem,
    emails_como_destino: notificacao.emailsComoDestino,
  });
  if (error) throw traduzirErroDoBanco(error);
}

export async function obterConfiguracaoDoAplicativo(): Promise<ConfiguracaoDoAplicativo> {
  const { data, error } = await supabase
    .from("config_app")
    .select("dominios_permitidos, emails_admin_iniciais")
    .single();
  if (error) throw traduzirErroDoBanco(error);
  return {
    dominiosPermitidos: data.dominios_permitidos,
    emailsAdminIniciais: data.emails_admin_iniciais,
  };
}

export async function salvarConfiguracaoDoAplicativo(
  configuracao: ConfiguracaoDoAplicativo,
): Promise<void> {
  const { error } = await supabase.rpc("salvar_config_app", {
    dominios_permitidos: configuracao.dominiosPermitidos,
    emails_admin_iniciais: configuracao.emailsAdminIniciais,
  });
  if (error) throw traduzirErroDoBanco(error);
}
