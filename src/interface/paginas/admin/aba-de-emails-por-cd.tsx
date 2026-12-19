import { ArrowDownToLine, ArrowUpFromLine, ChevronDown, Warehouse } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  useCds,
  useNotificacoesDosCds,
  useSalvarNotificacaoDoCd,
} from "@/aplicacao/hooks/use-administracao";
import {
  calcularEmailEValido,
  calcularNotificacaoDoCdFoiAlterada,
  criarNotificacaoVaziaDoCd,
  formatarNomeDoCd,
  type CentroDeDistribuicao,
  type NotificacaoDoCd,
} from "@/dominio/administracao";
import { formatarNumero } from "@/dominio/formatos";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { CampoDeLista } from "@/interface/comum/campo-de-lista";
import { EsqueletoDeCards } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { cn } from "@/lib/utils";

/**
 * Um card por CD (aba CDs). Cada CD tem duas listas: quem recebe quando ele é
 * origem e quem recebe quando ele é destino de alguma linha da solicitação.
 */
export function AbaDeEmailsPorCd() {
  const cds = useCds();
  const notificacoes = useNotificacoesDosCds();

  if (cds.isPending || notificacoes.isPending) return <EsqueletoDeCards quantidade={4} />;
  if (cds.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(cds.error)} />;
  if (notificacoes.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(notificacoes.error)} />;
  }
  if (cds.data.length === 0) {
    return (
      <EstadoVazio
        icone={Warehouse}
        titulo="Nenhum CD cadastrado"
        descricao="Cadastre os CDs na aba CDs para definir quem recebe os e-mails de cada um."
      />
    );
  }

  const notificacaoPorCd = new Map(
    notificacoes.data.map((notificacao) => [notificacao.cdCodigo, notificacao]),
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Cada aviso vai para o solicitante e para as listas dos CDs das linhas da solicitação: a de
        origem dos CDs de origem e a de destino dos CDs de destino. Uma solicitação com vários CDs
        gera um e-mail só, para todos.
      </p>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {cds.data.map((cd) => {
          const salva = notificacaoPorCd.get(cd.codigo) ?? criarNotificacaoVaziaDoCd(cd.codigo);
          return (
            // key com os dados salvos: depois de salvar, o card recomeça do valor do banco.
            <CardDoCd
              key={`${cd.codigo}:${salva.emailsComoOrigem.join()}:${salva.emailsComoDestino.join()}`}
              cd={cd}
              notificacaoSalva={salva}
            />
          );
        })}
      </div>
    </div>
  );
}

function CardDoCd({
  cd,
  notificacaoSalva,
}: {
  cd: CentroDeDistribuicao;
  notificacaoSalva: NotificacaoDoCd;
}) {
  const salvar = useSalvarNotificacaoDoCd();
  const [estaAberto, setEstaAberto] = useState(false);
  const [notificacao, setNotificacao] = useState(notificacaoSalva);
  const possuiAlteracao = calcularNotificacaoDoCdFoiAlterada(notificacaoSalva, notificacao);
  const nome = formatarNomeDoCd(cd);

  return (
    <Collapsible
      open={estaAberto}
      onOpenChange={setEstaAberto}
      className={cn("rounded-xl border bg-card", possuiAlteracao && "border-primary/60")}
    >
      <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-xl p-4 text-left hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 shrink-0 transition-transform", estaAberto && "rotate-180")}
        />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="truncate">{nome}</span>
            {cd.sigla && (
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {cd.sigla}
              </span>
            )}
            {!cd.estaAtivo && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-status-inativo">
                Inativo
              </span>
            )}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {formatarNumero(notificacaoSalva.emailsComoOrigem.length)} como origem ·{" "}
            {formatarNumero(notificacaoSalva.emailsComoDestino.length)} como destino
            {possuiAlteracao && <span className="text-primary"> · alterações não salvas</span>}
          </p>
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent className="space-y-4 border-t p-4">
        <ListaDoCd
          icone={<ArrowUpFromLine aria-hidden="true" className="size-4 text-primary" />}
          titulo="Quando for origem"
          explicacao="Recebem quando alguma linha sai deste CD."
          valores={notificacao.emailsComoOrigem}
          rotuloAcessivel={`E-mails do CD ${nome} quando for origem`}
          aoAlterar={(emailsComoOrigem) => setNotificacao({ ...notificacao, emailsComoOrigem })}
        />
        <ListaDoCd
          icone={<ArrowDownToLine aria-hidden="true" className="size-4 text-primary" />}
          titulo="Quando for destino"
          explicacao="Recebem quando alguma linha chega a este CD."
          valores={notificacao.emailsComoDestino}
          rotuloAcessivel={`E-mails do CD ${nome} quando for destino`}
          aoAlterar={(emailsComoDestino) => setNotificacao({ ...notificacao, emailsComoDestino })}
        />
        <div className="flex justify-end gap-2">
          {possuiAlteracao && (
            <Button variant="ghost" size="sm" onClick={() => setNotificacao(notificacaoSalva)}>
              Descartar
            </Button>
          )}
          <Button
            size="sm"
            disabled={!possuiAlteracao || salvar.isPending}
            onClick={() => salvar.mutate(notificacao)}
          >
            Salvar
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ListaDoCd({
  icone,
  titulo,
  explicacao,
  valores,
  rotuloAcessivel,
  aoAlterar,
}: {
  icone: ReactNode;
  titulo: string;
  explicacao: string;
  valores: readonly string[];
  rotuloAcessivel: string;
  aoAlterar: (valores: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-medium">
          {icone}
          {titulo}
        </p>
        <p className="text-xs text-muted-foreground">{explicacao}</p>
      </div>
      <CampoDeLista
        valores={valores}
        aoAlterar={aoAlterar}
        validarItem={calcularEmailEValido}
        mensagemDeItemInvalido="E-mail inválido"
        placeholder="nome@4bio.com.br, outro@profarma.com.br"
        rotuloAcessivel={rotuloAcessivel}
      />
    </div>
  );
}
