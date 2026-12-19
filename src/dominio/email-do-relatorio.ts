import { formatarNomeDoCd } from "./administracao";
import { LINHAS_POR_BLOCO_NO_EMAIL } from "./constantes";
import type { MensagemDeEmail } from "./email";
import {
  calcularNivelDeAlertaDosDias,
  formatarDataHora,
  formatarDias,
  formatarMoedaSemCentavos,
  formatarNumero,
} from "./formatos";
import {
  DESCRICAO_DO_BLOCO,
  montarNomeDoExcelDoRelatorio,
  type BlocoDeSolicitacoes,
  type BlocoDoRelatorio,
  type DadosGeradosDoRelatorio,
  type LinhaDoRelatorio,
  type LoteDoRelatorio,
  type ResumoEmNumeros,
  type SolicitacaoDoRelatorio,
} from "./relatorio";
import {
  APARENCIA_DO_STATUS_DA_SOLICITACAO,
  STATUS_DA_SOLICITACAO,
  nomearStatusDaLinha,
  type TomDoStatus,
} from "./status";
import {
  AVISO_DE_EMAIL_AUTOMATICO,
  COR_DO_TOM_NO_EMAIL,
  CORES_DO_EMAIL,
  ENDERECO_DA_FONTE_DO_EMAIL,
  escaparHtml,
  FONTE_DO_EMAIL,
  montarBotaoDoEmail,
  montarEnderecoNoAplicativo,
  montarSeloDoEmail,
  NOME_DO_SISTEMA,
} from "./visual-do-email";

/**
 * E-mail do relatório (0013): cabeçalho verde, cards de números e uma seção
 * por bloco, na ordem escolhida pelo admin. Cada bloco mostra até
 * LINHAS_POR_BLOCO_NO_EMAIL linhas; o Excel anexo traz tudo, por produto.
 * HTML de e-mail: tabelas e estilo inline (Outlook não entende flex nem grid).
 */

const COR_DO_ALERTA_DOS_DIAS = {
  normal: CORES_DO_EMAIL.texto,
  ambar: COR_DO_TOM_NO_EMAIL.andamento,
  vermelho: COR_DO_TOM_NO_EMAIL.falha,
} as const;

const ESTILO_DA_CELULA = `padding:9px 8px;border-bottom:1px solid ${CORES_DO_EMAIL.borda};font-size:13px;vertical-align:middle;`;
const ESTILO_DO_CABECALHO = `padding:8px;border-bottom:2px solid ${CORES_DO_EMAIL.borda};font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:${CORES_DO_EMAIL.textoSecundario};font-weight:600;text-align:left;`;
const ESTILO_DO_NUMERO = "text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;";

interface Coluna<Item> {
  titulo: string;
  ehNumero?: boolean;
  celula: (item: Item) => string;
}

