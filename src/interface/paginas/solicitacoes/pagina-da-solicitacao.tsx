import { Link } from "@tanstack/react-router";
import { ArrowLeft, Ban, FileSearch, ListPlus, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCds } from "@/aplicacao/hooks/use-administracao";
import {
  useAtualizarSolicitacao,
  useRemoverItem,
  useSolicitacao,
} from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { useLinhasDaSolicitacao } from "@/aplicacao/hooks/use-solicitacoes";
import { usePerfil } from "@/aplicacao/hooks/use-usuario-atual";
import { formatarDataHora, formatarNumero } from "@/dominio/formatos";
import { PERFIS_SOLICITANTES } from "@/dominio/perfil";
import {
  ajustarSolicitacaoAoPerfil,
  calcularLinhasRestantes,
  formatarNumeroDaSolicitacao,
  type CabecalhoDaSolicitacao,
  type LinhaDaSolicitacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeloDoStatusDaSolicitacao } from "@/interface/comum/selo-de-status";
import { AbaDeHistorico } from "./aba-de-historico";
import { ChatDaSolicitacao } from "./chat-da-solicitacao";
import { DialogoDeEdicaoDeLinha, DialogoDeItens } from "./dialogo-de-itens";
import { DialogoDeEnvio, DialogoDeInativacao } from "./dialogos-da-solicitacao";
import { FormularioDoCabecalho } from "./formulario-do-cabecalho";
import { TabelaDeLinhas } from "./tabela-de-linhas";

export function PaginaDaSolicitacao({ id }: { id: string }) {
  const solicitacao = useSolicitacao(id);

  if (solicitacao.isPending) return <EsqueletoDeTabela linhas={6} colunas={4} />;
  if (solicitacao.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(solicitacao.error)} />;
  }
  if (solicitacao.data === null) {
    return (
      <EstadoVazio
        icone={FileSearch}
        titulo="Solicitação não encontrada"
        descricao="Ela não existe ou você não tem acesso a ela."
        acao={
          <Link to="/" className={buttonVariants({ variant: "outline" })}>
            Voltar ao início
          </Link>
        }
      />
    );
  }
  return <ConteudoDaSolicitacao solicitacaoDoBanco={solicitacao.data} />;
}

type DialogoAberto = "itens" | "envio" | "inativacao" | null;

