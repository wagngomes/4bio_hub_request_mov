import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  useConfiguracoesDeNotificacao,
  useSalvarConfiguracaoDeNotificacao,
} from "@/aplicacao/hooks/use-administracao";
import {
  calcularEmailEValido,
  DESCRICAO_DO_EVENTO,
  type ConfiguracaoDeNotificacao,
} from "@/dominio/administracao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { CampoDeLista } from "@/interface/comum/campo-de-lista";
import { EsqueletoDeCards } from "@/interface/comum/esqueletos";

export function AbaDeNotificacoes() {
  const configuracoes = useConfiguracoesDeNotificacao();

  if (configuracoes.isPending) return <EsqueletoDeCards quantidade={4} />;
  if (configuracoes.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(configuracoes.error)} />;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Quem recebe e-mail em cada evento. Os solicitantes já recebem os avisos das próprias
        solicitações; aqui entram as cópias (operação, gestores...).
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {configuracoes.data.map((configuracao) => (
          // key com os dados salvos: depois de salvar, o card recomeça do valor do banco.
          <CardDaNotificacao
            key={`${configuracao.evento}:${configuracao.emails.join()}:${configuracao.estaAtivo}`}
            configuracaoSalva={configuracao}
          />
        ))}
      </div>
    </div>
  );
}

function CardDaNotificacao({
  configuracaoSalva,
}: {
  configuracaoSalva: ConfiguracaoDeNotificacao;
}) {
  const salvar = useSalvarConfiguracaoDeNotificacao();
  const [emails, setEmails] = useState(configuracaoSalva.emails);
  const [estaAtivo, setEstaAtivo] = useState(configuracaoSalva.estaAtivo);
  const { titulo, quando } = DESCRICAO_DO_EVENTO[configuracaoSalva.evento];
  const idDoInterruptor = `notificacao-${configuracaoSalva.evento}`;

  const possuiAlteracao =
    estaAtivo !== configuracaoSalva.estaAtivo || emails.join() !== configuracaoSalva.emails.join();

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{titulo}</h3>
          <p className="text-sm text-muted-foreground">{quando}</p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor={idDoInterruptor} className="text-xs text-muted-foreground">
            {estaAtivo ? "Ligado" : "Desligado"}
          </Label>
          <Switch id={idDoInterruptor} checked={estaAtivo} onCheckedChange={setEstaAtivo} />
        </div>
      </div>
      <CampoDeLista
        valores={emails}
        aoAlterar={setEmails}
        validarItem={calcularEmailEValido}
        mensagemDeItemInvalido="E-mail inválido"
        placeholder="nome@4bio.com.br, outro@profarma.com.br"
        rotuloAcessivel={`E-mails do evento ${titulo}`}
        desabilitado={!estaAtivo}
      />
      <div className="flex justify-end gap-2">
        {possuiAlteracao && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEmails(configuracaoSalva.emails);
              setEstaAtivo(configuracaoSalva.estaAtivo);
            }}
          >
            Descartar
          </Button>
        )}
        <Button
          size="sm"
          disabled={!possuiAlteracao || salvar.isPending}
          onClick={() => salvar.mutate({ evento: configuracaoSalva.evento, emails, estaAtivo })}
        >
          Salvar
        </Button>
      </div>
    </section>
  );
}
