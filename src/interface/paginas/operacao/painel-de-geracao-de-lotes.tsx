import { AlertTriangle, Loader2, PackagePlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCriarLotes, useSimularLotes } from "@/aplicacao/hooks/use-operacao";
import {
  calcularPercentualFinalizado,
  converterValorDigitadoEmNumero,
  formatarMoeda,
  formatarNumero,
} from "@/dominio/formatos";
import {
  calcularOpcoesDosFiltros,
  CHAVES_DOS_FILTROS_DOS_LOTES,
  FILTROS_DOS_LOTES_VAZIOS,
  ROTULO_DO_FILTRO_DOS_LOTES,
  type ChaveDoFiltroDosLotes,
  type FiltrosDosLotes,
  type LinhaDisponivel,
  type LoteSimulado,
  type PedidoDeLotes,
} from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { SeletorMultiplo } from "@/interface/comum/seletor-multiplo";
import { cn } from "@/lib/utils";

interface PropriedadesDoPainelDeGeracaoDeLotes {
  origem: string;
  destino: string;
  /** Linhas da rota: dão as opções dos filtros. */
  linhas: readonly LinhaDisponivel[];
}

/** Teto + filtros → Simular (prévia do banco) → Confirmar (o banco recalcula e grava). */
export function PainelDeGeracaoDeLotes({
  origem,
  destino,
  linhas,
}: PropriedadesDoPainelDeGeracaoDeLotes) {
  const simular = useSimularLotes();
  const criar = useCriarLotes();
  const [tetoDigitado, setTetoDigitado] = useState("");
  const [filtros, setFiltros] = useState<FiltrosDosLotes>(FILTROS_DOS_LOTES_VAZIOS);
  const opcoes = calcularOpcoesDosFiltros(linhas);

  const teto = converterValorDigitadoEmNumero(tetoDigitado);
  const tetoEValido = typeof teto === "number" && teto > 0;
  const pedido: PedidoDeLotes | null = tetoEValido ? { origem, destino, filtros, teto } : null;
  const simulacao = simular.data;

  // Mudou o pedido: a prévia antiga deixa de valer.
  function trocarFiltro(chave: ChaveDoFiltroDosLotes, valores: string[]) {
    setFiltros((atuais) => ({ ...atuais, [chave]: valores }));
    simular.reset();
  }

  async function confirmar() {
    if (!pedido) return;
    const criados = await criar.mutateAsync(pedido);
    toast.success(
      criados.lotes.length === 1
        ? `Lote ${criados.lotes[0]?.numero ?? ""} criado.`
        : `${formatarNumero(criados.lotes.length)} lotes criados.`,
    );
    simular.reset();
  }

  return (
    <aside className="h-fit space-y-4 rounded-xl border bg-card p-4">
      <div>
        <h2 className="text-lg font-semibold">Gerar lotes</h2>
        <p className="text-sm text-muted-foreground">
          As linhas entram em ordem de envio até o teto de cada lote.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="teto-do-lote">Teto por lote (R$)</Label>
        <Input
          id="teto-do-lote"
          inputMode="decimal"
          placeholder="Ex.: 500.000,00"
          className="tabular-nums"
          value={tetoDigitado}
          aria-invalid={tetoDigitado !== "" && !tetoEValido}
          onChange={(evento) => {
            setTetoDigitado(evento.target.value);
            simular.reset();
          }}
        />
        {tetoDigitado !== "" && !tetoEValido && (
          <p className="text-xs text-destructive">Informe um valor maior que zero.</p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
        {CHAVES_DOS_FILTROS_DOS_LOTES.map((chave) => (
          <div key={chave} className="space-y-1.5">
            <Label htmlFor={`filtro-${chave}`}>{ROTULO_DO_FILTRO_DOS_LOTES[chave]}</Label>
            <SeletorMultiplo
              id={`filtro-${chave}`}
              opcoes={opcoes[chave]}
              valores={filtros[chave]}
              aoMudar={(valores) => trocarFiltro(chave, valores)}
            />
          </div>
        ))}
      </div>

      <Button
        variant="outline"
        className="w-full"
        disabled={!pedido || simular.isPending}
        onClick={() => pedido && simular.mutate(pedido)}
      >
        {simular.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
        Simular
      </Button>

      <AvisoDeErro mensagem={simular.isError ? obterMensagemDoErro(simular.error) : null} />

      {simulacao && (
        <div className="space-y-3">
          <p className="text-sm tabular-nums">
            <span className="font-semibold">{formatarNumero(simulacao.lotes.length)} lotes</span> ·{" "}
            {formatarNumero(simulacao.quantidadeDeLinhas)} linhas ·{" "}
            {formatarMoeda(simulacao.valorTotal)}
          </p>

          {simulacao.avisos.map((aviso) => (
            <p
              key={`${aviso.codigo}-${aviso.mensagem}`}
              className="flex gap-2 rounded-lg bg-status-pendencia/12 p-2 text-xs text-status-pendencia"
            >
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              {aviso.mensagem}
            </p>
          ))}

          <div className="max-h-96 space-y-2 overflow-y-auto">
            {simulacao.lotes.map((lote) => (
              <CardDoLoteSimulado key={lote.indice} lote={lote} teto={teto ?? 0} />
            ))}
          </div>

          <AvisoDeErro mensagem={criar.isError ? obterMensagemDoErro(criar.error) : null} />

          <Button
            className="w-full"
            disabled={simulacao.lotes.length === 0 || criar.isPending}
            onClick={() => void confirmar().catch(() => undefined)}
          >
            {criar.isPending ? (
              <Loader2 aria-hidden="true" className="animate-spin" />
            ) : (
              <PackagePlus aria-hidden="true" />
            )}
            Confirmar e criar {formatarNumero(simulacao.lotes.length)} lotes
          </Button>
        </div>
      )}
    </aside>
  );
}

function CardDoLoteSimulado({ lote, teto }: { lote: LoteSimulado; teto: number }) {
  const percentualDoTeto = calcularPercentualFinalizado(lote.valorTotal, teto);

  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border p-3",
        lote.estaAcimaDoTeto && "border-status-pendencia",
      )}
    >
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">Lote {lote.indice}</span>
        <span className="tabular-nums">{formatarMoeda(lote.valorTotal)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className={cn(
            "h-full rounded-full",
            lote.estaAcimaDoTeto ? "bg-status-pendencia" : "bg-primary",
          )}
          style={{ width: `${percentualDoTeto}%` }}
        />
      </div>
      <ul className="space-y-0.5 text-xs text-muted-foreground">
        {lote.linhas.map((linha) => (
          <li key={linha.itemId} className="flex justify-between gap-2">
            <span className="truncate">
              <span className="font-mono">{linha.solicitacaoNumero}</span> · L{linha.linha} ·{" "}
              {linha.produtoDescricao}
            </span>
            <span className="shrink-0 tabular-nums">{formatarMoeda(linha.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
