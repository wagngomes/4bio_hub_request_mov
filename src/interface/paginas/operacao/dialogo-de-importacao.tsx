import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useConfirmarImportacaoDoLote,
  useLerRetornoDoLote,
  type RetornoLido,
} from "@/aplicacao/hooks/use-operacao";
import { EXTENSAO_DO_EXCEL, TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES } from "@/dominio/constantes";
import { formatarNumero } from "@/dominio/formatos";
import type { ResumoDoLote } from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";

interface PropriedadesDoDialogoDeImportacao {
  /** null = diálogo fechado. */
  lote: ResumoDoLote | null;
  aoFechar: () => void;
}

/** Importar retorno: arquivo → prévia do banco → Descartar arquivo ou Confirmar. */
export function DialogoDeImportacao({ lote, aoFechar }: PropriedadesDoDialogoDeImportacao) {
  return (
    <Dialog open={lote !== null} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-2xl">
        {lote && <ConteudoDaImportacao lote={lote} aoFechar={aoFechar} />}
      </DialogContent>
    </Dialog>
  );
}

function ConteudoDaImportacao({ lote, aoFechar }: { lote: ResumoDoLote; aoFechar: () => void }) {
  const ler = useLerRetornoDoLote(lote.id);
  const confirmar = useConfirmarImportacaoDoLote(lote.id);
  const campoDoArquivo = useRef<HTMLInputElement>(null);
  const retorno = ler.data;

  function escolherArquivo(arquivo: File | undefined) {
    confirmar.reset();
    if (!arquivo) return;
    if (arquivo.size > TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES) {
      ler.reset();
      toast.error("O arquivo passa do tamanho máximo.");
      return;
    }
    ler.mutate(arquivo);
  }

  function descartar() {
    ler.reset();
    confirmar.reset();
    if (campoDoArquivo.current) campoDoArquivo.current.value = "";
  }

  async function gravar(lido: RetornoLido) {
    const numero = await confirmar.mutateAsync(lido);
    toast.success(`Importação ${numero} gravada. As linhas ficam em conferência até o fechamento.`);
    aoFechar();
  }

  const erroDaLeitura = ler.isError ? obterMensagemDoErro(ler.error) : null;

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>
          Importar retorno do lote <span className="font-mono">{lote.numero}</span>
        </DialogTitle>
        <DialogDescription>
          Use o Excel exportado deste lote. Nada é gravado até você confirmar a prévia.
        </DialogDescription>
      </DialogHeader>

      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center text-sm hover:bg-muted/40">
        <Upload aria-hidden="true" className="size-6 text-muted-foreground" />
        {retorno ? (
          <span className="flex items-center gap-1.5 font-medium">
            <FileSpreadsheet aria-hidden="true" className="size-4" />
            {retorno.arquivo.name}
          </span>
        ) : (
          <span>Clique para escolher o arquivo {EXTENSAO_DO_EXCEL}</span>
        )}
        <input
          ref={campoDoArquivo}
          type="file"
          accept={EXTENSAO_DO_EXCEL}
          className="sr-only"
          disabled={ler.isPending || confirmar.isPending}
          onChange={(evento) => escolherArquivo(evento.target.files?.[0])}
        />
      </label>

      {ler.isPending && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Lendo o arquivo e validando no banco…
        </p>
      )}
      <AvisoDeErro mensagem={erroDaLeitura} />

      {retorno && <PreviaDoRetorno retorno={retorno} />}

      <AvisoDeErro mensagem={confirmar.isError ? obterMensagemDoErro(confirmar.error) : null} />

      <DialogFooter>
        {retorno ? (
          <>
            <Button variant="outline" onClick={descartar} disabled={confirmar.isPending}>
              Descartar arquivo
            </Button>
            <Button
              disabled={!retorno.previa.ok || confirmar.isPending}
              onClick={() => void gravar(retorno).catch(() => undefined)}
            >
              {confirmar.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
              Confirmar
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={aoFechar}>
            Fechar
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}

function PreviaDoRetorno({ retorno }: { retorno: RetornoLido }) {
  const { previa, itens } = retorno;
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Contador rotulo="Linhas no arquivo" valor={itens.length} />
        <Contador rotulo="Transferidas" valor={previa.resumo.transferidas} />
        <Contador rotulo="Parciais" valor={previa.resumo.parciais} />
        <Contador rotulo="Não realizadas" valor={previa.resumo.naoRealizadas} />
      </dl>
      {previa.ok ? (
        <p className="rounded-lg bg-status-sucesso/12 p-2 text-sm text-status-sucesso">
          Nenhum erro. Confira os números e confirme.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium text-destructive">
            {formatarNumero(previa.erros.length)} erro(s). Corrija o arquivo e importe de novo.
          </p>
          <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border text-sm">
            {previa.erros.map((erro, posicao) => {
              const item = erro.indice === null ? undefined : itens[erro.indice - 1];
              return (
                <li key={`${erro.codigo}-${posicao}`} className="flex gap-3 p-2">
                  <span className="w-28 shrink-0 text-muted-foreground tabular-nums">
                    {item ? `Linha ${item.linhaDoArquivo}` : "Arquivo"}
                  </span>
                  <span>{erro.mensagem}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Contador({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-lg border p-2">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-lg font-semibold tabular-nums">{formatarNumero(valor)}</dd>
    </div>
  );
}
