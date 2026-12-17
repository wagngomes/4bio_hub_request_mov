import { supabase } from "@/integrations/supabase/client";
import {
  EVENTOS_DE_NOTIFICACAO,
  type ConfiguracaoDeNotificacao,
  type ConfiguracaoDoAplicativo,
  type EventoDeNotificacao,
} from "@/dominio/administracao";
import { traduzirErroDoBanco } from "./erros";

function calcularEventoConhecido(evento: string): evento is EventoDeNotificacao {
  return (EVENTOS_DE_NOTIFICACAO as readonly string[]).includes(evento);
}

/** Na ordem de EVENTOS_DE_NOTIFICACAO (a do fluxo da solicitação). */
export async function listarConfiguracoesDeNotificacao(): Promise<ConfiguracaoDeNotificacao[]> {
  const { data, error } = await supabase
    .from("config_notificacao")
    .select("evento, emails, esta_ativo");
  if (error) throw traduzirErroDoBanco(error);

  const configuracoes = data
    .filter((linha) => calcularEventoConhecido(linha.evento))
    .map((linha) => ({
      evento: linha.evento as EventoDeNotificacao,
      emails: linha.emails,
      estaAtivo: linha.esta_ativo,
    }));
  return configuracoes.sort(
    (primeira, segunda) =>
      EVENTOS_DE_NOTIFICACAO.indexOf(primeira.evento) -
      EVENTOS_DE_NOTIFICACAO.indexOf(segunda.evento),
  );
}

export async function salvarConfiguracaoDeNotificacao(
  configuracao: ConfiguracaoDeNotificacao,
): Promise<void> {
  const { error } = await supabase.rpc("salvar_config_notificacao", {
    evento: configuracao.evento,
    emails: configuracao.emails,
    esta_ativo: configuracao.estaAtivo,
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
