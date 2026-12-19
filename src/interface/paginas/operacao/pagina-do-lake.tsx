import { ArrowRight, Route as IconeDeRota, Snowflake } from "lucide-react";
import { useState } from "react";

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
import { useCds } from "@/aplicacao/hooks/use-administracao";
import { useLinhasDisponiveisDaRota } from "@/aplicacao/hooks/use-operacao";
import { formatarData, formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  calcularTotaisDasLinhas,
  type LinhaDisponivel,
  type LinhaParaProcessar,
} from "@/dominio/operacao";
import { CONSERVACAO_REFRIGERADA } from "@/dominio/produto";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeletorDeCd } from "@/interface/comum/seletor-de-cd";
import { TextoCortado } from "@/interface/comum/texto-cortado";
import { DialogoDeProcessamento } from "./dialogo-de-processamento";
import { PainelDeGeracaoDeLotes } from "./painel-de-geracao-de-lotes";

function converterParaProcessar(linha: LinhaDisponivel): LinhaParaProcessar {
  return {
    id: linha.id,
    linha: linha.linha,
    solicitacaoNumero: linha.solicitacaoNumero,
    produtoCodigo: linha.produtoCodigo,
    produtoDescricao: linha.produtoDescricao,
    quantidadeSolicitada: linha.quantidadeSolicitada,
  };
}

/** Lake: todas as linhas pendentes de uma rota (origem → destino), para lotes ou tela. */
export function PaginaDoLake() {
  const cds = useCds();
  const [origem, setOrigem] = useState<string | null>(null);
  const [destino, setDestino] = useState<string | null>(null);
  const [selecionadas, setSelecionadas] = useState<ReadonlySet<string>>(new Set());
  const [emProcessamento, setEmProcessamento] = useState<LinhaParaProcessar[]>([]);
  const linhas = useLinhasDisponiveisDaRota(origem, destino);
  const rotaEstaEscolhida = origem !== null && destino !== null && origem !== destino;

  function trocarDeRota(novaOrigem: string | null, novoDestino: string | null) {
    setOrigem(novaOrigem);
    setDestino(novoDestino);
    setSelecionadas(new Set());
  }

  const linhasDaRota = linhas.data ?? [];
  const escolhidas = linhasDaRota.filter((linha) => selecionadas.has(linha.id));
  const totais = calcularTotaisDasLinhas(linhasDaRota);
  const todasMarcadas = linhasDaRota.length > 0 && escolhidas.length === linhasDaRota.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">Lake</h1>
        <p className="text-sm text-muted-foreground">
          Escolha a rota para ver as linhas pendentes, gerar lotes ou processar na tela.
        </p>
      </div>

      <div className="grid items-end gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="lake-origem">Origem</Label>
          <SeletorDeCd
            id="lake-origem"
            cds={cds.data ?? []}
            valor={origem}
            aoMudar={(codigo) => trocarDeRota(codigo, destino)}
            estaDesabilitado={cds.isPending}
          />
        </div>
        <ArrowRight
          aria-hidden="true"
          className="mb-2.5 hidden size-4 text-muted-foreground sm:block"
        />
        <div className="space-y-1.5">
          <Label htmlFor="lake-destino">Destino</Label>
          <SeletorDeCd
            id="lake-destino"
            cds={cds.data ?? []}
            valor={destino}
            aoMudar={(codigo) => trocarDeRota(origem, codigo)}
            estaDesabilitado={cds.isPending}
          />
        </div>
      </div>

      {!rotaEstaEscolhida ? (
        <EstadoVazio
          icone={IconeDeRota}
          titulo="Escolha a origem e o destino"
          descricao="Origem e destino precisam ser CDs diferentes."
        />
      ) : linhas.isPending ? (
        <EsqueletoDeTabela colunas={7} />
      ) : linhas.isError ? (
        <AvisoDeErro mensagem={obterMensagemDoErro(linhas.error)} />
      ) : linhasDaRota.length === 0 ? (
        <EstadoVazio titulo="Nenhuma linha pendente nesta rota" />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <section className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatarNumero(totais.quantidadeDeLinhas)} linhas ·{" "}
                {formatarMoeda(totais.valorTotal)}
                {totais.quantidadeSemCmv > 0 &&
                  ` · ${formatarNumero(totais.quantidadeSemCmv)} sem CMV`}
              </p>
              <Button
                size="sm"
                disabled={escolhidas.length === 0}
                onClick={() => setEmProcessamento(escolhidas.map(converterParaProcessar))}
              >
                Processar na tela ({formatarNumero(escolhidas.length)})
              </Button>
            </div>
            <div className="rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        aria-label="Selecionar todas"
                        checked={todasMarcadas}
                        onCheckedChange={(marcado) =>
                          setSelecionadas(
                            marcado === true
                              ? new Set(linhasDaRota.map((linha) => linha.id))
                              : new Set(),
                          )
                        }
                      />
                    </TableHead>
                    <TableHead className="w-36">Solicitação</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="w-20 text-right">Qtd.</TableHead>
                    <TableHead className="w-32 text-right">Valor</TableHead>
                    <TableHead className="w-28">Enviada em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhasDaRota.map((linha) => (
                    <TableRow key={linha.id}>
                      <TableCell>
                        <Checkbox
                          aria-label={`Selecionar a linha ${linha.linha} da ${linha.solicitacaoNumero}`}
                          checked={selecionadas.has(linha.id)}
                          onCheckedChange={(marcado) =>
                            setSelecionadas((atuais) => {
                              const proximas = new Set(atuais);
                              if (marcado === true) proximas.add(linha.id);
                              else proximas.delete(linha.id);
                              return proximas;
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <p className="font-mono text-sm">{linha.solicitacaoNumero}</p>
                        <p className="text-xs text-muted-foreground">
                          Linha {linha.linha} · {linha.solicitanteNome}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="flex max-w-72 items-center gap-1.5 font-medium">
                          <span className="font-mono text-muted-foreground">
                            {linha.produtoCodigo}
                          </span>
                          <span className="truncate" title={linha.produtoDescricao}>
                            {linha.produtoDescricao}
                          </span>
                          {linha.produtoTipoDeConservacao === CONSERVACAO_REFRIGERADA && (
                            <Snowflake
                              aria-label="Refrigerado"
                              className="size-3.5 shrink-0 text-status-enviado"
                            />
                          )}
                        </p>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <TextoCortado largura="max-w-48" texto={linha.produtoLaboratorio} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatarNumero(linha.quantidadeSolicitada)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {linha.possuiCmv ? (
                          formatarMoeda(linha.valor)
                        ) : (
                          <span className="text-status-pendencia">Sem CMV</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatarData(linha.solicitacaoEnviadaEm)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>

          <PainelDeGeracaoDeLotes
            key={`${origem}-${destino}`}
            origem={origem}
            destino={destino}
            linhas={linhasDaRota}
          />
        </div>
      )}

      <DialogoDeProcessamento
        linhas={emProcessamento}
        aoFechar={() => setEmProcessamento([])}
        aoConcluir={() => setSelecionadas(new Set())}
      />
    </div>
  );
}
