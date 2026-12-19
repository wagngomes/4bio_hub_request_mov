import { Link, useNavigate } from "@tanstack/react-router";
import {
  ClipboardPaste,
  ExternalLink,
  Keyboard,
  Send,
  Snowflake,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCds } from "@/aplicacao/hooks/use-administracao";
import {
  useAtualizarSolicitacao,
  useCriarSolicitacao,
  useRemoverItem,
  useSolicitacao,
} from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { useLinhasDaSolicitacao } from "@/aplicacao/hooks/use-solicitacoes";
import { formatarNomeDoCd } from "@/dominio/administracao";
import { formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  calcularLinhasRestantes,
  formatarContadorDeLinhas,
  type CabecalhoDaSolicitacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import {
  CabecalhoDoDialogo,
  CLASSE_DO_DIALOGO_COM_CABECALHO,
  SeloDoCabecalho,
} from "@/interface/comum/cabecalho-do-dialogo";
import { cn } from "@/lib/utils";
import { ColagemDeLinhas } from "./colagem-de-linhas";
import { DialogoDeEnvio } from "./dialogos-da-solicitacao";
import { FormularioDeLinha } from "./formulario-de-linha";
import { FormularioDoCabecalho } from "./formulario-do-cabecalho";
import { ImportadorDeLinhas } from "./importador-de-linhas";

const CABECALHO_EM_BRANCO: CabecalhoDaSolicitacao = { titulo: "", observacao: "" };

interface PropriedadesDoDialogoDeNovaSolicitacao {
  estaAberto: boolean;
  aoFechar: () => void;
}

/**
 * Nova solicitação num modal só: título e observação → linhas (digitar ou CSV)
 * → enviar. O rascunho nasce ao continuar; fechar o modal mantém o rascunho.
 */
export function DialogoDeNovaSolicitacao({
  estaAberto,
  aoFechar,
}: PropriedadesDoDialogoDeNovaSolicitacao) {
  return (
    <Dialog open={estaAberto} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent
        className={cn(
          "max-h-[92dvh] overflow-y-auto sm:max-w-4xl",
          CLASSE_DO_DIALOGO_COM_CABECALHO,
        )}
      >
        {estaAberto && <ConteudoDaNovaSolicitacao aoFechar={aoFechar} />}
      </DialogContent>
    </Dialog>
  );
}

function ConteudoDaNovaSolicitacao({ aoFechar }: { aoFechar: () => void }) {
  const [idDoRascunho, setIdDoRascunho] = useState<string | null>(null);
  return idDoRascunho === null ? (
    <PassoDoCabecalho aoCriar={setIdDoRascunho} />
  ) : (
    <PassoDasLinhas id={idDoRascunho} aoFechar={aoFechar} />
  );
}

function PassoDoCabecalho({ aoCriar }: { aoCriar: (id: string) => void }) {
  const criar = useCriarSolicitacao();

  async function criarRascunho(cabecalho: CabecalhoDaSolicitacao) {
    try {
      aoCriar(await criar.mutateAsync(cabecalho));
    } catch (erro) {
      toast.error(obterMensagemDoErro(erro));
      throw erro;
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoDoDialogo
        titulo="Nova solicitação"
        descricao="Dê um título e siga para as linhas. O número SOL-AAAA-NNNN é gerado quando você enviar."
      />
      <FormularioDoCabecalho
        valoresIniciais={CABECALHO_EM_BRANCO}
        rotuloDoBotao="Continuar para as linhas"
        estaEnviando={criar.isPending}
        aoEnviar={criarRascunho}
      />
    </div>
  );
}

function PassoDasLinhas({ id, aoFechar }: { id: string; aoFechar: () => void }) {
  const solicitacao = useSolicitacao(id);

  if (solicitacao.isPending) return <EsqueletoDeTabela linhas={4} colunas={3} />;
  if (solicitacao.isError || solicitacao.data === null) {
    return (
      <AvisoDeErro
        mensagem={
          solicitacao.isError
            ? obterMensagemDoErro(solicitacao.error)
            : "Não foi possível abrir o rascunho."
        }
      />
    );
  }
  return <EdicaoDoRascunho solicitacao={solicitacao.data} aoFechar={aoFechar} />;
}

type AbaDasLinhas = "digitar" | "colar" | "importar";

function EdicaoDoRascunho({
  solicitacao,
  aoFechar,
}: {
  solicitacao: ResumoDaSolicitacao;
  aoFechar: () => void;
}) {
  const linhas = useLinhasDaSolicitacao(solicitacao.id);
  const cds = useCds();
  const atualizar = useAtualizarSolicitacao(solicitacao.id);
  const remover = useRemoverItem();
  const [aba, setAba] = useState<AbaDasLinhas>("digitar");
  const [envioEstaAberto, setEnvioEstaAberto] = useState(false);
  const navegar = useNavigate();

  const listaDeCds = cds.data ?? [];
  const nomeDoCd = new Map(listaDeCds.map((cd) => [cd.codigo, formatarNomeDoCd(cd)]));
  const estaCheia = calcularLinhasRestantes(solicitacao.quantidadeDeLinhas) === 0;
  const foiEnviada = solicitacao.status !== "rascunho";

  async function salvarCabecalho(cabecalho: CabecalhoDaSolicitacao) {
    try {
      await atualizar.mutateAsync(cabecalho);
      toast.success("Título e observação salvos.");
    } catch (erro) {
      toast.error(obterMensagemDoErro(erro));
      throw erro;
    }
  }

  function fechar() {
    if (!foiEnviada && solicitacao.quantidadeDeLinhas > 0) {
      toast.info("A solicitação ficou salva como rascunho. Envie quando estiver pronta.");
    }
    aoFechar();
  }

  return (
    <div className="space-y-5">
      <CabecalhoDoDialogo
        titulo="Nova solicitação"
        descricao="Cada linha é gravada assim que entra. Fechar o modal mantém o rascunho."
        complemento={
          <SeloDoCabecalho estaEmAlerta={estaCheia}>
            {formatarContadorDeLinhas(solicitacao.quantidadeDeLinhas)} linhas
          </SeloDoCabecalho>
        }
      />

      <section className="rounded-xl border bg-muted/30 p-4">
        <FormularioDoCabecalho
          valoresIniciais={{ titulo: solicitacao.titulo, observacao: solicitacao.observacao ?? "" }}
          rotuloDoBotao="Salvar título e observação"
          estaEnviando={atualizar.isPending}
          aoEnviar={salvarCabecalho}
        />
      </section>

      <Tabs value={aba} onValueChange={(valor) => setAba(valor as AbaDasLinhas)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="digitar">
            <Keyboard aria-hidden="true" />
            Digitar
          </TabsTrigger>
          <TabsTrigger value="colar">
            <ClipboardPaste aria-hidden="true" />
            Colar do Excel
          </TabsTrigger>
          <TabsTrigger value="importar">
            <Upload aria-hidden="true" />
            Importar CSV
          </TabsTrigger>
        </TabsList>
        <TabsContent value="digitar" className="pt-4">
          <FormularioDeLinha
            idDaSolicitacao={solicitacao.id}
            cds={listaDeCds}
            estaBloqueado={estaCheia}
          />
        </TabsContent>
        <TabsContent value="colar" className="pt-4">
          <ColagemDeLinhas
            idDaSolicitacao={solicitacao.id}
            quantidadeDeLinhas={solicitacao.quantidadeDeLinhas}
            estaBloqueado={estaCheia}
          />
        </TabsContent>
        <TabsContent value="importar" className="pt-4">
          <ImportadorDeLinhas
            idDaSolicitacao={solicitacao.id}
            quantidadeDeLinhas={solicitacao.quantidadeDeLinhas}
            aoConcluir={() => setAba("digitar")}
          />
        </TabsContent>
      </Tabs>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">
          Linhas incluídas{" "}
          <span className="font-normal text-muted-foreground tabular-nums">
            ({formatarNumero(solicitacao.quantidadeDeLinhas)} ·{" "}
            {formatarMoeda(solicitacao.valorTotal)})
          </span>
        </h3>
        {linhas.isPending ? (
          <EsqueletoDeTabela linhas={2} colunas={3} />
        ) : linhas.isError ? (
          <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />
        ) : linhas.data.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            Nenhuma linha ainda. Digite, cole do Excel ou importe um CSV.
          </p>
        ) : (
          <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">
            {linhas.data.map((linha) => (
              <li key={linha.id} className="flex items-center gap-3 p-2.5 text-sm">
                <span className="w-6 text-right text-muted-foreground tabular-nums">
                  {linha.linha}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-medium">
                    <span className="font-mono text-muted-foreground">{linha.produtoCodigo}</span>
                    <span className="truncate">{linha.produtoDescricao}</span>
                    {linha.produtoEstaRefrigerado && (
                      <Snowflake
                        aria-label="Refrigerado"
                        className="size-3.5 shrink-0 text-status-enviado"
                      />
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {nomeDoCd.get(linha.origemCd) ?? linha.origemCd} →{" "}
                    {nomeDoCd.get(linha.destinoCd) ?? linha.destinoCd}
                  </p>
                </div>
                <span className="w-16 text-right tabular-nums">
                  {formatarNumero(linha.quantidadeSolicitada)}
                </span>
                <span className="w-28 text-right tabular-nums">{formatarMoeda(linha.valor)}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remover a linha ${linha.linha}`}
                  disabled={!linha.podeSerEditada || remover.isPending}
                  onClick={() =>
                    remover.mutate(linha.id, {
                      onSuccess: () => toast.success(`Linha ${linha.linha} removida.`),
                      onError: (erro) => toast.error(obterMensagemDoErro(erro)),
                    })
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DialogFooter className="gap-2 sm:justify-between">
        <Link
          to="/solicitacoes/$id"
          params={{ id: solicitacao.id }}
          className={buttonVariants({ variant: "ghost" })}
        >
          <ExternalLink aria-hidden="true" />
          Abrir página completa
        </Link>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={fechar}>
            Fechar
          </Button>
          <Button
            disabled={solicitacao.quantidadeDeLinhas === 0}
            onClick={() => setEnvioEstaAberto(true)}
          >
            <Send aria-hidden="true" />
            Enviar solicitação
          </Button>
        </div>
      </DialogFooter>

      <DialogoDeEnvio
        solicitacao={solicitacao}
        estaAberto={envioEstaAberto}
        aoFechar={() => {
          setEnvioEstaAberto(false);
          if (foiEnviada) aoFechar();
        }}
        aoVerASolicitacao={() =>
          void navegar({ to: "/solicitacoes/$id", params: { id: solicitacao.id } })
        }
      />
    </div>
  );
}
