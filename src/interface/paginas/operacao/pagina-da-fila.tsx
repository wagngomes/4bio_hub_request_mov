import { Link } from "@tanstack/react-router";
import {
  Boxes,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Inbox,
  ListChecks,
  MessagesSquare,
  Package,
  Search,
  Wallet,
  Waves,
} from "lucide-react";
import { useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { useIndicadoresDaOperacao, useSolicitacoesDaFila } from "@/aplicacao/hooks/use-operacao";
import { useMensagensNaoLidas } from "@/aplicacao/hooks/use-chat-da-solicitacao";
import { useLinhasDaSolicitacao } from "@/aplicacao/hooks/use-solicitacoes";
import { useValorComAtraso } from "@/aplicacao/hooks/use-valor-com-atraso";
import { TEMPO_DE_ESPERA_DA_BUSCA_EM_MS } from "@/dominio/constantes";
import {
  formatarDias,
  formatarMoeda,
  formatarNumero,
  TEXTO_PARA_VALOR_AUSENTE,
} from "@/dominio/formatos";
import type { DestinoDoRetorno, LinhaParaProcessar } from "@/dominio/operacao";
import { SeloDeMensagensNaoLidas } from "@/interface/comum/selo-de-mensagens-nao-lidas";
import {
  formatarNumeroDaSolicitacao,
  type LinhaDaSolicitacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BarraDeProgresso } from "@/interface/comum/barra-de-progresso";
import { CardDeIndicador } from "@/interface/comum/card-de-indicador";
import { ChipDeDiasEmAberto } from "@/interface/comum/chip-de-dias-em-aberto";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { Paginacao, PRIMEIRA_PAGINA } from "@/interface/comum/paginacao";
import { SeloDoStatusDaLinha, SeloDoStatusDaSolicitacao } from "@/interface/comum/selo-de-status";
import { cn } from "@/lib/utils";
import { DialogoDeProcessamento } from "./dialogo-de-processamento";
import { DialogoDoRetorno } from "./dialogo-do-retorno";

const DESTINO_DA_FILA_TODA: DestinoDoRetorno = {
  tipo: "fila",
  idDaSolicitacao: null,
  numeroDaSolicitacao: null,
};

export function PaginaDaFila() {
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA);
  const buscaComAtraso = useValorComAtraso(busca, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS);
  const solicitacoes = useSolicitacoesDaFila({ busca: buscaComAtraso, pagina });
  const [estaProcessandoPorPlanilha, setEstaProcessandoPorPlanilha] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">
            Fila da operação
          </h1>
          <p className="text-sm text-muted-foreground">
            Solicitações enviadas, das mais antigas às mais novas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setEstaProcessandoPorPlanilha(true)}>
            <FileSpreadsheet aria-hidden="true" />
            Processar por planilha
          </Button>
          <Link to="/operacao/lake" className={buttonVariants({ variant: "outline" })}>
            <Waves aria-hidden="true" />
            Lake
          </Link>
          <Link to="/operacao/lotes" className={buttonVariants({ variant: "outline" })}>
            <Boxes aria-hidden="true" />
            Lotes
          </Link>
        </div>
      </div>

      <IndicadoresDaFila />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Por solicitação</h2>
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
              placeholder="Número, título ou solicitante"
              aria-label="Buscar solicitação"
              className="pl-9"
            />
          </div>
        </div>

        {solicitacoes.isPending ? (
          <EsqueletoDeTabela colunas={6} />
        ) : solicitacoes.isError ? (
          <AvisoDeErro mensagem={obterMensagemDoErro(solicitacoes.error)} />
        ) : solicitacoes.data.solicitacoes.length === 0 ? (
          <EstadoVazio
            icone={Inbox}
            titulo="Nenhuma solicitação na fila"
            descricao={
              busca.trim() !== ""
                ? "Nada encontrado para essa busca."
                : "Quando o comercial enviar uma solicitação, ela aparece aqui."
            }
          />
        ) : (
          <div className={cn("space-y-2", solicitacoes.isPlaceholderData && "opacity-60")}>
            {solicitacoes.data.solicitacoes.map((solicitacao) => (
              <SolicitacaoDaFila key={solicitacao.id} solicitacao={solicitacao} />
            ))}
          </div>
        )}

        <Paginacao
          pagina={pagina}
          total={solicitacoes.data?.total ?? 0}
          rotuloDoTotal="solicitações"
          aoMudarDePagina={setPagina}
        />
      </section>

      <DialogoDoRetorno
        destino={estaProcessandoPorPlanilha ? DESTINO_DA_FILA_TODA : null}
        aoFechar={() => setEstaProcessandoPorPlanilha(false)}
      />
    </div>
  );
}

