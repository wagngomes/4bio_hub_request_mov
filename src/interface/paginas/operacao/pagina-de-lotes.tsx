import { Boxes, Search } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCancelarLote, useFecharLote, useLotes } from "@/aplicacao/hooks/use-operacao";
import { useValorComAtraso } from "@/aplicacao/hooks/use-valor-com-atraso";
import { TEMPO_DE_ESPERA_DA_BUSCA_EM_MS } from "@/dominio/constantes";
import { formatarDataHora, formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  ABAS_DOS_LOTES,
  APARENCIA_DO_STATUS_DO_LOTE,
  ROTULO_DA_ABA_DOS_LOTES,
  STATUS_DA_ABA_DOS_LOTES,
  type AbaDosLotes,
  type ResumoDoLote,
} from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { Paginacao, PRIMEIRA_PAGINA } from "@/interface/comum/paginacao";
import { SeloDeStatus } from "@/interface/comum/selo-de-status";
import { cn } from "@/lib/utils";
import { PainelDoLote } from "./painel-do-lote";

type AcaoNoLote = { tipo: "cancelar" | "fechar"; lote: ResumoDoLote };

export function PaginaDeLotes() {
  const [aba, setAba] = useState<AbaDosLotes>("abertos");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA);
  const [loteAberto, setLoteAberto] = useState<ResumoDoLote | null>(null);
  const [acao, setAcao] = useState<AcaoNoLote | null>(null);
  const buscaComAtraso = useValorComAtraso(busca, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS);
  const lotes = useLotes({ status: STATUS_DA_ABA_DOS_LOTES[aba], busca: buscaComAtraso, pagina });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">Lotes</h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe os lotes, feche os que já têm resultado em todas as linhas ou cancele os que
          ainda não começaram.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          value={aba}
          onValueChange={(valor) => {
            setAba(valor as AbaDosLotes);
            setPagina(PRIMEIRA_PAGINA);
          }}
        >
          <TabsList className="h-auto flex-wrap">
            {ABAS_DOS_LOTES.map((item) => (
              <TabsTrigger key={item} value={item}>
                {ROTULO_DA_ABA_DOS_LOTES[item]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full max-w-xs">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => {
              setBusca(evento.target.value);
              setPagina(PRIMEIRA_PAGINA);
            }}
            placeholder="Número do lote ou CD"
            aria-label="Buscar lote"
            className="pl-9"
          />
        </div>
      </div>

      {lotes.isPending ? (
        <EsqueletoDeTabela colunas={7} />
      ) : lotes.isError ? (
        <AvisoDeErro mensagem={obterMensagemDoErro(lotes.error)} />
      ) : lotes.data.lotes.length === 0 ? (
        <EstadoVazio
          icone={Boxes}
          titulo="Nenhum lote aqui"
          descricao={
            busca.trim() !== ""
              ? "Nada encontrado para essa busca."
              : "Os lotes são gerados no Lake, por rota."
          }
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-36">Lote</TableHead>
                <TableHead>Rota</TableHead>
                <TableHead className="w-32">Status</TableHead>
                <TableHead className="w-28 text-right">Linhas</TableHead>
                <TableHead className="w-32 text-right">Valor</TableHead>
                <TableHead className="w-40">Criado</TableHead>
                <TableHead className="w-48 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={cn(lotes.isPlaceholderData && "opacity-60")}>
              {lotes.data.lotes.map((lote) => (
                <TableRow key={lote.id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setLoteAberto(lote)}
                      className="rounded font-mono text-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {lote.numero}
                    </button>
                  </TableCell>
                  <TableCell className="text-sm">
                    {lote.origemCd} · {lote.origemNome} → {lote.destinoCd} · {lote.destinoNome}
                  </TableCell>
                  <TableCell>
                    <SeloDeStatus {...APARENCIA_DO_STATUS_DO_LOTE[lote.status]} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatarNumero(lote.quantidadeDeLinhasComResultado)}/
                    {formatarNumero(lote.quantidadeDeLinhas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatarMoeda(lote.valorTotal)}
                  </TableCell>
                  <TableCell className="text-sm">
                    <p>{formatarDataHora(lote.criadoEm)}</p>
                    <p className="text-xs text-muted-foreground">{lote.criadoPorNome}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setLoteAberto(lote)}>
                        Ver
                      </Button>
                      {lote.podeSerFechado && (
                        <Button size="sm" onClick={() => setAcao({ tipo: "fechar", lote })}>
                          Fechar
                        </Button>
                      )}
                      {lote.podeSerCancelado && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAcao({ tipo: "cancelar", lote })}
                        >
                          Cancelar
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Paginacao
        pagina={pagina}
        total={lotes.data?.total ?? 0}
        rotuloDoTotal="lotes"
        aoMudarDePagina={setPagina}
      />

      <PainelDoLote lote={loteAberto} aoFechar={() => setLoteAberto(null)} />
      <DialogoDeAcaoNoLote acao={acao} aoFechar={() => setAcao(null)} />
    </div>
  );
}

const TEXTOS_DA_ACAO = {
  cancelar: {
    titulo: "Cancelar o lote?",
    descricao: "As linhas voltam a ficar pendentes e o solicitante pode alterá-las de novo.",
    botao: "Cancelar lote",
    sucesso: "Lote cancelado.",
  },
  fechar: {
    titulo: "Fechar o lote?",
    descricao:
      "Os resultados saem de conferência e os solicitantes recebem o e-mail de retorno. Não dá para desfazer.",
    botao: "Fechar lote",
    sucesso: "Lote fechado.",
  },
} as const;

function DialogoDeAcaoNoLote({
  acao,
  aoFechar,
}: {
  acao: AcaoNoLote | null;
  aoFechar: () => void;
}) {
  const cancelar = useCancelarLote();
  const fechar = useFecharLote();
  const mutacao = acao?.tipo === "fechar" ? fechar : cancelar;
  const textos = TEXTOS_DA_ACAO[acao?.tipo ?? "cancelar"];

  function encerrar() {
    if (mutacao.isPending) return;
    cancelar.reset();
    fechar.reset();
    aoFechar();
  }

  async function confirmar() {
    if (!acao) return;
    if (acao.tipo === "fechar") await fechar.mutateAsync(acao.lote.id);
    else await cancelar.mutateAsync(acao.lote.id);
    toast.success(textos.sucesso);
    cancelar.reset();
    fechar.reset();
    aoFechar();
  }

  return (
    <AlertDialog open={acao !== null} onOpenChange={(aberto) => !aberto && encerrar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {textos.titulo} <span className="font-mono">{acao?.lote.numero}</span>
          </AlertDialogTitle>
          <AlertDialogDescription>{textos.descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AvisoDeErro mensagem={mutacao.isError ? obterMensagemDoErro(mutacao.error) : null} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutacao.isPending}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            disabled={mutacao.isPending}
            onClick={(evento) => {
              // Mantém o diálogo aberto até o banco responder (e mostra o erro, se houver).
              evento.preventDefault();
              void confirmar().catch(() => undefined);
            }}
          >
            {textos.botao}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
