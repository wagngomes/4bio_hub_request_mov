import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMensagensNaoLidas } from "@/aplicacao/hooks/use-chat-da-solicitacao";
import { formatarData, formatarMoedaSemCentavos } from "@/dominio/formatos";
import { formatarNumeroDaSolicitacao, type ResumoDaSolicitacao } from "@/dominio/solicitacao";
import { BarraDeProgresso } from "@/interface/comum/barra-de-progresso";
import { ChipDeDiasEmAberto } from "@/interface/comum/chip-de-dias-em-aberto";
import { SeloDeMensagensNaoLidas } from "@/interface/comum/selo-de-mensagens-nao-lidas";
import { SeloDoStatusDaSolicitacao } from "@/interface/comum/selo-de-status";
import { cn } from "@/lib/utils";

interface PropriedadesDaTabelaDeSolicitacoes {
  solicitacoes: ResumoDaSolicitacao[];
  estaAtualizando: boolean;
  aoAbrir: (solicitacao: ResumoDaSolicitacao) => void;
}

export function TabelaDeSolicitacoes({
  solicitacoes,
  estaAtualizando,
  aoAbrir,
}: PropriedadesDaTabelaDeSolicitacoes) {
  const naoLidas = useMensagensNaoLidas();
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <Table>
        <TableHeader className="bg-muted/60 [&_th]:h-11 [&_th]:px-3 [&_th]:text-xs [&_th]:font-semibold [&_th]:tracking-wide [&_th]:uppercase">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-36">Número</TableHead>
            <TableHead>Título</TableHead>
            <TableHead>Solicitante</TableHead>
            <TableHead className="w-36">Status</TableHead>
            <TableHead className="w-40">Progresso</TableHead>
            <TableHead className="w-32 text-right">Valor</TableHead>
            <TableHead className="w-28">Em aberto</TableHead>
            <TableHead className="w-28">Enviada em</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn("[&_td]:px-3 [&_td]:py-3", estaAtualizando && "opacity-60")}>
          {solicitacoes.map((solicitacao) => (
            <TableRow
              key={solicitacao.id}
              // Divisória pontilhada e sutil entre as linhas.
              className="cursor-pointer border-dashed hover:bg-marca/5 dark:hover:bg-primary/5"
              onClick={() => aoAbrir(solicitacao)}
            >
              <TableCell>
                {/* Botão: a linha também abre pelo teclado. */}
                <button
                  type="button"
                  onClick={(evento) => {
                    evento.stopPropagation();
                    aoAbrir(solicitacao);
                  }}
                  className={cn(
                    "rounded font-mono text-sm font-semibold text-marca hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:text-primary",
                    solicitacao.numero === null && "font-normal text-muted-foreground italic",
                  )}
                >
                  {formatarNumeroDaSolicitacao(solicitacao.numero)}
                </button>
              </TableCell>
              <TableCell className="font-medium">
                <span className="flex max-w-72 items-center gap-2">
                  <span className="truncate" title={solicitacao.titulo}>
                    {solicitacao.titulo}
                  </span>
                  <SeloDeMensagensNaoLidas quantidade={naoLidas.data?.get(solicitacao.id)} />
                </span>
              </TableCell>
              <TableCell className="text-muted-foreground">{solicitacao.criadoPorNome}</TableCell>
              <TableCell>
                <SeloDoStatusDaSolicitacao status={solicitacao.status} />
              </TableCell>
              <TableCell>
                <BarraDeProgresso
                  finalizadas={solicitacao.quantidadeDeLinhasFinalizadas}
                  total={solicitacao.quantidadeDeLinhas}
                />
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatarMoedaSemCentavos(solicitacao.valorTotal)}
              </TableCell>
              <TableCell>
                <ChipDeDiasEmAberto dias={solicitacao.diasEmAberto} />
              </TableCell>
              <TableCell className="text-muted-foreground tabular-nums">
                {formatarData(solicitacao.enviadaEm)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