function ConteudoDaSolicitacao({
  solicitacaoDoBanco,
}: {
  solicitacaoDoBanco: ResumoDaSolicitacao;
}) {
  const perfil = usePerfil();
  // A operação acompanha e conversa, mas não altera: para ela, tudo travado.
  const solicitacao = ajustarSolicitacaoAoPerfil(solicitacaoDoBanco, perfil);
  const ehSolicitante = perfil !== null && PERFIS_SOLICITANTES.includes(perfil);
  const linhas = useLinhasDaSolicitacao(solicitacao.id);
  const cds = useCds();
  const atualizar = useAtualizarSolicitacao(solicitacao.id);
  const remover = useRemoverItem();

  const [dialogoAberto, setDialogoAberto] = useState<DialogoAberto>(null);
  const [linhaEmEdicao, setLinhaEmEdicao] = useState<LinhaDaSolicitacao | null>(null);
  const [linhaParaRemover, setLinhaParaRemover] = useState<LinhaDaSolicitacao | null>(null);

  const listaDeCds = cds.data ?? [];
  const eRascunho = solicitacao.status === "rascunho";
  const cabemMaisLinhas = calcularLinhasRestantes(solicitacao.quantidadeDeLinhas) > 0;
  const cabecalho: CabecalhoDaSolicitacao = {
    titulo: solicitacao.titulo,
    observacao: solicitacao.observacao ?? "",
  };

  async function salvarCabecalho(novoCabecalho: CabecalhoDaSolicitacao) {
    try {
      await atualizar.mutateAsync(novoCabecalho);
      toast.success(eRascunho ? "Rascunho salvo." : "Alterações salvas.");
    } catch (erro) {
      toast.error(obterMensagemDoErro(erro));
      throw erro;
    }
  }

  function removerLinha(linha: LinhaDaSolicitacao) {
    remover.mutate(linha.id, {
      onSuccess: () => toast.success(`Linha ${linha.linha} removida.`),
      onError: (erro) => toast.error(obterMensagemDoErro(erro)),
      onSettled: () => setLinhaParaRemover(null),
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to={ehSolicitante ? "/" : "/operacao"}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {ehSolicitante ? "Início" : "Fila da operação"}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-muted-foreground">
                {formatarNumeroDaSolicitacao(solicitacao.numero)}
              </span>
              <SeloDoStatusDaSolicitacao status={solicitacao.status} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{solicitacao.titulo}</h1>
            <p className="text-sm text-muted-foreground">
              {solicitacao.criadoPorNome} · criada em {formatarDataHora(solicitacao.criadaEm)}
              {solicitacao.enviadaEm && ` · enviada em ${formatarDataHora(solicitacao.enviadaEm)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {solicitacao.podeSerInativada && (
              <Button variant="outline" onClick={() => setDialogoAberto("inativacao")}>
                <Ban aria-hidden="true" />
                Inativar
              </Button>
            )}
            {solicitacao.aceitaAlteracao && (
              <Button
                variant={eRascunho ? "outline" : "default"}
                onClick={() => setDialogoAberto("itens")}
                disabled={!cabemMaisLinhas}
              >
                <ListPlus aria-hidden="true" />
                Adicionar itens
              </Button>
            )}
            {eRascunho && ehSolicitante && (
              <Button onClick={() => setDialogoAberto("envio")}>
                <Send aria-hidden="true" />
                Enviar
              </Button>
            )}
          </div>
        </div>
        {solicitacao.motivoDaInativacao && (
          <AvisoDeErro mensagem={`Inativada: ${solicitacao.motivoDaInativacao}`} />
        )}
        {!ehSolicitante && (
          <p className="text-sm text-muted-foreground">
            Você acompanha esta solicitação e pode conversar com o solicitante. As alterações são
            feitas por quem solicitou ou pelo planejamento.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]">
        <ChatDaSolicitacao
          idDaSolicitacao={solicitacao.id}
          estaDisponivel={!eRascunho}
          className="order-2 h-[36rem] lg:sticky lg:top-20 lg:order-1 lg:h-[calc(100dvh-7rem)]"
        />
        <div className="order-1 min-w-0 space-y-6 lg:order-2">
          <Card>
            <CardHeader className="border-b bg-muted/50 py-4">
              <CardTitle className="text-base">Cabeçalho</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <FormularioDoCabecalho
                valoresIniciais={cabecalho}
                rotuloDoBotao={eRascunho ? "Salvar rascunho" : "Salvar alterações"}
                estaEnviando={atualizar.isPending}
                estaTravado={!solicitacao.aceitaAlteracao}
                aoEnviar={salvarCabecalho}
              />
            </CardContent>
          </Card>

          <Tabs defaultValue="linhas">
            <TabsList>
              <TabsTrigger value="linhas">
                Linhas{" "}
                <span className="text-muted-foreground tabular-nums">
                  ({formatarNumero(solicitacao.quantidadeDeLinhas)})
                </span>
              </TabsTrigger>
              <TabsTrigger value="historico">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="linhas" className="pt-4">
              {linhas.isPending ? (
                <EsqueletoDeTabela linhas={4} colunas={8} />
              ) : linhas.isError ? (
                <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />
              ) : linhas.data.length === 0 ? (
                <EstadoVazio
                  icone={ListPlus}
                  titulo="Nenhuma linha ainda"
                  descricao="Digite os itens ou importe um CSV."
                  acao={
                    solicitacao.aceitaAlteracao && (
                      <Button onClick={() => setDialogoAberto("itens")}>Adicionar itens</Button>
                    )
                  }
                />
              ) : (
                <TabelaDeLinhas
                  solicitacao={solicitacao}
                  linhas={linhas.data}
                  cds={listaDeCds}
                  aoEditar={setLinhaEmEdicao}
                  aoRemover={setLinhaParaRemover}
                />
              )}
            </TabsContent>
            <TabsContent value="historico" className="pt-4">
              <AbaDeHistorico idDaSolicitacao={solicitacao.id} cds={listaDeCds} />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <DialogoDeItens
        estaAberto={dialogoAberto === "itens"}
        aoFechar={() => setDialogoAberto(null)}
        idDaSolicitacao={solicitacao.id}
        quantidadeDeLinhas={solicitacao.quantidadeDeLinhas}
        cds={listaDeCds}
      />
      <DialogoDeEdicaoDeLinha
        linha={linhaEmEdicao}
        aoFechar={() => setLinhaEmEdicao(null)}
        idDaSolicitacao={solicitacao.id}
        cds={listaDeCds}
      />
      <DialogoDeEnvio
        solicitacao={solicitacao}
        estaAberto={dialogoAberto === "envio"}
        aoFechar={() => setDialogoAberto(null)}
      />
      <DialogoDeInativacao
        solicitacao={solicitacao}
        estaAberto={dialogoAberto === "inativacao"}
        aoFechar={() => setDialogoAberto(null)}
      />

      <AlertDialog
        open={linhaParaRemover !== null}
        onOpenChange={(aberto) => !aberto && !remover.isPending && setLinhaParaRemover(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover a linha {linhaParaRemover?.linha}?</AlertDialogTitle>
            <AlertDialogDescription>
              {linhaParaRemover?.produtoCodigo} · {linhaParaRemover?.produtoDescricao}. A remoção
              fica registrada no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remover.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={remover.isPending}
              onClick={(evento) => {
                evento.preventDefault();
                if (linhaParaRemover) removerLinha(linhaParaRemover);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