function IndicadoresDaFila() {
  const indicadores = useIndicadoresDaOperacao();
  const dados = indicadores.data;
  const estaCarregando = indicadores.isPending;
  const maisAntiga = dados?.maisAntiga ?? null;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <CardDeIndicador
        rotulo="Linhas pendentes"
        icone={ListChecks}
        estaCarregando={estaCarregando}
        valor={dados ? formatarNumero(dados.linhasPendentes) : null}
        complemento="Fora de lote, aguardando a operação"
      />
      <CardDeIndicador
        rotulo="Valor pendente"
        icone={Wallet}
        estaCarregando={estaCarregando}
        valor={dados ? formatarMoeda(dados.valorPendente) : null}
      />
      <CardDeIndicador
        rotulo="Lotes abertos"
        icone={Package}
        estaCarregando={estaCarregando}
        valor={dados ? formatarNumero(dados.lotesAbertos) : null}
        complemento={dados ? `${formatarNumero(dados.lotesImportados)} em conferência` : null}
      />
      <CardDeIndicador
        rotulo="Mais antiga em aberto"
        icone={Clock}
        estaCarregando={estaCarregando}
        valor={maisAntiga ? formatarDias(maisAntiga.diasEmAberto) : TEXTO_PARA_VALOR_AUSENTE}
        complemento={
          maisAntiga ? (
            <span className="font-mono">{formatarNumeroDaSolicitacao(maisAntiga.numero)}</span>
          ) : null
        }
      />
    </div>
  );
}

function SolicitacaoDaFila({ solicitacao }: { solicitacao: ResumoDaSolicitacao }) {
  const [estaAberta, setEstaAberta] = useState(false);
  const naoLidas = useMensagensNaoLidas();

  return (
    <Collapsible
      open={estaAberta}
      onOpenChange={setEstaAberta}
      className="rounded-xl border bg-card"
    >
      <CollapsibleTrigger className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-xl p-4 text-left hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 shrink-0 transition-transform", estaAberta && "rotate-180")}
        />
        <span className="w-32 font-mono text-sm">
          {formatarNumeroDaSolicitacao(solicitacao.numero)}
        </span>
        <span className="flex min-w-40 flex-1 items-center gap-2 font-medium">
          <span className="truncate">{solicitacao.titulo}</span>
          <SeloDeMensagensNaoLidas quantidade={naoLidas.data?.get(solicitacao.id)} />
        </span>
        <span className="text-sm text-muted-foreground">{solicitacao.criadoPorNome}</span>
        <SeloDoStatusDaSolicitacao status={solicitacao.status} />
        <span className="w-36">
          <BarraDeProgresso
            finalizadas={solicitacao.quantidadeDeLinhasFinalizadas}
            total={solicitacao.quantidadeDeLinhas}
          />
        </span>
        <span className="w-28 text-right text-sm tabular-nums">
          {formatarMoeda(solicitacao.valorTotal)}
        </span>
        <ChipDeDiasEmAberto dias={solicitacao.diasEmAberto} />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t">
        {estaAberta && <LinhasDaSolicitacaoNaFila solicitacao={solicitacao} />}
      </CollapsibleContent>
    </Collapsible>
  );
}

function converterParaProcessar(
  linha: LinhaDaSolicitacao,
  solicitacao: ResumoDaSolicitacao,
): LinhaParaProcessar {
  return {
    id: linha.id,
    linha: linha.linha,
    solicitacaoNumero: solicitacao.numero,
    produtoCodigo: linha.produtoCodigo,
    produtoDescricao: linha.produtoDescricao,
    quantidadeSolicitada: linha.quantidadeSolicitada,
  };
}

