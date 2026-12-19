import type { ReactNode } from "react";

import type { AreaDoPortal } from "@/dominio/portal";

/**
 * Ilustrações planas dos cards do portal. Só tokens da marca (fill-marca,
 * fill-marca-escura, fill-marca-destaque, fill-card), então acompanham o tema.
 */

function Moldura({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true" className="h-full w-full" role="presentation">
      <circle cx="80" cy="62" r="50" className="fill-marca/10" />
      <circle cx="132" cy="22" r="6" className="fill-marca-destaque/70" />
      <circle cx="24" cy="98" r="4" className="fill-marca/30" />
      {children}
    </svg>
  );
}

function Planejamento() {
  return (
    <Moldura>
      {/* prancheta */}
      <rect x="46" y="22" width="56" height="74" rx="6" className="fill-marca-escura" />
      <rect x="51" y="30" width="46" height="62" rx="3" className="fill-card" />
      <rect x="64" y="17" width="20" height="10" rx="3" className="fill-marca" />
      {[42, 56, 70].map((y, posicao) => (
        <g key={y}>
          <rect
            x="57"
            y={y - 4}
            width="8"
            height="8"
            rx="2"
            className={posicao < 2 ? "fill-marca" : "fill-marca/25"}
          />
          {posicao < 2 && (
            <path
              d={`M58.5 ${y} l2 2 l3.5 -4`}
              className="fill-none stroke-card"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="69"
            y={y - 2}
            width={posicao === 1 ? 16 : 22}
            height="4"
            rx="2"
            className="fill-marca/30"
          />
        </g>
      ))}
      {/* calendário */}
      <rect x="96" y="58" width="34" height="32" rx="5" className="fill-marca" />
      <rect x="96" y="58" width="34" height="9" rx="4" className="fill-marca-escura" />
      {[0, 1, 2].map((coluna) =>
        [0, 1].map((linha) => (
          <rect
            key={`${coluna}-${linha}`}
            x={101 + coluna * 9}
            y={71 + linha * 8}
            width="6"
            height="5"
            rx="1.5"
            className={coluna === 2 && linha === 1 ? "fill-marca-destaque" : "fill-card/80"}
          />
        )),
      )}
    </Moldura>
  );
}

function Operacao() {
  return (
    <Moldura>
      {/* caixas */}
      <rect x="30" y="44" width="22" height="20" rx="2" className="fill-marca-destaque" />
      <rect x="52" y="36" width="26" height="28" rx="2" className="fill-marca/60" />
      <rect x="40" y="26" width="18" height="18" rx="2" className="fill-marca/40" />
      <rect x="62" y="36" width="6" height="28" className="fill-card/40" />
      {/* caminhão */}
      <rect x="26" y="64" width="72" height="24" rx="4" className="fill-marca-escura" />
      <path d="M98 70 h18 l12 12 v6 h-30 z" className="fill-marca" />
      <path d="M102 73 h12 l7 8 h-19 z" className="fill-card/85" />
      <circle cx="46" cy="90" r="9" className="fill-marca-escura" />
      <circle cx="46" cy="90" r="4" className="fill-card" />
      <circle cx="112" cy="90" r="9" className="fill-marca-escura" />
      <circle cx="112" cy="90" r="4" className="fill-card" />
      <rect x="10" y="72" width="12" height="3" rx="1.5" className="fill-marca/40" />
      <rect x="4" y="80" width="18" height="3" rx="1.5" className="fill-marca/30" />
    </Moldura>
  );
}

function Comercial() {
  return (
    <Moldura>
      {/* sacola */}
      <path
        d="M62 38 a18 18 0 0 1 36 0"
        className="fill-none stroke-marca-escura"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M48 40 h64 l-5 54 a6 6 0 0 1 -6 5 h-42 a6 6 0 0 1 -6 -5 z" className="fill-marca" />
      <path d="M48 40 h64 l-1 10 h-62 z" className="fill-marca-escura/60" />
      {/* etiqueta */}
      <path d="M96 58 h22 l10 10 -10 10 h-22 z" className="fill-marca-destaque" />
      <circle cx="102" cy="68" r="2.5" className="fill-marca-escura" />
      {/* gráfico subindo */}
      <path
        d="M60 86 l10 -10 8 6 12 -14"
        className="fill-none stroke-card"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* moedas */}
      <ellipse cx="34" cy="92" rx="11" ry="4" className="fill-marca-destaque" />
      <ellipse cx="34" cy="86" rx="11" ry="4" className="fill-marca-destaque/80" />
      <ellipse cx="34" cy="80" rx="11" ry="4" className="fill-marca-destaque/60" />
    </Moldura>
  );
}

function Relatorios() {
  return (
    <Moldura>
      {/* documento saindo do envelope */}
      <rect
        x="52"
        y="18"
        width="50"
        height="60"
        rx="4"
        className="fill-card stroke-marca/40"
        strokeWidth="1.5"
      />
      <rect x="59" y="26" width="24" height="4" rx="2" className="fill-marca-escura/70" />
      {[
        [60, 14],
        [70, 24],
        [80, 18],
        [90, 30],
      ].map(([x, altura]) => (
        <rect
          key={x}
          x={x}
          y={66 - altura!}
          width="6"
          height={altura}
          rx="1.5"
          className={x === 90 ? "fill-marca-destaque" : "fill-marca"}
        />
      ))}
      {/* envelope */}
      <path
        d="M36 58 h82 v38 a4 4 0 0 1 -4 4 h-74 a4 4 0 0 1 -4 -4 z"
        className="fill-marca-escura"
      />
      <path
        d="M36 58 l41 26 41 -26"
        className="fill-none stroke-marca"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* clipe do anexo */}
      <rect x="112" y="40" width="20" height="24" rx="3" className="fill-marca" />
      <path
        d="M117 48 h10 M117 53 h10 M117 58 h6"
        className="stroke-card"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Moldura>
  );
}