function montarTabela<Item>(colunas: Coluna<Item>[], itens: readonly Item[]): string {
  const cabecalho = colunas
    .map(
      (coluna) =>
        `<th style="${ESTILO_DO_CABECALHO}${coluna.ehNumero ? "text-align:right;" : ""}">${escaparHtml(coluna.titulo)}</th>`,
    )
    .join("");
  const corpo = itens
    .map(
      (item) =>
        `<tr>${colunas
          .map(
            (coluna) =>
              `<td style="${ESTILO_DA_CELULA}${coluna.ehNumero ? ESTILO_DO_NUMERO : ""}">${coluna.celula(item)}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
<thead><tr>${cabecalho}</tr></thead><tbody>${corpo}</tbody></table>`;
}

function montarAvisoDeLimite(total: number): string {
  if (total <= LINHAS_POR_BLOCO_NO_EMAIL) return "";
  const restantes = total - LINHAS_POR_BLOCO_NO_EMAIL;
  return `<p style="margin:10px 0 0;font-size:12px;color:${CORES_DO_EMAIL.textoSecundario};">+ ${formatarNumero(restantes)} no Excel anexo.</p>`;
}

function montarEstadoVazio(): string {
  return `<p style="margin:0;padding:16px;border:1px dashed ${CORES_DO_EMAIL.borda};border-radius:8px;text-align:center;font-size:13px;color:${CORES_DO_EMAIL.textoSecundario};">Nada para mostrar neste período.</p>`;
}

function montarSecao(titulo: string, quantidade: number | null, conteudo: string): string {
  const contador =
    quantidade === null
      ? ""
      : ` <span style="display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:${CORES_DO_EMAIL.marcaClara};color:${CORES_DO_EMAIL.marca};font-size:12px;font-weight:600;vertical-align:middle;">${formatarNumero(quantidade)}</span>`;
  return `<tr><td style="padding:24px 28px 0;">
<h2 style="margin:0 0 12px;padding-left:10px;border-left:4px solid ${CORES_DO_EMAIL.marca};font-size:16px;line-height:1.3;color:${CORES_DO_EMAIL.texto};">${escaparHtml(titulo)}${contador}</h2>
${conteudo}
</td></tr>`;
}

// ------------------------------------------------------------------ células

function montarCelulaDaSolicitacao(solicitacao: SolicitacaoDoRelatorio): string {
  return `<strong style="white-space:nowrap;">${escaparHtml(solicitacao.numero ?? "—")}</strong><br><span style="color:${CORES_DO_EMAIL.textoSecundario};font-size:12px;">${escaparHtml(solicitacao.titulo)}</span>`;
}

function montarSeloDaSolicitacao(status: string): string {
  const conhecido = STATUS_DA_SOLICITACAO.find((item) => item === status);
  if (!conhecido) return escaparHtml(status);
  const aparencia = APARENCIA_DO_STATUS_DA_SOLICITACAO[conhecido];
  return montarSeloDoEmail(aparencia.rotulo, aparencia.tom);
}

function montarCelulaDosDias(dias: number | null | undefined): string {
  if (dias === null || dias === undefined) return "—";
  const cor = COR_DO_ALERTA_DOS_DIAS[calcularNivelDeAlertaDosDias(dias)];
  return `<span style="color:${cor};font-weight:600;">${escaparHtml(formatarDias(dias))}</span>`;
}

function montarRota(
  origemCodigo: string,
  origemNome: string,
  destinoCodigo: string,
  destinoNome: string,
): string {
  return `${escaparHtml(formatarNomeDoCd({ codigo: origemCodigo, nome: origemNome }))} → ${escaparHtml(formatarNomeDoCd({ codigo: destinoCodigo, nome: destinoNome }))}`;
}

interface SegmentoDaBarra {
  quantidade: number;
  tom: TomDoStatus;
}

/** Barra empilhada em tabela (funciona no Outlook). */
function montarBarra(segmentos: SegmentoDaBarra[]): string {
  const total = segmentos.reduce((soma, segmento) => soma + segmento.quantidade, 0);
  if (total === 0) return "";
  const celulas = segmentos
    .filter((segmento) => segmento.quantidade > 0)
    .map(
      (segmento) =>
        `<td width="${((segmento.quantidade / total) * 100).toFixed(1)}%" style="height:8px;line-height:8px;font-size:0;background:${COR_DO_TOM_NO_EMAIL[segmento.tom]};">&nbsp;</td>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;min-width:96px;border-collapse:collapse;border-radius:4px;overflow:hidden;"><tr>${celulas}</tr></table>`;
}

function contarFinalizadas(solicitacao: SolicitacaoDoRelatorio): number {
  return solicitacao.transferidas + solicitacao.parciais + solicitacao.nao_realizadas;
}

// ------------------------------------------------------------------ blocos

interface Card {
  rotulo: string;
  valor: string;
  detalhe?: string | undefined;
}

function montarCardsDoResumo(resumo: ResumoEmNumeros): Card[] {
  return [
    { rotulo: "Solicitações em aberto", valor: formatarNumero(resumo.solicitacoes_em_aberto) },
    {
      rotulo: "Linhas pendentes",
      valor: formatarNumero(resumo.linhas_pendentes),
      detalhe: formatarMoedaSemCentavos(resumo.valor_pendente),
    },
    {
      rotulo: "Lotes abertos",
      valor: formatarNumero(resumo.lotes_abertos),
      detalhe: `${formatarNumero(resumo.lotes_em_conferencia)} em conferência`,
    },
    {
      rotulo: "Mais antiga",
      valor: resumo.mais_antiga ? formatarDias(resumo.mais_antiga.dias_em_aberto) : "—",
      detalhe: resumo.mais_antiga?.numero ?? undefined,
    },
    {
      rotulo: "Enviadas no período",
      valor: formatarNumero(resumo.solicitacoes_enviadas_no_periodo),
    },
    {
      rotulo: "Linhas processadas",
      valor: formatarNumero(resumo.linhas_processadas_no_periodo),
    },
    {
      rotulo: "Valor transferido",
      valor: formatarMoedaSemCentavos(resumo.valor_transferido_no_periodo),
    },
  ];
}

const CARDS_POR_LINHA = 4;

function montarResumo(resumo: ResumoEmNumeros): string {
  const cards = montarCardsDoResumo(resumo);
  const linhas: string[] = [];
  for (let inicio = 0; inicio < cards.length; inicio += CARDS_POR_LINHA) {
    const celulas = cards
      .slice(inicio, inicio + CARDS_POR_LINHA)
      .map(
        (card) => `<td width="25%" style="padding:4px;vertical-align:top;">
<div style="background:${CORES_DO_EMAIL.marcaClara};border-radius:10px;padding:12px;">
<div style="font-size:11px;color:${CORES_DO_EMAIL.textoSecundario};">${escaparHtml(card.rotulo)}</div>
<div style="font-size:20px;font-weight:700;color:${CORES_DO_EMAIL.marcaEscura};margin-top:4px;font-variant-numeric:tabular-nums;">${escaparHtml(card.valor)}</div>
${card.detalhe ? `<div style="font-size:11px;color:${CORES_DO_EMAIL.textoSecundario};margin-top:2px;">${escaparHtml(card.detalhe)}</div>` : ""}
</div></td>`,
      )
      .join("");
    linhas.push(`<tr>${celulas}</tr>`);
  }
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:0 -4px;">${linhas.join("")}</table>`;
}

const COLUNAS_DAS_SOLICITACOES: Coluna<SolicitacaoDoRelatorio>[] = [
  { titulo: "Solicitação", celula: montarCelulaDaSolicitacao },
  { titulo: "Solicitante", celula: (item) => escaparHtml(item.solicitante) },
  { titulo: "Status", celula: (item) => montarSeloDaSolicitacao(item.status) },
  { titulo: "Linhas", ehNumero: true, celula: (item) => formatarNumero(item.linhas) },
  { titulo: "Valor", ehNumero: true, celula: (item) => formatarMoedaSemCentavos(item.valor) },
  {
    titulo: "Em aberto",
    ehNumero: true,
    celula: (item) => montarCelulaDosDias(item.dias_em_aberto),
  },
];

const COLUNAS_DO_STATUS_NA_FILA: Coluna<SolicitacaoDoRelatorio>[] = [
  { titulo: "Solicitação", celula: montarCelulaDaSolicitacao },
  {
    titulo: "Andamento",
    celula: (item) =>
      `${montarBarra([
        { quantidade: contarFinalizadas(item), tom: "sucesso" },
        { quantidade: item.em_lote, tom: "andamento" },
        { quantidade: item.pendentes, tom: "neutro" },
      ])}<div style="font-size:11px;color:${CORES_DO_EMAIL.textoSecundario};margin-top:4px;">${formatarNumero(contarFinalizadas(item))} de ${formatarNumero(item.linhas)} finalizadas</div>`,
  },
  { titulo: "Pendentes", ehNumero: true, celula: (item) => formatarNumero(item.pendentes) },
  { titulo: "Em lote", ehNumero: true, celula: (item) => formatarNumero(item.em_lote) },
  {
    titulo: "Em aberto",
    ehNumero: true,
    celula: (item) => montarCelulaDosDias(item.dias_em_aberto),
  },
];

const COLUNAS_DAS_PROCESSADAS: Coluna<SolicitacaoDoRelatorio>[] = [
  { titulo: "Solicitação", celula: montarCelulaDaSolicitacao },
  { titulo: "Transferidas", ehNumero: true, celula: (item) => formatarNumero(item.transferidas) },
  { titulo: "Parciais", ehNumero: true, celula: (item) => formatarNumero(item.parciais) },
  {
    titulo: "Não realizadas",
    ehNumero: true,
    celula: (item) =>
      item.nao_realizadas > 0
        ? `<span style="color:${COR_DO_TOM_NO_EMAIL.falha};font-weight:600;">${formatarNumero(item.nao_realizadas)}</span>`
        : "0",
  },
  {
    titulo: "Transferido",
    ehNumero: true,
    celula: (item) => formatarMoedaSemCentavos(item.valor_executado),
  },
];

function escolherColunasDoBloco(
  tipo: BlocoDeSolicitacoes["tipo"],
): Coluna<SolicitacaoDoRelatorio>[] {
  if (tipo === "status_na_fila") return COLUNAS_DO_STATUS_NA_FILA;
  if (tipo === "solicitacoes_processadas_no_periodo") return COLUNAS_DAS_PROCESSADAS;
  return COLUNAS_DAS_SOLICITACOES;
}

const ROTULO_DO_STATUS_DO_LOTE: Record<string, { rotulo: string; tom: TomDoStatus }> = {
  aberto: { rotulo: "Aberto", tom: "andamento" },
  importado: { rotulo: "Em conferência", tom: "conferencia" },
};

const COLUNAS_DOS_LOTES: Coluna<LoteDoRelatorio>[] = [
  {
    titulo: "Lote",
    celula: (lote) => `<strong style="white-space:nowrap;">${escaparHtml(lote.numero)}</strong>`,
  },
  {
    titulo: "Rota",
    celula: (lote) =>
      montarRota(lote.origem_codigo, lote.origem_nome, lote.destino_codigo, lote.destino_nome),
  },
  {
    titulo: "Status",
    celula: (lote) => {
      const aparencia = ROTULO_DO_STATUS_DO_LOTE[lote.status];
      return aparencia
        ? montarSeloDoEmail(aparencia.rotulo, aparencia.tom)
        : escaparHtml(lote.status);
    },
  },
  {
    titulo: "Com resultado",
    ehNumero: true,
    celula: (lote) =>
      `${formatarNumero(lote.linhas_com_resultado)} / ${formatarNumero(lote.linhas)}`,
  },
  { titulo: "Valor", ehNumero: true, celula: (lote) => formatarMoedaSemCentavos(lote.valor) },
];

const COLUNAS_DAS_NAO_REALIZADAS: Coluna<LinhaDoRelatorio>[] = [
  {
    titulo: "Solicitação",
    celula: (linha) =>
      `<strong style="white-space:nowrap;">${escaparHtml(linha.solicitacao_numero ?? "—")}</strong><span style="color:${CORES_DO_EMAIL.textoSecundario};"> · linha ${linha.linha}</span>`,
  },
  {
    titulo: "Produto",
    celula: (linha) =>
      `${escaparHtml(linha.produto_codigo)}<br><span style="color:${CORES_DO_EMAIL.textoSecundario};font-size:12px;">${escaparHtml(linha.produto_descricao ?? "")}</span>`,
  },
  {
    titulo: "Rota",
    celula: (linha) =>
      montarRota(linha.origem_codigo, linha.origem_nome, linha.destino_codigo, linha.destino_nome),
  },
  {
    titulo: "Qtd.",
    ehNumero: true,
    celula: (linha) => formatarNumero(linha.quantidade_solicitada),
  },
  { titulo: "Motivo", celula: (linha) => escaparHtml(linha.motivo ?? "—") },
];

function montarConteudoDoBloco(bloco: BlocoDoRelatorio): {
  quantidade: number | null;
  html: string;
} {
  switch (bloco.tipo) {
    case "resumo_em_numeros":
      return { quantidade: null, html: montarResumo(bloco) };
    case "lotes_abertos":
      return {
        quantidade: bloco.lotes.length,
        html:
          bloco.lotes.length === 0
            ? montarEstadoVazio()
            : montarTabela(COLUNAS_DOS_LOTES, bloco.lotes.slice(0, LINHAS_POR_BLOCO_NO_EMAIL)) +
              montarAvisoDeLimite(bloco.lotes.length),
      };
    case "linhas_nao_realizadas":
      return {
        quantidade: bloco.linhas.length,
        html:
          bloco.linhas.length === 0
            ? montarEstadoVazio()
            : montarTabela(
                COLUNAS_DAS_NAO_REALIZADAS,
                bloco.linhas.slice(0, LINHAS_POR_BLOCO_NO_EMAIL),
              ) + montarAvisoDeLimite(bloco.linhas.length),
      };
    default:
      return {
        quantidade: bloco.solicitacoes.length,
        html:
          bloco.solicitacoes.length === 0
            ? montarEstadoVazio()
            : montarTabela(
                escolherColunasDoBloco(bloco.tipo),
                bloco.solicitacoes.slice(0, LINHAS_POR_BLOCO_NO_EMAIL),
              ) + montarAvisoDeLimite(bloco.solicitacoes.length),
      };
  }
}

// ------------------------------------------------------------------ texto puro

function descreverBlocoEmTexto(bloco: BlocoDoRelatorio): string[] {
  const titulo = DESCRICAO_DO_BLOCO[bloco.tipo].titulo;
  if (bloco.tipo === "resumo_em_numeros") {
    return [
      titulo,
      ...montarCardsDoResumo(bloco).map(
        (card) => `- ${card.rotulo}: ${card.valor}${card.detalhe ? ` (${card.detalhe})` : ""}`,
      ),
    ];
  }
  if (bloco.tipo === "lotes_abertos") {
    return [
      `${titulo} (${bloco.lotes.length})`,
      ...bloco.lotes
        .slice(0, LINHAS_POR_BLOCO_NO_EMAIL)
        .map(
          (lote) =>
            `- ${lote.numero} | ${formatarNomeDoCd({ codigo: lote.origem_codigo, nome: lote.origem_nome })} → ${formatarNomeDoCd({ codigo: lote.destino_codigo, nome: lote.destino_nome })} | ${lote.linhas_com_resultado}/${lote.linhas} | ${formatarMoedaSemCentavos(lote.valor)}`,
        ),
    ];
  }
  if (bloco.tipo === "linhas_nao_realizadas") {
    return [
      `${titulo} (${bloco.linhas.length})`,
      ...bloco.linhas
        .slice(0, LINHAS_POR_BLOCO_NO_EMAIL)
        .map(
          (linha) =>
            `- ${linha.solicitacao_numero ?? "—"} linha ${linha.linha} | ${linha.produto_codigo} ${linha.produto_descricao ?? ""} | ${nomearStatusDaLinha(linha.status) ?? linha.status}: ${linha.motivo ?? "—"}`,
        ),
    ];
  }
  return [
    `${titulo} (${bloco.solicitacoes.length})`,
    ...bloco.solicitacoes
      .slice(0, LINHAS_POR_BLOCO_NO_EMAIL)
      .map(
        (solicitacao) =>
          `- ${solicitacao.numero ?? "—"} ${solicitacao.titulo} | ${solicitacao.solicitante} | ${formatarNumero(contarFinalizadas(solicitacao))}/${formatarNumero(solicitacao.linhas)} finalizadas | ${formatarMoedaSemCentavos(solicitacao.valor)}`,
      ),
  ];
}

// ------------------------------------------------------------------ mensagem

export function descreverPeriodoDoRelatorio(dados: DadosGeradosDoRelatorio): string {
  return `${formatarDataHora(dados.periodo.inicio)} até ${formatarDataHora(dados.periodo.fim)}`;
}

export function descreverFiltroDeCds(dados: DadosGeradosDoRelatorio): string {
  return dados.cds.length === 0
    ? "Todos os CDs"
    : dados.cds.map((cd) => formatarNomeDoCd(cd)).join(", ");
}

export function montarAssuntoDoRelatorio(dados: DadosGeradosDoRelatorio): string {
  const prefixo = dados.e_teste ? "[Teste] " : "";
  return `${prefixo}${dados.nome} · ${formatarDataHora(dados.periodo.fim)}`;
}

export function montarHtmlDoRelatorio(
  dados: DadosGeradosDoRelatorio,
  urlDoAplicativo: string,
): string {
  const assunto = montarAssuntoDoRelatorio(dados);
  const seloDeTeste = dados.e_teste
    ? `<span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:${CORES_DO_EMAIL.textoSobreMarca};color:${CORES_DO_EMAIL.marcaEscura};font-size:11px;font-weight:700;vertical-align:middle;">TESTE</span>`
    : "";
  const secoes = dados.blocos
    .map((bloco) => {
      const { quantidade, html } = montarConteudoDoBloco(bloco);
      return montarSecao(DESCRICAO_DO_BLOCO[bloco.tipo].titulo, quantidade, html);
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escaparHtml(assunto)}</title><link href="${ENDERECO_DA_FONTE_DO_EMAIL}" rel="stylesheet"></head>
<body style="margin:0;padding:24px 12px;background:${CORES_DO_EMAIL.fundo};font-family:${FONTE_DO_EMAIL};color:${CORES_DO_EMAIL.texto};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;margin:0 auto;background:${CORES_DO_EMAIL.card};border:1px solid ${CORES_DO_EMAIL.borda};border-radius:14px;overflow:hidden;border-collapse:separate;">
<tr><td style="background:${CORES_DO_EMAIL.marcaEscura};background-image:linear-gradient(135deg,${CORES_DO_EMAIL.marcaEscura},${CORES_DO_EMAIL.marca});color:${CORES_DO_EMAIL.textoSobreMarca};padding:28px;">
<div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">${escaparHtml(NOME_DO_SISTEMA)}</div>
<div style="font-size:24px;font-weight:700;margin-top:8px;line-height:1.25;">${escaparHtml(dados.nome)}${seloDeTeste}</div>
<div style="font-size:13px;margin-top:10px;opacity:0.92;">Período: ${escaparHtml(descreverPeriodoDoRelatorio(dados))}</div>
<div style="font-size:13px;margin-top:2px;opacity:0.92;">CDs: ${escaparHtml(descreverFiltroDeCds(dados))}</div>
</td></tr>
${secoes}
<tr><td style="padding:28px;">
<div style="background:${CORES_DO_EMAIL.fundo};border-radius:10px;padding:14px 16px;font-size:13px;color:${CORES_DO_EMAIL.textoSecundario};">O <strong style="color:${CORES_DO_EMAIL.texto};">Excel anexo</strong> traz todas as linhas dos blocos, uma por produto, com quantidades, CMV e valores.</div>
<p style="margin:20px 0 0;">${montarBotaoDoEmail("Abrir o painel", montarEnderecoNoAplicativo(urlDoAplicativo, "/painel"))}</p>
</td></tr>
</table>
<p style="max-width:720px;margin:12px auto 0;font-size:12px;color:${CORES_DO_EMAIL.textoSecundario};">Gerado em ${escaparHtml(formatarDataHora(dados.gerado_em))}. Relatório configurado em Relatórios. ${AVISO_DE_EMAIL_AUTOMATICO}</p>
</body></html>`;
}

export function montarTextoDoRelatorio(
  dados: DadosGeradosDoRelatorio,
  urlDoAplicativo: string,
): string {
  const partes = [
    montarAssuntoDoRelatorio(dados),
    `Período: ${descreverPeriodoDoRelatorio(dados)}`,
    `CDs: ${descreverFiltroDeCds(dados)}`,
  ];
  for (const bloco of dados.blocos) partes.push("", ...descreverBlocoEmTexto(bloco));
  partes.push(
    "",
    "O Excel anexo traz todas as linhas, uma por produto.",
    `Abrir o painel: ${montarEnderecoNoAplicativo(urlDoAplicativo, "/painel")}`,
    "",
    AVISO_DE_EMAIL_AUTOMATICO,
  );
  return partes.join("\n");
}

export function montarMensagemDoRelatorio(
  para: string[],
  dados: DadosGeradosDoRelatorio,
  urlDoAplicativo: string,
): MensagemDeEmail {
  return {
    para,
    assunto: montarAssuntoDoRelatorio(dados),
    html: montarHtmlDoRelatorio(dados, urlDoAplicativo),
    texto: montarTextoDoRelatorio(dados, urlDoAplicativo),
    anexos: [
      {
        tipo: "excel_do_relatorio",
        nomeDoArquivo: montarNomeDoExcelDoRelatorio(dados.nome, dados.gerado_em),
        dados,
      },
    ],
  };
}
