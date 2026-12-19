import { CheckCircle2, Download, FileUp, Loader2, XCircle } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProdutosPorCodigos } from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import {
  useImportacaoDeLinhas,
  type PreviaDoCsvDeLinhas,
} from "@/aplicacao/hooks/use-importacao-de-linhas";
import { formatarNumero } from "@/dominio/formatos";
import { EXTENSOES_DE_CSV } from "@/dominio/importacao";
import {
  calcularLinhaDaPreviaEstaValida,
  calcularPreviaTemProdutoInativo,
  calcularResumoDaPreviaDeLinhas,
} from "@/dominio/importacao-de-linhas";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { cn } from "@/lib/utils";

interface PropriedadesDoImportadorDeLinhas {
  idDaSolicitacao: string;
  quantidadeDeLinhas: number;
  aoConcluir: () => void;
}

/** US05: CSV produto;origem;destino;quantidade → prévia → grava só as válidas. */
export function ImportadorDeLinhas({
  idDaSolicitacao,
  quantidadeDeLinhas,
  aoConcluir,
}: PropriedadesDoImportadorDeLinhas) {
  const importacao = useImportacaoDeLinhas(idDaSolicitacao);
  const { etapa } = importacao;
  const campoDoArquivo = useRef<HTMLInputElement>(null);

  async function importar() {
    const erro = await importacao.importar();
    if (erro) toast.error(erro);
  }

  if (etapa.nome === "previa" || etapa.nome === "gravando") {
    const estaGravando = etapa.nome === "gravando";
    const resumo = calcularResumoDaPreviaDeLinhas(etapa.previa, quantidadeDeLinhas);
    const estouraOLimite = resumo.validas > resumo.cabem;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-medium">{etapa.nomeDoArquivo}</span>
          <span className="text-status-sucesso tabular-nums">
            {formatarNumero(resumo.validas)} válidas
          </span>
          <span className="text-status-falha tabular-nums">
            {formatarNumero(resumo.comErro)} com erro
          </span>
        </div>

        {calcularPreviaTemProdutoInativo(etapa.previa) && (
          <div className="flex items-center gap-2 rounded-lg border border-status-pendencia/50 bg-status-pendencia/5 p-3 text-sm">
            <Checkbox
              id="confirma-produtos-inativos"
              checked={importacao.confirmaProdutosInativos}
              disabled={estaGravando}
              onCheckedChange={(marcado) =>
                void importacao.mudarConfirmacaoDeInativos(marcado === true)
              }
            />
            <Label htmlFor="confirma-produtos-inativos" className="font-normal">
              O arquivo tem produtos INATIVOS. Quero incluí-los mesmo assim.
            </Label>
          </div>
        )}

        {estouraOLimite && (
          <AvisoDeErro
            mensagem={`Cabem só mais ${formatarNumero(resumo.cabem)} linhas nesta solicitação. Tire linhas do arquivo e importe de novo.`}
          />
        )}

        <TabelaDaPrevia previa={etapa.previa} />

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={importacao.descartar} disabled={estaGravando}>
            Descartar arquivo
          </Button>
          <Button
            onClick={() => void importar()}
            disabled={estaGravando || resumo.validas === 0 || estouraOLimite}
          >
            {estaGravando && <Loader2 aria-hidden="true" className="animate-spin" />}
            Importar {formatarNumero(resumo.validas)} válidas
          </Button>
        </div>
      </div>
    );
  }

  if (etapa.nome === "concluida") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 aria-hidden="true" className="size-10 text-status-sucesso" />
        <p className="font-medium">
          {formatarNumero(etapa.quantidadeImportada)} linhas importadas.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={importacao.descartar}>
            Importar outro arquivo
          </Button>
          <Button onClick={aoConcluir}>Fechar</Button>
        </div>
      </div>
    );
  }

  const estaProcessando = etapa.nome === "lendo" || etapa.nome === "simulando";
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Colunas <span className="font-mono">produto;origem;destino;quantidade</span>. Origem e
        destino aceitam o código ou a sigla do CD. As linhas contam no limite da solicitação.
      </p>
      {etapa.nome === "falhou" && <AvisoDeErro mensagem={etapa.mensagem} />}
      <input
        ref={campoDoArquivo}
        type="file"
        accept={EXTENSOES_DE_CSV.join(",")}
        className="sr-only"
        aria-label="Arquivo CSV de linhas"
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          evento.target.value = "";
          if (arquivo) void importacao.escolherArquivo(arquivo);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => campoDoArquivo.current?.click()} disabled={estaProcessando}>
          {estaProcessando ? (
            <Loader2 aria-hidden="true" className="animate-spin" />
          ) : (
            <FileUp aria-hidden="true" />
          )}
          {estaProcessando ? "Validando o arquivo…" : "Escolher arquivo CSV"}
        </Button>
        <Button variant="outline" onClick={importacao.baixarModelo}>
          <Download aria-hidden="true" />
          Baixar modelo
        </Button>
      </div>
    </div>
  );
}

function TabelaDaPrevia({ previa }: { previa: PreviaDoCsvDeLinhas }) {
  const codigos = previa.linhas.flatMap((linha) => (linha.item ? [linha.item.produtoCodigo] : []));
  const produtos = useProdutosPorCodigos(codigos);
  const descricaoPorCodigo = new Map(
    (produtos.data ?? []).map((produto) => [produto.codigo, produto.descricao]),
  );

  return (
    <div className="space-y-2">
      {previa.errosGerais.map((mensagem) => (
        <p key={mensagem} className="text-xs text-muted-foreground">
          {mensagem}
        </p>
      ))}
      <div className="max-h-80 overflow-auto rounded-lg border [&>div]:overflow-visible">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead className="w-14 text-right">Linha</TableHead>
              <TableHead>Produto</TableHead>
              <TableHead className="w-36">Origem → destino</TableHead>
              <TableHead className="w-20 text-right">Qtd.</TableHead>
              <TableHead>Resultado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {previa.linhas.map((linha) => {
              const estaValida = calcularLinhaDaPreviaEstaValida(linha);
              const codigo = linha.item?.produtoCodigo;
              return (
                <TableRow key={linha.numeroDaLinha}>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {linha.numeroDaLinha}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono">{linha.valores.produto}</span>
                    {codigo !== undefined && descricaoPorCodigo.has(codigo) && (
                      <span className="block max-w-56 truncate text-xs text-muted-foreground">
                        {descricaoPorCodigo.get(codigo)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {linha.valores.origem} → {linha.valores.destino}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {linha.valores.quantidade}
                  </TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        "flex items-start gap-1.5 text-xs",
                        estaValida ? "text-status-sucesso" : "text-status-falha",
                      )}
                    >
                      {estaValida ? (
                        <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0" />
                      ) : (
                        <XCircle aria-hidden="true" className="size-3.5 shrink-0" />
                      )}
                      {estaValida ? "Ok" : linha.erros.join(" ")}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
