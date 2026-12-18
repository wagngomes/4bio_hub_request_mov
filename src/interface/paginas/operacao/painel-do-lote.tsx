import type { ReactNode } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useDetalheDoLote } from "@/aplicacao/hooks/use-operacao";
import { formatarDataHora, formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  APARENCIA_DO_STATUS_DA_EXECUCAO,
  APARENCIA_DO_STATUS_DO_LOTE,
  descreverFiltrosDoLote,
  type ResumoDaExecucao,
  type ResumoDoLote,
} from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { SeloDeStatus, SeloDoStatusDaLinha } from "@/interface/comum/selo-de-status";

interface PropriedadesDoPainelDoLote {
  /** null = painel fechado. */
  lote: ResumoDoLote | null;
  aoFechar: () => void;
}

/** Linhas e importações do lote (Sheet à direita). Excel e desfazer chegam na T12. */
export function PainelDoLote({ lote, aoFechar }: PropriedadesDoPainelDoLote) {
  return (
    <Sheet open={lote !== null} onOpenChange={(estaAberto) => !estaAberto && aoFechar()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        {lote && <ConteudoDoPainel lote={lote} />}
      </SheetContent>
    </Sheet>
  );
}

function ConteudoDoPainel({ lote }: { lote: ResumoDoLote }) {
  const { linhas, execucoes } = useDetalheDoLote(lote.id);
  const filtros = descreverFiltrosDoLote(lote.filtros);

  return (
    <>
      <SheetHeader className="border-b bg-muted/50 p-6 text-left">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">{lote.numero}</span>
          <SeloDeStatus {...APARENCIA_DO_STATUS_DO_LOTE[lote.status]} />
        </div>
        <SheetTitle className="text-xl">
          {lote.origemCd} · {lote.origemNome} → {lote.destinoCd} · {lote.destinoNome}
        </SheetTitle>
        <SheetDescription>
          {lote.criadoPorNome} · criado em {formatarDataHora(lote.criadoEm)}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <Informacao rotulo="Valor">
            <span className="tabular-nums">{formatarMoeda(lote.valorTotal)}</span>
          </Informacao>
          <Informacao rotulo="Teto">
            <span className="tabular-nums">{formatarMoeda(lote.tetoValor)}</span>
          </Informacao>
          <Informacao rotulo="Linhas com resultado">
            <span className="tabular-nums">
              {formatarNumero(lote.quantidadeDeLinhasComResultado)} de{" "}
              {formatarNumero(lote.quantidadeDeLinhas)}
            </span>
          </Informacao>
          {lote.fechadoEm && (
            <Informacao rotulo="Fechado em">{formatarDataHora(lote.fechadoEm)}</Informacao>
          )}
          {lote.canceladoEm && (
            <Informacao rotulo="Cancelado em">{formatarDataHora(lote.canceladoEm)}</Informacao>
          )}
          {filtros && (
            <Informacao rotulo="Filtros" ocupaTodaALargura>
              {filtros}
            </Informacao>
          )}
        </dl>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Linhas</h3>
          {linhas.isPending ? (
            <EsqueletoDeTabela linhas={3} colunas={3} />
          ) : linhas.isError ? (
            <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />
          ) : linhas.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma linha (as de um lote cancelado voltam a ficar pendentes).
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {linhas.data.map((linha) => (
                <li key={linha.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">
                      <span className="font-mono text-muted-foreground">{linha.produtoCodigo}</span>{" "}
                      {linha.produtoDescricao}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Linha {linha.linha} · Qtd. {formatarNumero(linha.quantidadeSolicitada)}
                      {linha.quantidadeExecutada !== null &&
                        ` · executada ${formatarNumero(linha.quantidadeExecutada)}`}{" "}
                      · {formatarMoeda(linha.valor)}
                    </p>
                    {linha.motivo && (
                      <p className="text-xs text-status-falha">Motivo: {linha.motivo}</p>
                    )}
                  </div>
                  <SeloDoStatusDaLinha
                    status={linha.status}
                    estaEmConferencia={linha.estaEmConferencia}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Importações</h3>
          {execucoes.isPending ? (
            <EsqueletoDeTabela linhas={2} colunas={3} />
          ) : execucoes.isError ? (
            <AvisoDeErro mensagem={obterMensagemDoErro(execucoes.error)} />
          ) : execucoes.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma importação ainda.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {execucoes.data.map((execucao) => (
                <ItemDaExecucao key={execucao.id} execucao={execucao} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function ItemDaExecucao({ execucao }: { execucao: ResumoDaExecucao }) {
  const { transferidas, parciais, naoRealizadas } = execucao.resumo;
  return (
    <li className="space-y-1 p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono">{execucao.numero}</span>
        <SeloDeStatus {...APARENCIA_DO_STATUS_DA_EXECUCAO[execucao.status]} />
      </div>
      <p className="text-xs text-muted-foreground">
        {execucao.criadoPorNome} · {formatarDataHora(execucao.criadoEm)}
        {execucao.arquivoNome && ` · ${execucao.arquivoNome}`}
      </p>
      <p className="text-xs tabular-nums">
        {formatarNumero(transferidas)} transferidas · {formatarNumero(parciais)} parciais ·{" "}
        {formatarNumero(naoRealizadas)} não realizadas
      </p>
      {execucao.motivoDoEstorno && (
        <p className="text-xs text-muted-foreground">Desfeita: {execucao.motivoDoEstorno}</p>
      )}
    </li>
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
