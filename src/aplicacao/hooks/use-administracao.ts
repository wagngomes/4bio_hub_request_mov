import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";

import type {
  ConfiguracaoDeNotificacao,
  ConfiguracaoDoAplicativo,
  DadosDoCd,
  NotificacaoDoCd,
} from "@/dominio/administracao";
import type { Perfil } from "@/dominio/perfil";
import { listarCds, salvarCd } from "@/infraestrutura/repositorios/repositorio-de-cds";
import {
  ligarNotificacao,
  listarConfiguracoesDeNotificacao,
  listarNotificacoesDosCds,
  obterConfiguracaoDoAplicativo,
  salvarConfiguracaoDoAplicativo,
  salvarNotificacaoDoCd,
} from "@/infraestrutura/repositorios/repositorio-de-configuracoes";
import {
  definirAtivo,
  definirPerfil,
  listarUsuarios,
} from "@/infraestrutura/repositorios/repositorio-de-usuario";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  listarEmailsComErro,
  pedirEnvioImediatoDosEmails,
  reenviarEmail,
} from "@/infraestrutura/repositorios/repositorio-de-emails";
import { CHAVE_DOS_DOMINIOS_PERMITIDOS } from "./use-autenticacao";
import { CHAVE_DO_USUARIO_ATUAL } from "./use-usuario-atual";

const CHAVES = {
  usuarios: ["administracao", "usuarios"],
  notificacoes: ["administracao", "notificacoes"],
  notificacoesDosCds: ["administracao", "notificacoes-dos-cds"],
  configuracaoDoAplicativo: ["administracao", "configuracao-do-aplicativo"],
  cds: ["cds"],
  emailsComErro: ["administracao", "emails-com-erro"],
} as const satisfies Record<string, QueryKey>;

/**
 * Mutação de administração: avisa sucesso ou erro (texto do banco) e
 * recarrega as consultas afetadas.
 */
function useMutacaoDeAdministracao<Dados>(
  executar: (dados: Dados) => Promise<unknown>,
  chavesAfetadas: readonly QueryKey[],
  mensagemDeSucesso: string,
) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSuccess: () => toast.success(mensagemDeSucesso),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () =>
      Promise.all(
        chavesAfetadas.map((chave) => clienteDeConsultas.invalidateQueries({ queryKey: chave })),
      ),
  });
}

// --------------------------------------------------------------------- usuários

export function useUsuarios() {
  return useQuery({ queryKey: CHAVES.usuarios, queryFn: listarUsuarios });
}

export function useDefinirPerfil() {
  return useMutacaoDeAdministracao(
    ({ idDoUsuario, perfil }: { idDoUsuario: string; perfil: Perfil | null }) =>
      definirPerfil(idDoUsuario, perfil),
    [CHAVES.usuarios, CHAVE_DO_USUARIO_ATUAL],
    "Perfil atualizado.",
  );
}

export function useDefinirAtivo() {
  return useMutacaoDeAdministracao(
    ({ idDoUsuario, estaAtivo }: { idDoUsuario: string; estaAtivo: boolean }) =>
      definirAtivo(idDoUsuario, estaAtivo),
    [CHAVES.usuarios],
    "Usuário atualizado.",
  );
}

// ---------------------------------------------------------------- notificações

export function useConfiguracoesDeNotificacao() {
  return useQuery({ queryKey: CHAVES.notificacoes, queryFn: listarConfiguracoesDeNotificacao });
}

export function useLigarNotificacao() {
  return useMutacaoDeAdministracao(
    (configuracao: ConfiguracaoDeNotificacao) => ligarNotificacao(configuracao),
    [CHAVES.notificacoes],
    "Notificação atualizada.",
  );
}

export function useNotificacoesDosCds() {
  return useQuery({ queryKey: CHAVES.notificacoesDosCds, queryFn: listarNotificacoesDosCds });
}

export function useSalvarNotificacaoDoCd() {
  return useMutacaoDeAdministracao(
    (notificacao: NotificacaoDoCd) => salvarNotificacaoDoCd(notificacao),
    [CHAVES.notificacoesDosCds],
    "E-mails do CD salvos.",
  );
}

// ------------------------------------------------------------------------ CDs

export function useCds() {
  return useQuery({ queryKey: CHAVES.cds, queryFn: listarCds });
}

export function useSalvarCd() {
  return useMutacaoDeAdministracao(
    ({ dados, eNovo }: { dados: DadosDoCd; eNovo: boolean }) => salvarCd(dados, eNovo),
    [CHAVES.cds],
    "CD salvo.",
  );
}

// -------------------------------------------------------------- configurações

export function useConfiguracaoDoAplicativo() {
  return useQuery({
    queryKey: CHAVES.configuracaoDoAplicativo,
    queryFn: obterConfiguracaoDoAplicativo,
  });
}

export function useSalvarConfiguracaoDoAplicativo() {
  return useMutacaoDeAdministracao(
    (configuracao: ConfiguracaoDoAplicativo) => salvarConfiguracaoDoAplicativo(configuracao),
    [CHAVES.configuracaoDoAplicativo, CHAVE_DOS_DOMINIOS_PERMITIDOS],
    "Configurações salvas.",
  );
}

// ----------------------------------------------------------- e-mails com erro

export function useEmailsComErro() {
  return useQuery({ queryKey: CHAVES.emailsComErro, queryFn: listarEmailsComErro });
}

/** Zera as tentativas e já pede o envio; a lista recarrega com o resultado. */
export function useReenviarEmail() {
  return useMutacaoDeAdministracao(
    async (id: string) => {
      await reenviarEmail(id);
      await pedirEnvioImediatoDosEmails([id]);
    },
    [CHAVES.emailsComErro],
    "E-mail reenviado para a fila.",
  );
}
