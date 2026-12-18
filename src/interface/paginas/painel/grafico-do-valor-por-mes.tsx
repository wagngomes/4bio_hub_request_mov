import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatarMoeda, formatarMoedaCompacta, formatarNumero } from "@/dominio/formatos";
import { formatarMesCurto, formatarMesPorExtenso, type ProcessadoNoMes } from "@/dominio/painel";

const CONFIGURACAO_DO_GRAFICO = {
  valorTransferido: { label: "Valor transferido", color: "var(--primary)" },
} satisfies ChartConfig;

// Medidas das barras (style.md: marcas finas, ponta arredondada só no topo).
const LARGURA_MAXIMA_DA_BARRA = 40;
const RAIO_DO_TOPO_DA_BARRA = 4;
const LARGURA_DO_EIXO_DE_VALORES = 64;

interface PropriedadesDoTooltip {
  active?: boolean;
  payload?: { payload: ProcessadoNoMes }[];
}

function TooltipDoMes({ active, payload }: PropriedadesDoTooltip) {
  const ponto = active ? payload?.[0]?.payload : undefined;
  if (!ponto) return null;
  return (
    <div className="grid gap-1 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-medium capitalize">{formatarMesPorExtenso(ponto.mes)}</p>
      <p className="text-sm font-semibold tabular-nums">{formatarMoeda(ponto.valorTransferido)}</p>
      <p className="text-muted-foreground tabular-nums">
        {formatarNumero(ponto.quantidadeTransferida)} un. ·{" "}
        {formatarNumero(ponto.linhasProcessadas)}{" "}
        {ponto.linhasProcessadas === 1 ? "linha processada" : "linhas processadas"}
      </p>
    </div>
  );
}

/** Uma série só (valor transferido), então sem legenda; a tabela oculta serve aos leitores de tela. */
export function GraficoDoValorPorMes({ serie }: { serie: ProcessadoNoMes[] }) {
  return (
    <>
      <ChartContainer config={CONFIGURACAO_DO_GRAFICO} className="aspect-auto h-64 w-full">
        <BarChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="mes"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tickFormatter={formatarMesCurto}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={LARGURA_DO_EIXO_DE_VALORES}
            tickFormatter={(valor: number) => formatarMoedaCompacta(valor)}
          />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<TooltipDoMes />} />
          <Bar
            dataKey="valorTransferido"
            fill="var(--color-valorTransferido)"
            radius={[RAIO_DO_TOPO_DA_BARRA, RAIO_DO_TOPO_DA_BARRA, 0, 0]}
            maxBarSize={LARGURA_MAXIMA_DA_BARRA}
          />
        </BarChart>
      </ChartContainer>
      <table className="sr-only">
        <caption>Valor transferido por mês</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Valor transferido</th>
            <th scope="col">Unidades</th>
          </tr>
        </thead>
        <tbody>
          {serie.map((ponto) => (
            <tr key={ponto.mes}>
              <th scope="row">{formatarMesPorExtenso(ponto.mes)}</th>
              <td>{formatarMoeda(ponto.valorTransferido)}</td>
              <td>{formatarNumero(ponto.quantidadeTransferida)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
