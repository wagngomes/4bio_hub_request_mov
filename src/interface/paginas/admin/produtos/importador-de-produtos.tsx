import { CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { useId, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  useImportacaoDeProdutos,
  type ProgressoDaImportacao,
} from "@/aplicacao/hooks/use-produtos";
import { TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES } from "@/dominio/constantes";
import { calcularPercentualFinalizado, formatarNumero } from "@/dominio/formatos";
import {
  calcularLinhaDeveSerGravada,
  calcularResumoDaPrevia,
  EXTENSOES_DE_CSV,
  type LinhaDaPrevia,
} from "@/dominio/importacao";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { cn } from "@/lib/utils";

const LINHAS_MOSTRADAS_POR_LISTA = 50;
const BYTES_POR_MEGABYTE = 1024 * 1024;

export function ImportadorDeProdutos({ aoFechar }: { aoFechar: () => void }) {
  const { etapa, escolherArquivo, confirmar, descartar } = useImportacaoDeProdutos();

  return (
    <div className="flex max-h-[85vh] flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Importar produtos</DialogTitle>
        <DialogDescription>
          CSV do ERP (separado por ";") ou o arquivo exportado aqui. Primeiro você vê a prévia; nada
          é gravado antes de confirmar.
        </DialogDescription>
      </DialogHeader>

      {etapa.tipo === "escolhendo" && (
        <SeletorDeArquivo aoEscolher={(arquivo) => void escolherArquivo(arquivo)} />
      )}

      {etapa.tipo === "lendo" && <Aguardando texto={`Lendo ${etapa.nomeDoArquivo}…`} />}

      {etapa.tipo === "simulando" && (
        <BarraDaImportacao texto="Conferindo com o cadastro" progresso={etapa.progresso} />
      )}

      {etapa.tipo === "previa" && (
        <PreviaDaImportacao
          nomeDoArquivo={etapa.nomeDoArquivo}
          linhas={etapa.linhas}
          aoDescartar={descartar}
          aoConfirmar={() => void confirmar()}
        />
      )}

      {etapa.tipo === "gravando" && (
        <>
          <BarraDaImportacao texto="Gravando produtos" progresso={etapa.progresso} />
          <p className="text-xs text-muted-foreground">Não feche esta janela até terminar.</p>
        </>
      )}

      {etapa.tipo === "concluida" && (
        <>
          <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
            <CheckCircle2 aria-hidden="true" className="size-10 text-status-sucesso" />
            <p className="font-semibold">Importação concluída</p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatarNumero(etapa.resultado.inseridos)} novos ·{" "}
              {formatarNumero(etapa.resultado.alterados)} alterados
            </p>
          </div>
          <DialogFooter>
            <Button onClick={aoFechar}>Fechar</Button>
          </DialogFooter>
        </>
      )}

      {etapa.tipo === "falhou" && (
        <>
          <AvisoDeErro mensagem={etapa.mensagem} />
          {etapa.resultadoParcial && (
            <p className="text-sm text-muted-foreground tabular-nums">
              Já gravados: {formatarNumero(etapa.resultadoParcial.inseridos)} novos ·{" "}
              {formatarNumero(etapa.resultadoParcial.alterados)} alterados.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={aoFechar}>
              Fechar
            </Button>
            <Button onClick={descartar}>Escolher outro arquivo</Button>
          </DialogFooter>
        </>
      )}
    </div>
  );
}

function SeletorDeArquivo({ aoEscolher }: { aoEscolher: (arquivo: File) => void }) {
  const idDoCampo = useId();
  const limiteEmMegabytes = TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES / BYTES_POR_MEGABYTE;
  return (
    <label
      htmlFor={idDoCampo}
      className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-10 text-center hover:bg-muted focus-within:ring-2 focus-within:ring-ring"
      onDragOver={(evento) => evento.preventDefault()}
      onDrop={(evento) => {
        evento.preventDefault();
        const arquivo = evento.dataTransfer.files[0];
        if (arquivo) aoEscolher(arquivo);
      }}
    >
      <FileUp aria-hidden="true" className="size-8 text-muted-foreground" />
      <span className="font-medium">Clique para escolher ou arraste o arquivo aqui</span>
      <span className="text-xs text-muted-foreground">
        {EXTENSOES_DE_CSV.join(", ")} · até {limiteEmMegabytes} MB · UTF-8 ou Windows (cp1252)
      </span>
      <input
        id={idDoCampo}
        type="file"
        accept={EXTENSOES_DE_CSV.join(",")}
        className="sr-only"
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          if (arquivo) aoEscolher(arquivo);
          evento.target.value = "";
        }}
      />
    </label>
  );
}

