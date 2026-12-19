import { Switch } from "@/components/ui/switch";
import {
  useConfiguracoesDeNotificacao,
  useLigarNotificacao,
} from "@/aplicacao/hooks/use-administracao";
import { DESCRICAO_DO_EVENTO, type ConfiguracaoDeNotificacao } from "@/dominio/administracao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeCards } from "@/interface/comum/esqueletos";

/**
 * Liga ou desliga cada evento de e-mail. Quem recebe é configurado por CD, na
 * aba "E-mails por CD"; o solicitante recebe os avisos das próprias solicitações.
 */
export function AbaDeNotificacoes() {
  const configuracoes = useConfiguracoesDeNotificacao();

  if (configuracoes.isPending) return <EsqueletoDeCards quantidade={4} />;
  if (configuracoes.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(configuracoes.error)} />;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Quais avisos o sistema manda. Quem recebe vem dos CDs de origem e destino da solicitação
        (aba "E-mails por CD"), além do próprio solicitante.
      </p>
      <ul className="divide-y rounded-xl border bg-card">
        {configuracoes.data.map((configuracao) => (
          <ItemDaNotificacao key={configuracao.evento} configuracao={configuracao} />
        ))}
      </ul>
    </div>
  );
}

function ItemDaNotificacao({ configuracao }: { configuracao: ConfiguracaoDeNotificacao }) {
  const ligar = useLigarNotificacao();
  const { titulo, quando } = DESCRICAO_DO_EVENTO[configuracao.evento];
  const idDoInterruptor = `notificacao-${configuracao.evento}`;

  return (
    <li className="flex items-center justify-between gap-4 p-4">
      <div>
        <label htmlFor={idDoInterruptor} className="font-semibold">
          {titulo}
        </label>
        <p className="text-sm text-muted-foreground">{quando}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {configuracao.estaAtivo ? "Ligado" : "Desligado"}
        </span>
        <Switch
          id={idDoInterruptor}
          checked={configuracao.estaAtivo}
          disabled={ligar.isPending}
          onCheckedChange={(estaAtivo) => ligar.mutate({ evento: configuracao.evento, estaAtivo })}
        />
      </div>
    </li>
  );
}
