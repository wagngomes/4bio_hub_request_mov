import { AlertTriangle, CheckCircle2, Download, FileUp, Loader2 } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useImportacaoDeRotas } from "@/aplicacao/hooks/use-importacao-de-rotas";
import { formatarNumero } from "@/dominio/formatos";
import { EXTENSOES_DE_CSV } from "@/dominio/importacao";
import { descreverHabilitacao, descreverSla } from "@/dominio/rota";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { cn } from "@/lib/utils";

/** Upload do CSV de rotas: prévia com o erro de cada linha; nada é gravado antes de confirmar. */
export function ImportadorDeRotas({
  nomearCd,
  aoFechar,
}: {
  nomearCd: (codigo: string) => string;
  aoFechar: () => void;
}) {
  const { etapa, escolherArquivo, confirmar, descartar, baixarModelo } = useImportacaoDeRotas();
  const idDoArquivo = useId();

  return (
    <div className="flex max-h-[85vh] flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Importar rotas</DialogTitle>
        <DialogDescription>
          CSV separado por ";" com as colunas origem, destino, habilitado (sim ou não) e sla (dias
          úteis). Origem e destino: código ou sigla do CD. Rotas que já existem são atualizadas.
        </DialogDescription>
      </DialogHeader>

      {etapa.tipo === "escolhendo" && (
        <div className="space-y-3">
          {etapa.erro && <AvisoDeErro mensagem={etapa.erro} />}
          <label
            htmlFor={idDoArquivo}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
          >
            <FileUp aria-hidden="true" className="size-8 text-muted-foreground" />
            <span className="font-medium">Escolher arquivo CSV</span>
            <span className="text-sm text-muted-foreground">ou baixe o modelo abaixo</span>
            <input
              id={idDoArquivo}
              type="file"
              accept={EXTENSOES_DE_CSV.join(",")}
              className="sr-only"
              onChange={(evento) => {
                const arquivo = evento.target.files?.[0];
                if (arquivo) void escolherArquivo(arquivo);
                evento.target.value = "";
              }}
            />
          </label>
          <Button variant="ghost" size="sm" onClick={baixarModelo}>
            <Download aria-hidden="true" />
            Baixar modelo
          </Button>
        </div>
      )}

      {(etapa.tipo === "conferindo" || etapa.tipo === "gravando") && (
        <div
          className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          {etapa.tipo === "conferindo" ? `Conferindo ${etapa.nomeDoArquivo}…` : "Gravando rotas…"}
        </div>
      )}

      {etapa.tipo === "previa" && (
        <PreviaDasRotas
          etapa={etapa}
          nomearCd={nomearCd}
          aoDescartar={descartar}
          aoConfirmar={() => void confirmar()}
        />
      )}

      {etapa.tipo === "concluida" && (
        <>
          <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
            <CheckCircle2 aria-hidden="true" className="size-10 text-status-sucesso" />
            <p className="font-semibold">Rotas importadas</p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatarNumero(etapa.novas)} novas · {formatarNumero(etapa.alteradas)} atualizadas
            </p>
          </div>
          <DialogFooter>
            <Button onClick={aoFechar}>Fechar</Button>
          </DialogFooter>
        </>
      )}
    </div>
  );
}

function PreviaDasRotas({
  etapa,
  nomearCd,
  aoDescartar,
  aoConfirmar,
}: {
  etapa: Extract<ReturnType<typeof useImportacaoDeRotas>["etapa"], { tipo: "previa" }>;
  nomearCd: (codigo: string) => string;
  aoDescartar: () => void;
  aoConfirmar: () => void;
}) {
  const comErro = etapa.linhas.filter((linha) => linha.erros.length > 0).length;
  return (
    <>
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border p-3 text-sm",
          comErro > 0
            ? "border-destructive/40 bg-destructive/5"
            : "border-status-sucesso/40 bg-status-sucesso/5",
        )}
        role="status"
      >
        {comErro > 0 ? (
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
        ) : (
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-sucesso" />
        )}
        <p>
          <span className="font-medium">{etapa.nomeDoArquivo}</span>:{" "}
          {comErro > 0
            ? `${formatarNumero(comErro)} ${comErro === 1 ? "linha com erro" : "linhas com erro"}. Corrija o arquivo e envie de novo: nada é gravado enquanto houver erro.`
            : `${formatarNumero(etapa.novas)} rotas novas e ${formatarNumero(etapa.alteradas)} já cadastradas (serão atualizadas).`}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border [&>div]:overflow-visible">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead className="w-16 text-right">Linha</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead className="w-24">Habilitada</TableHead>
              <TableHead className="w-32">SLA</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {etapa.linhas.map((linha) => (
              <TableRow
                key={linha.numeroDaLinha}
                className={cn(linha.erros.length > 0 && "bg-destructive/5")}
              >
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {linha.numeroDaLinha}
                </TableCell>
                <TableCell>
                  {linha.rota ? nomearCd(linha.rota.origem) : linha.valores.origem}
                </TableCell>
                <TableCell>
                  {linha.rota ? nomearCd(linha.rota.destino) : linha.valores.destino}
                </TableCell>
                <TableCell>
                  {linha.rota
                    ? descreverHabilitacao(linha.rota.estaHabilitada)
                    : linha.valores.habilitado}
                </TableCell>
                <TableCell className="tabular-nums">
                  {linha.rota ? descreverSla(linha.rota.slaEmDiasUteis) : linha.valores.sla}
                </TableCell>
                <TableCell>
                  {linha.erros.length > 0 ? (
                    <span className="text-sm text-destructive">{linha.erros.join(" ")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-sm text-status-sucesso">
                      <CheckCircle2 aria-hidden="true" className="size-4" />
                      Ok
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={aoDescartar}>
          {comErro > 0 ? "Escolher outro arquivo" : "Descartar"}
        </Button>
        <Button disabled={comErro > 0} onClick={aoConfirmar}>
          Importar {formatarNumero(etapa.linhas.length)} rotas
        </Button>
      </DialogFooter>
    </>
  );
}
