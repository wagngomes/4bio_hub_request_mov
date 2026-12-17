import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  useConfiguracaoDoAplicativo,
  useSalvarConfiguracaoDoAplicativo,
} from "@/aplicacao/hooks/use-administracao";
import {
  calcularDominioEValido,
  calcularEmailEValido,
  type ConfiguracaoDoAplicativo,
} from "@/dominio/administracao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { CampoDeLista } from "@/interface/comum/campo-de-lista";
import { EsqueletoDeCards } from "@/interface/comum/esqueletos";

export function AbaDeConfiguracoes() {
  const configuracao = useConfiguracaoDoAplicativo();

  if (configuracao.isPending) return <EsqueletoDeCards quantidade={2} />;
  if (configuracao.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(configuracao.error)} />;
  }
  const { dominiosPermitidos, emailsAdminIniciais } = configuracao.data;
  return (
    <FormularioDeConfiguracoes
      key={`${dominiosPermitidos.join()}|${emailsAdminIniciais.join()}`}
      configuracaoSalva={configuracao.data}
    />
  );
}

function FormularioDeConfiguracoes({
  configuracaoSalva,
}: {
  configuracaoSalva: ConfiguracaoDoAplicativo;
}) {
  const salvar = useSalvarConfiguracaoDoAplicativo();
  const [dominios, setDominios] = useState(configuracaoSalva.dominiosPermitidos);
  const [emailsAdmin, setEmailsAdmin] = useState(configuracaoSalva.emailsAdminIniciais);

  const possuiAlteracao =
    dominios.join() !== configuracaoSalva.dominiosPermitidos.join() ||
    emailsAdmin.join() !== configuracaoSalva.emailsAdminIniciais.join();

  return (
    <div className="max-w-3xl space-y-4">
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <h3 className="font-semibold">Domínios de e-mail aceitos no cadastro</h3>
          <p className="text-sm text-muted-foreground">
            Só e-mails destes domínios conseguem criar conta. Escreva sem "@" (ex.:
            profarma.com.br). Contas já existentes não são afetadas.
          </p>
        </div>
        <CampoDeLista
          valores={dominios}
          aoAlterar={setDominios}
          validarItem={calcularDominioEValido}
          mensagemDeItemInvalido="Domínio inválido"
          placeholder="4bio.com.br"
          rotuloAcessivel="Domínios aceitos"
        />
        {dominios.length === 0 && (
          <p className="text-xs text-destructive">Deixe pelo menos um domínio.</p>
        )}
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <h3 className="font-semibold">Admins iniciais</h3>
          <p className="text-sm text-muted-foreground">
            Quem se cadastrar com um destes e-mails já entra como administrador. Não muda o perfil
            de quem já tem conta: para isso, use a aba Usuários.
          </p>
        </div>
        <CampoDeLista
          valores={emailsAdmin}
          aoAlterar={setEmailsAdmin}
          validarItem={calcularEmailEValido}
          mensagemDeItemInvalido="E-mail inválido"
          placeholder="nome@4bio.com.br"
          rotuloAcessivel="E-mails dos admins iniciais"
        />
      </section>

      <div className="flex justify-end gap-2">
        {possuiAlteracao && (
          <Button
            variant="ghost"
            onClick={() => {
              setDominios(configuracaoSalva.dominiosPermitidos);
              setEmailsAdmin(configuracaoSalva.emailsAdminIniciais);
            }}
          >
            Descartar
          </Button>
        )}
        <Button
          disabled={!possuiAlteracao || dominios.length === 0 || salvar.isPending}
          onClick={() =>
            salvar.mutate({ dominiosPermitidos: dominios, emailsAdminIniciais: emailsAdmin })
          }
        >
          Salvar configurações
        </Button>
      </div>
    </div>
  );
}
