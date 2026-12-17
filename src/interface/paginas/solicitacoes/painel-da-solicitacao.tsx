import { Link } from "@tanstack/react-router";
import { ArrowRight, Snowflake } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCds } from "@/aplicacao/hooks/use-administracao";
import { useLinhasDaSolicitacao } from "@/aplicacao/hooks/use-solicitacoes";
import { formatarNomeDoCd, type CentroDeDistribuicao } from "@/dominio/administracao";
import { formatarDataHora, formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  formatarNumeroDaSolicitacao,
  type LinhaDaSolicitacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BarraDeProgresso } from "@/interface/comum/barra-de-progresso";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { SeloDoStatusDaLinha, SeloDoStatusDaSolicitacao } from "@/interface/comum/selo-de-status";

interface PropriedadesDoPainelDaSolicitacao {
  /** null = painel fechado. */
  solicitacao: ResumoDaSolicitacao | null;
  aoFechar: () => void;
}

/** Detalhe rápido ao clicar numa solicitação do Início (Sheet à direita). */
export function PainelDaSolicitacao({ solicitacao, aoFechar }: PropriedadesDoPainelDaSolicitacao) {
  return (
    <Sheet open={solicitacao !== null} onOpenChange={(estaAberto) => !estaAberto && aoFechar()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        {solicitacao && <ConteudoDoPainel solicitacao={solicitacao} />}
      </SheetContent>
    </Sheet>
  );
}

function ConteudoDoPainel({ solicitacao }: { solicitacao: ResumoDaSolicitacao }) {
  const linhas = useLinhasDaSolicitacao(solicitacao.id);
  const cds = useCds();
  const cdPorCodigo = new Map((cds.data ?? []).map((cd) => [cd.codigo, cd]));

  return (
    <>
      <SheetHeader className="border-b bg-muted/50 p-6 text-left">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">
            {formatarNumeroDaSolicitacao(solicitacao.numero)}
          </span>
          <SeloDoStatusDaSolicitacao status={solicitacao.status} />
        </div>
        <SheetTitle className="text-xl">{solicitacao.titulo}</SheetTitle>
        <SheetDescription>
          {solicitacao.criadoPorNome} · criada em {formatarDataHora(solicitacao.criadaEm)}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <Informacao rotulo="Enviada em">{formatarDataHora(solicitacao.enviadaEm)}</Informacao>
          <Informacao rotulo="Valor total">
            <span className="tabular-nums">{formatarMoeda(solicitacao.valorTotal)}</span>
          </Informacao>
          <Informacao rotulo="Progresso">
            <BarraDeProgresso
              finalizadas={solicitacao.quantidadeDeLinhasFinalizadas}
              total={solicitacao.quantidadeDeLinhas}
            />
          </Informacao>
          {solicitacao.concluidaEm && (
            <Informacao rotulo="Concluída em">
              {formatarDataHora(solicitacao.concluidaEm)}
            </Informacao>
          )}
          {solicitacao.observacao && (
            <Informacao rotulo="Observação" ocupaTodaALargura>
              {solicitacao.observacao}
            </Informacao>
          )}
          {solicitacao.motivoDaInativacao && (
            <Informacao rotulo="Motivo da inativação" ocupaTodaALargura>
              {solicitacao.motivoDaInativacao}
            </Informacao>
          )}
        </dl>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">
            Linhas{" "}
            <span className="text-muted-foreground tabular-nums">
              ({formatarNumero(solicitacao.quantidadeDeLinhas)})
            </span>
          </h3>
          {linhas.isPending ? (
            <EsqueletoDeTabela linhas={3} colunas={3} />
          ) : linhas.isError ? (
            <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />
          ) : linhas.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma linha ainda.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {linhas.data.map((linha) => (
                <ItemDaLinha key={linha.id} linha={linha} cdPorCodigo={cdPorCodigo} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="border-t p-4">
        <Link
          to="/solicitacoes/$id"
          params={{ id: solicitacao.id }}
          className={buttonVariants({ className: "w-full" })}
        >
          Abrir solicitação
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}

function Informacao({
  rotulo,
  ocupaTodaALargura,
  children,
}: {
  rotulo: string;
  ocupaTodaALargura?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={ocupaTodaALargura ? "col-span-full" : undefined}>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function ItemDaLinha({
  linha,
  cdPorCodigo,
}: {
  linha: LinhaDaSolicitacao;
  cdPorCodigo: Map<string, CentroDeDistribuicao>;
}) {
  const nomeDoCd = (codigo: string) => {
    const cd = cdPorCodigo.get(codigo);
    return cd ? formatarNomeDoCd(cd) : codigo;
  };

  return (
    <li className="space-y-1 p-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 font-medium">
          <span className="font-mono text-muted-foreground">{linha.produtoCodigo}</span>
          {linha.produtoDescricao}
          {linha.produtoEstaRefrigerado && (
            <Snowflake aria-label="Refrigerado" className="size-3.5 shrink-0 text-status-enviado" />
          )}
        </p>
        <SeloDoStatusDaLinha status={linha.status} estaEmConferencia={linha.estaEmConferencia} />
      </div>
      <p className="text-xs text-muted-foreground">
        {nomeDoCd(linha.origemCd)} → {nomeDoCd(linha.destinoCd)}
      </p>
      <p className="text-xs tabular-nums">
        Qtd. {formatarNumero(linha.quantidadeSolicitada)}
        {linha.quantidadeExecutada !== null &&
          ` · executada ${formatarNumero(linha.quantidadeExecutada)}`}{" "}
        · {formatarMoeda(linha.valor)}
        {linha.loteNumero && <span className="font-mono"> · {linha.loteNumero}</span>}
      </p>
      {linha.motivo && <p className="text-xs text-status-falha">Motivo: {linha.motivo}</p>}
    </li>
  );
}
