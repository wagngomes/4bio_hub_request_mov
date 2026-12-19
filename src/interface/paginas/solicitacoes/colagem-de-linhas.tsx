import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  ClipboardPaste,
  Loader2,
  Pencil,
  RefreshCw,
  Snowflake,
  Trash2,
} from "lucide-react";
import type { ClipboardEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  useColagemDeLinhas,
  type ColunaDaGrade,
  type LinhaDaGrade,
} from "@/aplicacao/hooks/use-colagem-de-linhas";
import { useProdutosPorCodigos } from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { calcularLinhaDaPreviaEstaValida } from "@/dominio/importacao-de-linhas";
import { formatarMoeda, formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { estaRefrigerado, type Produto } from "@/dominio/produto";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { cn } from "@/lib/utils";

interface PropriedadesDaColagemDeLinhas {
  idDaSolicitacao: string;
  quantidadeDeLinhas: number;
  estaBloqueado?: boolean;
}

/**
 * Terceira forma de incluir linhas: copiar as células no Excel, colar na grade,
 * carregar (o banco valida sem gravar) e incluir as que ficaram ok. As linhas
 * com aviso podem ser ajustadas na própria grade ou excluídas.
 */
export function ColagemDeLinhas({
  idDaSolicitacao,
  quantidadeDeLinhas,
  estaBloqueado = false,
}: PropriedadesDaColagemDeLinhas) {
  const colagem = useColagemDeLinhas(idDaSolicitacao, quantidadeDeLinhas);
  const { linhas, resumo } = colagem;
  const estaOcupado = colagem.estaCarregando || colagem.estaGravando;
  const estouraOLimite = resumo.validas > resumo.cabem;

  const codigosCarregados = linhas.flatMap((linha) =>
    linha.resultado?.item ? [linha.resultado.item.produtoCodigo] : [],
  );
  const produtos = useProdutosPorCodigos(codigosCarregados);
  const produtoPorCodigo = new Map(
    (produtos.data ?? []).map((produto) => [produto.codigo, produto]),
  );

  function aoColar(evento: ClipboardEvent<HTMLTextAreaElement>) {
    evento.preventDefault();
    const quantidade = colagem.colar(evento.clipboardData.getData("text/plain"));
    if (quantidade === 0) toast.info("Nada para colar: copie as células no Excel.");
    else toast.success(`${formatarNumero(quantidade)} linhas coladas. Clique em Carregar.`);
  }

  async function carregar() {
    const erro = await colagem.carregar();
    if (erro) toast.error(erro);
  }

  async function mudarConfirmacao(confirma: boolean) {
    const erro = await colagem.mudarConfirmacaoDeInativos(confirma);
    if (erro) toast.error(erro);
  }

  async function incluir() {
    const { quantidadeIncluida, erro } = await colagem.incluir();
    if (erro) toast.error(erro);
    else if (quantidadeIncluida > 0) {
      toast.success(`${formatarNumero(quantidadeIncluida)} linhas incluídas na solicitação.`);
    }
  }

  function ajustar(linha: LinhaDaGrade) {
    const campo = document.getElementById(idDoCampo(linha.chave, "produto"));
    if (campo instanceof HTMLInputElement) {
      campo.focus();
      campo.select();
    }
  }

  const estaVazia = linhas.length === 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="area-de-colagem" className={cn(estaVazia && "sr-only")}>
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
            id="area-de-colagem"
            value=""
            onChange={() => undefined}
            onPaste={aoColar}
            disabled={estaBloqueado || estaOcupado}
            spellCheck={false}
            placeholder={
              estaVazia
                ? "Copie as células no Excel (produto, origem, destino, quantidade), clique aqui e tecle Ctrl+V."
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
            Pode vir com ou sem a linha de cabeçalho. Origem e destino aceitam o código ou a sigla
            do CD. CMV, tributação e valor aparecem ao carregar.
          </p>
        )}
      </div>

      {!estaVazia && (
        <>
          {colagem.errosGerais.map((mensagem) => (
            <AvisoDeErro key={mensagem} mensagem={mensagem} />
          ))}
          {estouraOLimite && (
            <AvisoDeErro
              mensagem={`Cabem só mais ${formatarNumero(resumo.cabem)} linhas nesta solicitação. Exclua linhas da grade.`}
            />
          )}
          {colagem.temProdutoInativo && (
            <div className="flex items-center gap-2 rounded-lg border border-status-andamento/50 bg-status-andamento/5 p-3 text-sm">
              <Checkbox
                id="colagem-confirma-inativos"
                checked={colagem.confirmaProdutosInativos}
                disabled={estaOcupado}
                onCheckedChange={(marcado) => void mudarConfirmacao(marcado === true)}
              />
              <Label htmlFor="colagem-confirma-inativos" className="font-normal">
                Há produtos INATIVOS na grade. Quero incluí-los mesmo assim.
              </Label>
            </div>
          )}

          <div className="max-h-[26rem] overflow-auto rounded-lg border [&>div]:overflow-visible">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow>
                  <TableHead className="w-8 text-right">#</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="w-24">Origem</TableHead>
                  <TableHead className="w-24">Destino</TableHead>
                  <TableHead className="w-24 text-right">Qtd.</TableHead>
                  <TableHead className="w-28 text-right">Valor</TableHead>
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
                  <LinhaDaColagem
                    key={linha.chave}
                    linha={linha}
                    numero={indice + 1}
                    produto={
                      linha.resultado?.item
                        ? produtoPorCodigo.get(linha.resultado.item.produtoCodigo)
                        : undefined
                    }
                    estaDesabilitada={estaOcupado}
                    aoMudar={(coluna, valor) => colagem.mudarValor(linha.chave, coluna, valor)}
                    aoAjustar={() => ajustar(linha)}
                    aoExcluir={() => colagem.excluir(linha.chave)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap gap-x-3 text-sm tabular-nums" aria-live="polite">
              <span className="text-status-sucesso">{formatarNumero(resumo.validas)} ok</span>
              <span className="text-status-andamento">
                {formatarNumero(resumo.comErro)} para ajustar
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
                disabled={estaOcupado || estaBloqueado}
              >
                {colagem.estaCarregando ? (
                  <Loader2 aria-hidden="true" className="animate-spin" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                Carregar
              </Button>
              <Button
                onClick={() => void incluir()}
                disabled={
                  estaOcupado ||
                  estaBloqueado ||
                  colagem.temLinhaParaCarregar ||
                  resumo.validas === 0 ||
                  estouraOLimite
                }
              >
                {colagem.estaGravando && <Loader2 aria-hidden="true" className="animate-spin" />}
                Incluir {formatarNumero(resumo.validas)} linhas
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function idDoCampo(chave: number, coluna: ColunaDaGrade): string {
  return `colagem-${chave}-${coluna}`;
}

interface PropriedadesDaLinhaDaColagem {
  linha: LinhaDaGrade;
  numero: number;
  produto: Produto | undefined;
  estaDesabilitada: boolean;
  aoMudar: (coluna: ColunaDaGrade, valor: string) => void;
  aoAjustar: () => void;
  aoExcluir: () => void;
}

function LinhaDaColagem({
  linha,
  numero,
  produto,
  estaDesabilitada,
  aoMudar,
  aoAjustar,
  aoExcluir,
}: PropriedadesDaLinhaDaColagem) {
  const { resultado } = linha;
  const estaValida = resultado !== null && calcularLinhaDaPreviaEstaValida(resultado);
  const precisaDeAjuste = resultado !== null && !estaValida;
  const quantidade = resultado?.item?.quantidadeSolicitada;
  const valor =
    estaValida && produto?.cmv != null && quantidade !== undefined
      ? produto.cmv * quantidade
      : null;

  function campo(coluna: ColunaDaGrade, rotulo: string, classe?: string) {
    return (
      <Input
        id={idDoCampo(linha.chave, coluna)}
        aria-label={`${rotulo} da linha ${numero}`}
        value={linha.valores[coluna]}
        disabled={estaDesabilitada}
        autoComplete="off"
        onChange={(evento) => aoMudar(coluna, evento.target.value)}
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
          {campo("produto", "Produto", "w-32 font-mono")}
          {produto && (
            <div className="mt-1 min-w-0 max-w-[22rem] text-xs">
              <p className="flex items-center gap-1 truncate font-medium">
                <span className="truncate">{produto.descricao}</span>
                {estaRefrigerado(produto) && (
                  <Snowflake
                    aria-label="Refrigerado"
                    className="size-3 shrink-0 text-status-enviado"
                  />
                )}
              </p>
              <p className="truncate text-muted-foreground tabular-nums">
                CMV {formatarMoeda(produto.cmv)} · Trib.{" "}
                {produto.tributacao ?? TEXTO_PARA_VALOR_AUSENTE}
              </p>
            </div>
          )}
        </TableCell>
        <TableCell className="align-top">{campo("origem", "Origem", "uppercase")}</TableCell>
        <TableCell className="align-top">{campo("destino", "Destino", "uppercase")}</TableCell>
        <TableCell className="align-top">
          {campo("quantidade", "Quantidade", "text-right tabular-nums")}
        </TableCell>
        <TableCell className="text-right align-top tabular-nums">
          <span className="inline-block pt-1.5">
            {valor === null ? TEXTO_PARA_VALOR_AUSENTE : formatarMoeda(valor)}
          </span>
        </TableCell>
        <TableCell className="text-center align-top">
          <span className="inline-block pt-1.5">
            {resultado === null ? (
              <CircleDashed aria-label="A carregar" className="size-4 text-muted-foreground" />
            ) : estaValida ? (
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
            {precisaDeAjuste && (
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
          <TableCell colSpan={7} className="pt-0 text-xs text-status-andamento">
            {resultado.erros.join(" ")}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