function Aguardando({ texto }: { texto: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      {texto}
    </div>
  );
}

function BarraDaImportacao({
  texto,
  progresso,
}: {
  texto: string;
  progresso: ProgressoDaImportacao;
}) {
  const percentual = calcularPercentualFinalizado(progresso.feitos, progresso.total);
  return (
    <div className="space-y-2 py-6">
      <div className="flex justify-between text-sm">
        <span>{texto}…</span>
        <span className="text-muted-foreground tabular-nums">
          {formatarNumero(progresso.feitos)} de {formatarNumero(progresso.total)}
        </span>
      </div>
      <Progress value={percentual} aria-label={texto} />
    </div>
  );
}

function PreviaDaImportacao({
  nomeDoArquivo,
  linhas,
  aoDescartar,
  aoConfirmar,
}: {
  nomeDoArquivo: string;
  linhas: LinhaDaPrevia[];
  aoDescartar: () => void;
  aoConfirmar: () => void;
}) {
  const resumo = calcularResumoDaPrevia(linhas);
  const quantidadeAGravar = linhas.filter(calcularLinhaDeveSerGravada).length;
  const linhasComErro = linhas.filter((linha) => linha.situacao === "erro");
  const linhasAlteradas = linhas.filter((linha) => linha.situacao === "alterado");

  return (
    <>
      <p className="text-sm">
        <span className="font-medium">{nomeDoArquivo}</span>{" "}
        <span className="text-muted-foreground tabular-nums">
          · {formatarNumero(linhas.length)} linhas
        </span>
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Contador rotulo="Novos" valor={resumo.novos} />
        <Contador rotulo="Alterados" valor={resumo.alterados} />
        <Contador rotulo="Sem alteração" valor={resumo.semAlteracao} />
        <Contador rotulo="Com erro" valor={resumo.erros} destaque={resumo.erros > 0} />
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        {linhasComErro.length > 0 && (
          <ListaDaPrevia titulo="Linhas com erro (ficam de fora)" total={linhasComErro.length}>
            {linhasComErro.slice(0, LINHAS_MOSTRADAS_POR_LISTA).map((linha) => (
              <li key={linha.numeroDaLinha}>
                <span className="font-mono text-muted-foreground">Linha {linha.numeroDaLinha}</span>
                {linha.codigo !== null && (
                  <span className="font-mono"> · {linha.codigo}</span>
                )}: <span className="text-destructive">{linha.erro}</span>
              </li>
            ))}
          </ListaDaPrevia>
        )}
        {linhasAlteradas.length > 0 && (
          <ListaDaPrevia titulo="Produtos alterados" total={linhasAlteradas.length}>
            {linhasAlteradas.slice(0, LINHAS_MOSTRADAS_POR_LISTA).map((linha) => (
              <li key={linha.numeroDaLinha}>
                <span className="font-mono">{linha.codigo}</span>
                <span className="text-muted-foreground">: {linha.colunasAlteradas.join(", ")}</span>
              </li>
            ))}
          </ListaDaPrevia>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={aoDescartar}>
          Descartar arquivo
        </Button>
        <Button onClick={aoConfirmar} disabled={quantidadeAGravar === 0}>
          {quantidadeAGravar === 0
            ? "Nada a gravar"
            : `Confirmar (${formatarNumero(quantidadeAGravar)} produtos)`}
        </Button>
      </DialogFooter>
    </>
  );
}

function Contador({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: number;
  destaque?: boolean;
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className={cn("text-xl font-semibold tabular-nums", destaque && "text-destructive")}>
        {formatarNumero(valor)}
      </p>
    </div>
  );
}

function ListaDaPrevia({
  titulo,
  total,
  children,
}: {
  titulo: string;
  total: number;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">
        {titulo}{" "}
        <span className="text-muted-foreground tabular-nums">({formatarNumero(total)})</span>
      </h3>
      <ul className="space-y-1 rounded-lg border p-3 text-xs">{children}</ul>
      {total > LINHAS_MOSTRADAS_POR_LISTA && (
        <p className="text-xs text-muted-foreground">
          Mostrando as primeiras {LINHAS_MOSTRADAS_POR_LISTA}.
        </p>
      )}
    </section>
  );
}
