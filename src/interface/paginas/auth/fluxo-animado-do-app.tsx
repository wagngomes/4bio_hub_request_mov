import {
  Boxes,
  ClipboardCheck,
  FilePlus2,
  Inbox,
  PackageCheck,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";

import { calcularTemposDoPercurso } from "./tempos-do-percurso";

/**
 * Fluxo do app em "S" (3 etapas em cima, 3 embaixo), para quem espera a
 * liberação ter uma ideia do que acontece aqui. A linha tracejada corre sem
 * parar e um ponto percorre o caminho, parando em cada etapa, que pulsa.
 * Com "reduzir movimento" no sistema, o desenho fica parado.
 * Medidas em unidades do viewBox (o SVG escala com a largura do card).
 */

interface EtapaDoFluxo {
  titulo: string;
  descricao: string;
  icone: LucideIcon;
}

const ETAPAS_DO_FLUXO: readonly EtapaDoFluxo[] = [
  { titulo: "Solicitar", descricao: "Pedido entre CDs", icone: FilePlus2 },
  { titulo: "Fila", descricao: "Operação recebe", icone: Inbox },
  { titulo: "Lotes", descricao: "Agrupados por rota", icone: Boxes },
  { titulo: "Execução", descricao: "CD separa e envia", icone: Truck },
  { titulo: "Conferência", descricao: "Retorno conferido", icone: ClipboardCheck },
  { titulo: "Entrega", descricao: "Previsão pelo SLA", icone: PackageCheck },
];

const LARGURA_DO_DESENHO = 380;
const ALTURA_DO_DESENHO = 250;
const COLUNAS = [50, 170, 290] as const;
const LINHA_DE_CIMA = 60;
const LINHA_DE_BAIXO = 180;
const RAIO_DA_CURVA = (LINHA_DE_BAIXO - LINHA_DE_CIMA) / 2;
const RAIO_DA_ETAPA = 26;
const TAMANHO_DO_ICONE = 22;
const DURACAO_DO_PERCURSO_EM_SEGUNDOS = 14;
const FRACAO_PARADA_POR_ETAPA = 0.06;

const PRIMEIRA_COLUNA = COLUNAS[0];
const ULTIMA_COLUNA = COLUNAS[COLUNAS.length - 1] ?? PRIMEIRA_COLUNA;
const TRECHO_RETO = ULTIMA_COLUNA - PRIMEIRA_COLUNA;
const TRECHO_CURVO = Math.PI * RAIO_DA_CURVA;
const COMPRIMENTO_DO_CAMINHO = 2 * TRECHO_RETO + TRECHO_CURVO;

/** Ida na linha de cima, meia-volta à direita, volta na linha de baixo. */
const CAMINHO = [
  `M${PRIMEIRA_COLUNA} ${LINHA_DE_CIMA}`,
  `H${ULTIMA_COLUNA}`,
  `A${RAIO_DA_CURVA} ${RAIO_DA_CURVA} 0 0 1 ${ULTIMA_COLUNA} ${LINHA_DE_BAIXO}`,
  `H${PRIMEIRA_COLUNA}`,
].join(" ");

/** Centro de cada etapa e a distância dela desde o início do caminho. */
const POSICOES_DAS_ETAPAS = [
  ...COLUNAS.map((x) => ({ x, y: LINHA_DE_CIMA, distancia: x - PRIMEIRA_COLUNA })),
  ...[...COLUNAS].reverse().map((x) => ({
    x,
    y: LINHA_DE_BAIXO,
    distancia: TRECHO_RETO + TRECHO_CURVO + (ULTIMA_COLUNA - x),
  })),
];

const TEMPOS = calcularTemposDoPercurso(
  POSICOES_DAS_ETAPAS.map(({ distancia }) => distancia / COMPRIMENTO_DO_CAMINHO),
  FRACAO_PARADA_POR_ETAPA,
);

export function FluxoAnimadoDoApp({ className }: { className?: string }) {
  const idDoTitulo = useId();

  return (
    <svg
      viewBox={`0 0 ${LARGURA_DO_DESENHO} ${ALTURA_DO_DESENHO}`}
      role="img"
      aria-labelledby={idDoTitulo}
      className={className}
    >
      <title id={idDoTitulo}>
        {`Como funciona: ${ETAPAS_DO_FLUXO.map((etapa) => etapa.titulo).join(", ")}.`}
      </title>

      {/* Trilho largo e suave + tracejado que corre no sentido do fluxo. */}
      <path d={CAMINHO} className="fill-none stroke-marca/10" strokeWidth={10} />
      <path
        d={CAMINHO}
        className="fill-none stroke-marca/60 motion-safe:animate-fluxo-tracejado"
        strokeWidth={2}
        strokeDasharray="6 6"
        strokeLinecap="round"
      />

      {ETAPAS_DO_FLUXO.map((etapa, indice) => {
        const posicao = POSICOES_DAS_ETAPAS[indice];
        if (!posicao) return null;
        const { x, y } = posicao;
        const Icone = etapa.icone;
        const chegada = TEMPOS.chegadas[indice] ?? 0;
        return (
          <g key={etapa.titulo}>
            <circle
              cx={x}
              cy={y}
              r={RAIO_DA_ETAPA}
              className="fill-card stroke-marca/40"
              strokeWidth={1.5}
            />
            <circle cx={x} cy={y} r={RAIO_DA_ETAPA - 6} className="fill-marca/10" />
            {/* Pulso quando o ponto chega: mesmo ciclo do percurso, atrasado até a chegada. */}
            <circle
              cx={x}
              cy={y}
              r={RAIO_DA_ETAPA}
              className="origin-center fill-none stroke-marca-destaque opacity-0 [transform-box:fill-box] motion-safe:animate-destaque-da-etapa"
              strokeWidth={3}
              style={{
                animationDuration: `${DURACAO_DO_PERCURSO_EM_SEGUNDOS}s`,
                animationDelay: `${(chegada * DURACAO_DO_PERCURSO_EM_SEGUNDOS).toFixed(2)}s`,
              }}
            />
            <Icone
              x={x - TAMANHO_DO_ICONE / 2}
              y={y - TAMANHO_DO_ICONE / 2}
              width={TAMANHO_DO_ICONE}
              height={TAMANHO_DO_ICONE}
              strokeWidth={1.8}
              className="text-marca"
              aria-hidden="true"
            />
            <circle
              cx={x + RAIO_DA_ETAPA * 0.72}
              cy={y - RAIO_DA_ETAPA * 0.72}
              r={8}
              className="fill-marca-escura"
            />
            <text
              x={x + RAIO_DA_ETAPA * 0.72}
              y={y - RAIO_DA_ETAPA * 0.72}
              dy="0.35em"
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              className="fill-primary-foreground tabular-nums"
            >
              {indice + 1}
            </text>
            <text
              x={x}
              y={y + RAIO_DA_ETAPA + 16}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              className="fill-foreground"
            >
              {etapa.titulo}
            </text>
            <text
              x={x}
              y={y + RAIO_DA_ETAPA + 29}
              textAnchor="middle"
              fontSize={9.5}
              className="fill-muted-foreground"
            >
              {etapa.descricao}
            </text>
          </g>
        );
      })}

      {/* Ponto que percorre o fluxo (some com "reduzir movimento"). */}
      <g className="motion-reduce:hidden">
        <circle r={10} className="fill-marca-destaque/30" />
        <circle r={5.5} className="fill-marca-destaque stroke-marca-escura" strokeWidth={1.5} />
        <animateMotion
          path={CAMINHO}
          dur={`${DURACAO_DO_PERCURSO_EM_SEGUNDOS}s`}
          repeatCount="indefinite"
          calcMode="linear"
          keyPoints={TEMPOS.pontos.join(";")}
          keyTimes={TEMPOS.tempos.join(";")}
        />
      </g>
    </svg>
  );
}
