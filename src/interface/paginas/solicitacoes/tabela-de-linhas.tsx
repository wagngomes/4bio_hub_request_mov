import { Lock, Pencil, Snowflake, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatarNomeDoCd, type CentroDeDistribuicao } from "@/dominio/administracao";
import {
  formatarData,
  formatarMoeda,
  formatarNumero,
  TEXTO_PARA_VALOR_AUSENTE,
} from "@/dominio/formatos";
import {
  explicarTravaDaLinha,
  formatarContadorDeLinhas,
  type LinhaDaSolicitacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { SeloDoStatusDaLinha } from "@/interface/comum/selo-de-status";
import { TextoCortado } from "@/interface/comum/texto-cortado";

interface PropriedadesDaTabelaDeLinhas {
  solicitacao: ResumoDaSolicitacao;
  linhas: LinhaDaSolicitacao[];
  cds: readonly CentroDeDistribuicao[];
  aoEditar: (linha: LinhaDaSolicitacao) => void;
  aoRemover: (linha: LinhaDaSolicitacao) => void;
}

export function TabelaDeLinhas({
  solicitacao,
  linhas,
  cds,
  aoEditar,
  aoRemover,
}: PropriedadesDaTabelaDeLinhas) {
  const cdPorCodigo = new Map(cds.map((cd) => [cd.codigo, cd]));
  const nomearCd = (codigo: string) => {
    const cd = cdPorCodigo.get(codigo);
    return cd ? formatarNomeDoCd(cd) : codigo;
  };

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table className="min-w-[80rem]">
        <TableHeader className="bg-background">
          <TableRow>
            <TableHead className="w-10 text-right">#</TableHead>
            <TableHead className="w-24">Produto</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead>Fornecedor</TableHead>
            <TableHead>Comprador</TableHead>
            <TableHead>Tributação</TableHead>
            <TableHead className="w-28 text-right">CMV</TableHead>
            <TableHead>Origem → destino</TableHead>
            <TableHead className="w-28 text-right">Qtd.</TableHead>
            <TableHead className="w-32 text-right">Valor</TableHead>
            <TableHead className="w-36">Status</TableHead>
            <TableHead className="w-32">Previsão de entrega</TableHead>
            <TableHead className="w-24">
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((linha) => {
            const trava = explicarTravaDaLinha(linha, solicitacao);
            return (
              <TableRow key={linha.id}>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {linha.linha}
                </TableCell>
                <TableCell className="font-mono">{linha.produtoCodigo}</TableCell>
                <TableCell>
                  {/* max-w no conteúdo: célula de tabela ignora max-width. */}
                  <span className="flex max-w-64 items-center gap-1.5">
                    <span className="truncate" title={linha.produtoDescricao}>
                      {linha.produtoDescricao}
                    </span>
                    {linha.produtoEstaRefrigerado && (
                      <Snowflake
                        aria-label="Refrigerado"
                        className="size-3.5 shrink-0 text-status-enviado"
                      />
                    )}
                  </span>
                  {linha.produtoSituacao === "INATIVO" && (
                    <span className="text-xs text-status-pendencia">Produto INATIVO</span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <TextoCortado largura="max-w-40" texto={linha.produtoLaboratorio} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <TextoCortado largura="max-w-32" texto={linha.produtoComprador} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <TextoCortado largura="max-w-32" texto={linha.produtoTributacao} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatarMoeda(linha.cmvUnitario)}
                </TableCell>
                <TableCell className="text-sm whitespace-nowrap">
                  {nomearCd(linha.origemCd)} → {nomearCd(linha.destinoCd)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatarNumero(linha.quantidadeSolicitada)}
                  {linha.quantidadeExecutada !== null && (
                    <span className="block text-xs text-muted-foreground">
                      executou {formatarNumero(linha.quantidadeExecutada)}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatarMoeda(linha.valor)}
                </TableCell>
                <TableCell>
                  <SeloDoStatusDaLinha status={linha.status} />
                  {linha.motivo && (
                    <span className="mt-1 block max-w-36 truncate text-xs text-status-falha">
                      {linha.motivo}
                    </span>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {linha.previsaoDeEntrega ? (
                    formatarData(linha.previsaoDeEntrega)
                  ) : (
                    <span className="text-muted-foreground">{TEXTO_PARA_VALOR_AUSENTE}</span>
                  )}
                </TableCell>
                <TableCell>
                  {trava === null ? (
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => aoEditar(linha)}
                        aria-label={`Alterar a linha ${linha.linha}`}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => aoRemover(linha)}
                        aria-label={`Remover a linha ${linha.linha}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          tabIndex={0}
                          className="ml-auto grid size-9 place-items-center rounded-md text-muted-foreground"
                          aria-label={`Linha ${linha.linha} travada: ${trava}`}
                        >
                          <Lock aria-hidden="true" className="size-4" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>{trava}</TooltipContent>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={9} className="tabular-nums">
              {formatarContadorDeLinhas(solicitacao.quantidadeDeLinhas)} linhas
            </TableCell>
            <TableCell className="text-right font-semibold tabular-nums">
              {formatarMoeda(solicitacao.valorTotal)}
            </TableCell>
            <TableCell colSpan={2} />
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
