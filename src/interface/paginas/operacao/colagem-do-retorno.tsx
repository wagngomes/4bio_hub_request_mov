import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  ClipboardPaste,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { ClipboardEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useColagemDoRetorno,
  type CampoDoRetorno,
  type LinhaDoRetornoColado,
} from "@/aplicacao/hooks/use-colagem-do-retorno";
import {
  useConfirmarRetornoColado,
  useLinhasPendentesDoDestino,
} from "@/aplicacao/hooks/use-operacao";
import { formatarNumero } from "@/dominio/formatos";
import { descreverRetornoGravado, type DestinoDoRetorno } from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { cn } from "@/lib/utils";

interface PropriedadesDaColagemDoRetorno {
  destino: DestinoDoRetorno;
  aoConcluir: () => void;
}

/**
 * Retorno colado da planilha exportada (do lote ou da fila): as mesmas colunas
 * e a mesma validação do upload. Confirma só quando todas as linhas estão ok.
 */
export function ColagemDoRetorno({ destino, aoConcluir }: PropriedadesDaColagemDoRetorno) {
  const linhasPendentes = useLinhasPendentesDoDestino(destino);
  const colagem = useColagemDoRetorno(destino);
  const confirmar = useConfirmarRetornoColado(destino);
  const { linhas } = colagem;
  const estaOcupado = colagem.estaCarregando || confirmar.isPending;
  const estaVazia = linhas.length === 0;

  function aoColar(evento: ClipboardEvent<HTMLTextAreaElement>) {
    evento.preventDefault();
    const { quantidade, erro } = colagem.colar(evento.clipboardData.getData("text/plain"));
    if (erro) toast.error(erro);
    else if (quantidade === 0)
      toast.info("Nada para colar: copie as linhas da planilha exportada.");
    else toast.success(`${formatarNumero(quantidade)} linhas coladas. Clique em Carregar.`);
  }

  async function carregar() {
    if (!linhasPendentes.data) return;
    const erro = await colagem.carregar(linhasPendentes.data);
    if (erro) toast.error(erro);
  }

  async function gravar() {
    try {
      const numero = await confirmar.mutateAsync(colagem.montarRetorno());
      toast.success(descreverRetornoGravado(destino, numero));
      aoConcluir();
    } catch {
      // A mensagem aparece no aviso abaixo da grade.
    }
  }

  function ajustar(linha: LinhaDoRetornoColado) {
    const campo = document.getElementById(idDoCampo(linha.chave, "quantidadeExecutada"));
    if (campo instanceof HTMLInputElement) {
      campo.focus();
      campo.select();
    }
  }

  if (linhasPendentes.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(linhasPendentes.error)} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="area-de-colagem-do-retorno" className={cn(estaVazia && "sr-only")}>
          Colar mais linhas
        </Label>
        <div className="relative">
          <ClipboardPaste
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-1/2 -translate-x-1/2 text-primary",
              estaVazia ? "top-6 size-8" : "hidden",
            )}
          />
          <textarea
            id="area-de-colagem-do-retorno"
            value=""
            onChange={() => undefined}
            onPaste={aoColar}
            disabled={estaOcupado}
            spellCheck={false}
            placeholder={
              estaVazia
                ? "Na planilha exportada, selecione as linhas (da coluna lote até executado_em), copie, clique aqui e tecle Ctrl+V."
                : "Clique aqui e tecle Ctrl+V para colar mais linhas."
            }
            className={cn(
              "w-full resize-none rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 text-center text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
              estaVazia ? "h-36 pt-16" : "h-12 pt-3",
            )}
          />
        </div>
        {estaVazia && (
          <p className="text-xs text-muted-foreground">
            Pode vir com ou sem o cabeçalho. Cada linha é reconhecida pela solicitação e pelo número
            da linha. A validação é a mesma do envio do arquivo.
          </p>
        )}
      </div>

      {!estaVazia && (
        <>
          {colagem.errosGerais.map((mensagem) => (
            <AvisoDeErro key={mensagem} mensagem={mensagem} />
          ))}

          <div className="max-h-[24rem] overflow-auto rounded-lg border [&>div]:overflow-visible">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow>
                  <TableHead className="w-8 text-right">#</TableHead>
                  <TableHead>Linha</TableHead>
                  <TableHead className="w-24 text-right">Executada</TableHead>
                  <TableHead className="w-48">Motivo</TableHead>
                  <TableHead className="w-32">Executado em</TableHead>
                  <TableHead className="w-10 text-center">
                    <span className="sr-only">Situação</span>
                  </TableHead>
                  <TableHead className="w-20">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((linha, indice) => (
                  <LinhaDaGradeDoRetorno
                    key={linha.chave}
                    linha={linha}
                    numero={indice + 1}
                    estaDesabilitada={estaOcupado}
                    aoMudar={(campo, valor) => colagem.mudarValor(linha.chave, campo, valor)}
                    aoAjustar={() => ajustar(linha)}
                    aoExcluir={() => colagem.excluir(linha.chave)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          {!colagem.temLinhaParaCarregar && colagem.quantidadeOk > 0 && (
            <p className="text-sm text-muted-foreground tabular-nums">
              Prévia: {formatarNumero(colagem.resumo.transferidas)} transferidas ·{" "}
              {formatarNumero(colagem.resumo.parciais)} parciais ·{" "}
              {formatarNumero(colagem.resumo.naoRealizadas)} não realizadas
            </p>
          )}
          <AvisoDeErro mensagem={confirmar.isError ? obterMensagemDoErro(confirmar.error) : null} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap gap-x-3 text-sm tabular-nums" aria-live="polite">
              <span className="text-status-sucesso">{formatarNumero(colagem.quantidadeOk)} ok</span>
              <span className="text-status-andamento">
                {formatarNumero(colagem.quantidadeComErro)} para ajustar
              </span>
              {colagem.temLinhaParaCarregar && (
                <span className="text-muted-foreground">
                  {formatarNumero(linhas.filter((linha) => linha.resultado === null).length)} a
                  carregar
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={colagem.limpar} disabled={estaOcupado}>
                Limpar grade
              </Button>
              <Button
                variant={colagem.temLinhaParaCarregar ? "default" : "outline"}
                onClick={() => void carregar()}
                disabled={estaOcupado || linhasPendentes.isPending}
              >
                {colagem.estaCarregando || linhasPendentes.isPending ? (
                  <Loader2 aria-hidden="true" className="animate-spin" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                Carregar
              </Button>
              <Button
                onClick={() => void gravar()}
                disabled={estaOcupado || !colagem.podeConfirmar}
              >
                {confirmar.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
                Confirmar {formatarNumero(colagem.quantidadeOk)} linhas
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function idDoCampo(chave: number, campo: CampoDoRetorno): string {
  return `retorno-${chave}-${campo}`;
}

interface PropriedadesDaLinhaDaGradeDoRetorno {
  linha: LinhaDoRetornoColado;
  numero: number;
  estaDesabilitada: boolean;
  aoMudar: (campo: CampoDoRetorno, valor: string) => void;
  aoAjustar: () => void;
  aoExcluir: () => void;
}

function LinhaDaGradeDoRetorno({
  linha,
  numero,
  estaDesabilitada,
  aoMudar,
  aoAjustar,
  aoExcluir,
}: PropriedadesDaLinhaDaGradeDoRetorno) {
  const { resultado, valores } = linha;
  const linhaDoLote = resultado?.linhaDoLote;
  const estaOk = resultado !== null && resultado.erros.length === 0;
  const precisaDeAjuste = resultado !== null && !estaOk;

  function campo(nome: CampoDoRetorno, rotulo: string, classe?: string, dica?: string) {
    return (
      <Input
        id={idDoCampo(linha.chave, nome)}
        aria-label={`${rotulo} da linha ${numero}`}
        value={valores[nome]}
        placeholder={dica}
        disabled={estaDesabilitada}
        autoComplete="off"
        onChange={(evento) => aoMudar(nome, evento.target.value)}
        className={cn("h-8 px-2 text-sm", classe)}
      />
    );
  }

  return (
    <>
      <TableRow className={cn(precisaDeAjuste && "border-b-0 bg-status-andamento/5")}>
        <TableCell className="text-right align-top tabular-nums text-muted-foreground">
          <span className="inline-block pt-1.5">{numero}</span>
        </TableCell>
        <TableCell className="align-top">
          <p className="pt-1 font-mono text-sm">
            {valores.solicitacao || "—"} · linha {valores.linha || "—"}
          </p>
          {linhaDoLote && (
            <p className="max-w-[20rem] truncate text-xs text-muted-foreground tabular-nums">
              {linhaDoLote.produtoCodigo} · {linhaDoLote.produtoDescricao} · solicitou{" "}
              {formatarNumero(linhaDoLote.quantidadeSolicitada)}
            </p>
          )}
        </TableCell>
        <TableCell className="align-top">
          {campo("quantidadeExecutada", "Quantidade executada", "text-right tabular-nums")}
        </TableCell>
        <TableCell className="align-top">{campo("motivo", "Motivo")}</TableCell>
        <TableCell className="align-top">
          {campo("executadoEm", "Data da execução", "tabular-nums", "dd/mm/aaaa")}
        </TableCell>
        <TableCell className="text-center align-top">
          <span className="inline-block pt-1.5">
            {resultado === null ? (
              <CircleDashed aria-label="A carregar" className="size-4 text-muted-foreground" />
            ) : estaOk ? (
              <CheckCircle2 aria-label="Ok" className="size-4 text-status-sucesso" />
            ) : (
              <AlertTriangle
                aria-label="Precisa de ajuste"
                className="size-4 text-status-andamento"
              />
            )}
          </span>
        </TableCell>
        <TableCell className="align-top">
          <div className="flex justify-end">
            {precisaDeAjuste && linhaDoLote && (
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label={`Ajustar a linha ${numero}`}
                title="Ajustar"
                disabled={estaDesabilitada}
                onClick={aoAjustar}
              >
                <Pencil aria-hidden="true" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={`Excluir a linha ${numero}`}
              title="Excluir"
              disabled={estaDesabilitada}
              onClick={aoExcluir}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </TableCell>
      </TableRow>
      {precisaDeAjuste && (
        <TableRow className="bg-status-andamento/5 hover:bg-status-andamento/5">
          <TableCell />
          <TableCell colSpan={6} className="pt-0 text-xs text-status-andamento">
            {resultado.erros.join(" ")}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