/** Linhas com ações. Só as que o banco marca como editáveis (pendentes, fora de lote). */
function LinhasDaSolicitacaoNaFila({ solicitacao }: { solicitacao: ResumoDaSolicitacao }) {
  const linhas = useLinhasDaSolicitacao(solicitacao.id);
  const [selecionadas, setSelecionadas] = useState<ReadonlySet<string>>(new Set());
  const [emProcessamento, setEmProcessamento] = useState<LinhaParaProcessar[]>([]);
  const [estaProcessandoPorPlanilha, setEstaProcessandoPorPlanilha] = useState(false);

  if (linhas.isPending) return <EsqueletoDeTabela linhas={3} colunas={5} />;
  if (linhas.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />;

  const processaveis = linhas.data.filter((linha) => linha.podeSerEditada);
  const escolhidas = processaveis.filter((linha) => selecionadas.has(linha.id));
  const todasMarcadas = processaveis.length > 0 && escolhidas.length === processaveis.length;

  function alternar(id: string, marcada: boolean) {
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais);
      if (marcada) proximas.add(id);
      else proximas.delete(id);
      return proximas;
    });
  }

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={todasMarcadas}
            disabled={processaveis.length === 0}
            onCheckedChange={(marcado) =>
              setSelecionadas(
                marcado === true ? new Set(processaveis.map((linha) => linha.id)) : new Set(),
              )
            }
          />
          Marcar todas as pendentes ({formatarNumero(processaveis.length)})
        </label>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/solicitacoes/$id"
            params={{ id: solicitacao.id }}
            className={buttonVariants({ size: "sm", variant: "ghost" })}
          >
            <MessagesSquare aria-hidden="true" />
            Abrir e conversar
          </Link>
          <Button
            size="sm"
            variant="outline"
            disabled={processaveis.length === 0}
            onClick={() => setEstaProcessandoPorPlanilha(true)}
          >
            <FileSpreadsheet aria-hidden="true" />
            Por planilha
          </Button>
          <Button
            size="sm"
            disabled={escolhidas.length === 0}
            onClick={() =>
              setEmProcessamento(
                escolhidas.map((linha) => converterParaProcessar(linha, solicitacao)),
              )
            }
          >
            Processar selecionadas ({formatarNumero(escolhidas.length)})
          </Button>
        </div>
      </div>

      <ul className="divide-y rounded-lg border">
        {linhas.data.map((linha) => (
          <li key={linha.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <Checkbox
              aria-label={`Selecionar a linha ${linha.linha}`}
              checked={selecionadas.has(linha.id)}
              disabled={!linha.podeSerEditada}
              onCheckedChange={(marcado) => alternar(linha.id, marcado === true)}
            />
            <span className="w-8 text-muted-foreground tabular-nums">{linha.linha}</span>
            <div className="min-w-48 flex-1">
              <p className="font-medium">
                <span className="font-mono text-muted-foreground">{linha.produtoCodigo}</span>{" "}
                {linha.produtoDescricao}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {linha.origemCd} → {linha.destinoCd} · Qtd.{" "}
                {formatarNumero(linha.quantidadeSolicitada)}
                {linha.quantidadeExecutada !== null &&
                  ` · executada ${formatarNumero(linha.quantidadeExecutada)}`}{" "}
                · {formatarMoeda(linha.valor)}
                {linha.loteNumero && <span className="font-mono"> · {linha.loteNumero}</span>}
              </p>
              {linha.motivo && <p className="text-xs text-status-falha">Motivo: {linha.motivo}</p>}
            </div>
            <SeloDoStatusDaLinha status={linha.status} />
            <Button
              size="sm"
              variant="outline"
              disabled={!linha.podeSerEditada}
              onClick={() => setEmProcessamento([converterParaProcessar(linha, solicitacao)])}
            >
              Processar
            </Button>
          </li>
        ))}
      </ul>

      <DialogoDeProcessamento
        linhas={emProcessamento}
        aoFechar={() => setEmProcessamento([])}
        aoConcluir={() => setSelecionadas(new Set())}
      />
      <DialogoDoRetorno
        destino={
          estaProcessandoPorPlanilha
            ? {
                tipo: "fila",
                idDaSolicitacao: solicitacao.id,
                numeroDaSolicitacao: solicitacao.numero,
              }
            : null
        }
        aoFechar={() => setEstaProcessandoPorPlanilha(false)}
      />
    </div>
  );
}