function Administracao() {
  const dentes = Array.from({ length: 8 }, (_, posicao) => posicao * 45);
  return (
    <Moldura>
      {/* engrenagem */}
      <g transform="translate(64 58)">
        {dentes.map((angulo) => (
          <rect
            key={angulo}
            x="-6"
            y="-34"
            width="12"
            height="14"
            rx="3"
            transform={`rotate(${angulo})`}
            className="fill-marca-escura"
          />
        ))}
        <circle r="25" className="fill-marca-escura" />
        <circle r="11" className="fill-marca/40" />
      </g>
      {/* escudo */}
      <path
        d="M108 44 l20 7 v15 c0 13 -9 21 -20 25 c-11 -4 -20 -12 -20 -25 v-15 z"
        className="fill-marca"
      />
      <path
        d="M100 67 l6 6 11 -12"
        className="fill-none stroke-marca-destaque"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Moldura>
  );
}

function Dashboard() {
  return (
    <Moldura>
      {/* monitor */}
      <rect x="26" y="24" width="108" height="66" rx="6" className="fill-marca-escura" />
      <rect x="32" y="30" width="96" height="54" rx="3" className="fill-card" />
      <rect x="72" y="90" width="16" height="8" className="fill-marca-escura" />
      <rect x="60" y="97" width="40" height="5" rx="2.5" className="fill-marca-escura" />
      {/* barras */}
      {[
        [40, 16],
        [50, 26],
        [60, 20],
        [70, 34],
      ].map(([x, altura]) => (
        <rect
          key={x}
          x={x}
          y={76 - altura!}
          width="7"
          height={altura}
          rx="1.5"
          className={x === 70 ? "fill-marca-destaque" : "fill-marca"}
        />
      ))}
      {/* rosca */}
      <circle cx="104" cy="56" r="15" className="fill-none stroke-marca/25" strokeWidth="7" />
      <circle
        cx="104"
        cy="56"
        r="15"
        className="fill-none stroke-marca"
        strokeWidth="7"
        strokeDasharray="62 100"
        transform="rotate(-90 104 56)"
      />
      <rect x="38" y="36" width="26" height="4" rx="2" className="fill-marca-escura/60" />
    </Moldura>
  );
}

const ILUSTRACOES_DO_PORTAL: Record<AreaDoPortal, () => ReactNode> = {
  planejamento: Planejamento,
  operacao: Operacao,
  comercial: Comercial,
  relatorios: Relatorios,
  admin: Administracao,
  dashboard: Dashboard,
};

export function IlustracaoDoPortal({ area }: { area: AreaDoPortal }) {
  const Ilustracao = ILUSTRACOES_DO_PORTAL[area];
  return <Ilustracao />;
}
