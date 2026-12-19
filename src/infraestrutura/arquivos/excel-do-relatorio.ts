import { formatarNomeDoCd } from "@/dominio/administracao";
import { descreverFiltroDeCds, descreverPeriodoDoRelatorio } from "@/dominio/email-do-relatorio";
import { formatarData, formatarDataHora } from "@/dominio/formatos";
import {
  DESCRICAO_DO_BLOCO,
  type DadosGeradosDoRelatorio,
  type LinhaDoRelatorio,
  type ResumoEmNumeros,
} from "@/dominio/relatorio";
import {
  APARENCIA_DO_STATUS_DA_SOLICITACAO,
  STATUS_DA_SOLICITACAO,
  nomearStatusDaLinha,
} from "@/dominio/status";

/**
 * Excel anexo do relatório (0013): uma aba por bloco, uma linha por produto
 * (linha da solicitação). A montagem é pura (testável); a gravação usa o
 * exceljs, carregado só aqui, no servidor.
 */

export type FormatoDaColuna = "texto" | "inteiro" | "moeda";
export type ValorDaCelula = string | number | null;

export interface ColunaDaPlanilha {
  titulo: string;
  largura: number;
  formato: FormatoDaColuna;
}

export interface PlanilhaDoRelatorio {
  nome: string;
  colunas: ColunaDaPlanilha[];
  linhas: ValorDaCelula[][];
}

const FORMATO_DO_EXCEL: Record<FormatoDaColuna, string | undefined> = {
  texto: undefined,
  inteiro: "#,##0",
  moeda: '"R$" #,##0.00',
};

/** Verde da marca (style.md), em ARGB como o exceljs pede. */
const COR_DO_CABECALHO = "FF386B3D";
const COR_DO_TEXTO_DO_CABECALHO = "FFFFFFFF";
const LINHA_DO_CABECALHO = 1;
const LARGURA_DO_ROTULO_DO_RESUMO = 34;
const LARGURA_DO_VALOR_DO_RESUMO = 60;

function nomearStatusDaSolicitacao(status: string): string {
  const conhecido = STATUS_DA_SOLICITACAO.find((item) => item === status);
  return conhecido ? APARENCIA_DO_STATUS_DA_SOLICITACAO[conhecido].rotulo : status;
}

const COLUNAS_DAS_LINHAS: (ColunaDaPlanilha & {
  valor: (linha: LinhaDoRelatorio) => ValorDaCelula;
})[] = [
  {
    titulo: "Solicitação",
    largura: 15,
    formato: "texto",
    valor: (linha) => linha.solicitacao_numero,
  },
  { titulo: "Título", largura: 30, formato: "texto", valor: (linha) => linha.solicitacao_titulo },
  {
    titulo: "Solicitante",
    largura: 22,
    formato: "texto",
    valor: (linha) => linha.solicitante_nome,
  },
  {
    titulo: "Status da solicitação",
    largura: 18,
    formato: "texto",
    valor: (linha) => nomearStatusDaSolicitacao(linha.solicitacao_status),
  },
  { titulo: "Linha", largura: 7, formato: "inteiro", valor: (linha) => linha.linha },
  { titulo: "Produto", largura: 12, formato: "texto", valor: (linha) => linha.produto_codigo },
  { titulo: "Descrição", largura: 40, formato: "texto", valor: (linha) => linha.produto_descricao },
  {
    titulo: "Laboratório",
    largura: 22,
    formato: "texto",
    valor: (linha) => linha.produto_laboratorio ?? null,
  },
  {
    titulo: "Tributação",
    largura: 14,
    formato: "texto",
    valor: (linha) => linha.produto_tributacao ?? null,
  },
  {
    titulo: "Origem",
    largura: 22,
    formato: "texto",
    valor: (linha) => formatarNomeDoCd({ codigo: linha.origem_codigo, nome: linha.origem_nome }),
  },
  {
    titulo: "Destino",
    largura: 22,
    formato: "texto",
    valor: (linha) => formatarNomeDoCd({ codigo: linha.destino_codigo, nome: linha.destino_nome }),
  },
  {
    titulo: "Qtd. solicitada",
    largura: 14,
    formato: "inteiro",
    valor: (linha) => linha.quantidade_solicitada,
  },
  {
    titulo: "Qtd. executada",
    largura: 14,
    formato: "inteiro",
    valor: (linha) => linha.quantidade_executada ?? null,
  },
  {
    titulo: "CMV unitário",
    largura: 14,
    formato: "moeda",
    valor: (linha) => linha.cmv_unitario ?? null,
  },
  { titulo: "Valor", largura: 14, formato: "moeda", valor: (linha) => linha.valor ?? null },
  {
    titulo: "Valor executado",
    largura: 15,
    formato: "moeda",
    valor: (linha) => linha.valor_executado ?? null,
  },
  {
    titulo: "Status da linha",
    largura: 17,
    formato: "texto",
    valor: (linha) => nomearStatusDaLinha(linha.status) ?? linha.status,
  },
  { titulo: "Motivo", largura: 28, formato: "texto", valor: (linha) => linha.motivo ?? null },
  {
    titulo: "Executado em",
    largura: 13,
    formato: "texto",
    valor: (linha) => (linha.executado_em ? formatarData(linha.executado_em) : null),
  },
  { titulo: "Lote", largura: 16, formato: "texto", valor: (linha) => linha.lote_numero ?? null },
];

function montarPlanilhaDeLinhas(
  nome: string,
  linhas: readonly LinhaDoRelatorio[],
): PlanilhaDoRelatorio {
  return {
    nome,
    colunas: COLUNAS_DAS_LINHAS.map(({ titulo, largura, formato }) => ({
      titulo,
      largura,
      formato,
    })),
    linhas: linhas.map((linha) => COLUNAS_DAS_LINHAS.map((coluna) => coluna.valor(linha))),
  };
}

function montarLinhasDoResumoEmNumeros(resumo: ResumoEmNumeros): ValorDaCelula[][] {
  return [
    ["Solicitações em aberto", resumo.solicitacoes_em_aberto],
    ["Linhas pendentes", resumo.linhas_pendentes],
    ["Valor pendente (R$)", resumo.valor_pendente],
    ["Lotes abertos", resumo.lotes_abertos],
    ["Lotes em conferência", resumo.lotes_em_conferencia],
    ["Enviadas no período", resumo.solicitacoes_enviadas_no_periodo],
    ["Linhas processadas no período", resumo.linhas_processadas_no_periodo],
    ["Valor transferido no período (R$)", resumo.valor_transferido_no_periodo],
    [
      "Mais antiga em aberto",
      resumo.mais_antiga
        ? `${resumo.mais_antiga.numero ?? "—"} (${resumo.mais_antiga.dias_em_aberto} dias)`
        : null,
    ],
  ];
}

/** Abas do Excel, na ordem dos blocos. A primeira é sempre o resumo do envio. */
export function montarPlanilhasDoRelatorio(dados: DadosGeradosDoRelatorio): PlanilhaDoRelatorio[] {
  const cabecalhoDoResumo: ValorDaCelula[][] = [
    ["Relatório", dados.nome],
    ["Período", descreverPeriodoDoRelatorio(dados)],
    ["CDs", descreverFiltroDeCds(dados)],
    ["Gerado em", formatarDataHora(dados.gerado_em)],
  ];
  const resumoEmNumeros = dados.blocos.find((bloco) => bloco.tipo === "resumo_em_numeros");
  const resumo: PlanilhaDoRelatorio = {
    nome: DESCRICAO_DO_BLOCO.resumo_em_numeros.abaDoExcel,
    colunas: [
      { titulo: "Item", largura: LARGURA_DO_ROTULO_DO_RESUMO, formato: "texto" },
      { titulo: "Valor", largura: LARGURA_DO_VALOR_DO_RESUMO, formato: "texto" },
    ],
    linhas: [
      ...cabecalhoDoResumo,
      ...(resumoEmNumeros?.tipo === "resumo_em_numeros"
        ? [[null, null], ...montarLinhasDoResumoEmNumeros(resumoEmNumeros)]
        : []),
    ],
  };

  const planilhas = [resumo];
  for (const bloco of dados.blocos) {
    const nome = DESCRICAO_DO_BLOCO[bloco.tipo].abaDoExcel;
    if (bloco.tipo === "resumo_em_numeros") continue;
    if (bloco.tipo === "lotes_abertos") {
      planilhas.push({
        nome,
        colunas: [
          { titulo: "Lote", largura: 16, formato: "texto" },
          { titulo: "Status", largura: 16, formato: "texto" },
          { titulo: "Origem", largura: 22, formato: "texto" },
          { titulo: "Destino", largura: 22, formato: "texto" },
          { titulo: "Linhas", largura: 9, formato: "inteiro" },
          { titulo: "Com resultado", largura: 14, formato: "inteiro" },
          { titulo: "Valor", largura: 14, formato: "moeda" },
          { titulo: "Criado em", largura: 17, formato: "texto" },
        ],
        linhas: bloco.lotes.map((lote) => [
          lote.numero,
          lote.status === "importado" ? "Em conferência" : "Aberto",
          formatarNomeDoCd({ codigo: lote.origem_codigo, nome: lote.origem_nome }),
          formatarNomeDoCd({ codigo: lote.destino_codigo, nome: lote.destino_nome }),
          lote.linhas,
          lote.linhas_com_resultado,
          lote.valor,
          formatarDataHora(lote.criado_em),
        ]),
      });
      planilhas.push(montarPlanilhaDeLinhas(`${nome} (linhas)`, bloco.linhas));
      continue;
    }
    planilhas.push(montarPlanilhaDeLinhas(nome, bloco.linhas));
  }
  return planilhas;
}

function calcularEstiloDaColuna(formato: FormatoDaColuna): { numFmt?: string } {
  const numFmt = FORMATO_DO_EXCEL[formato];
  return numFmt ? { numFmt } : {};
}

/** Grava as abas com o exceljs (import dinâmico: fora do bundle de quem não usa). */
export async function gerarExcelDoRelatorio(dados: DadosGeradosDoRelatorio): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const pasta = new ExcelJS.Workbook();
  pasta.created = new Date(dados.gerado_em);

  for (const definicao of montarPlanilhasDoRelatorio(dados)) {
    const planilha = pasta.addWorksheet(definicao.nome, {
      views: [{ state: "frozen", ySplit: LINHA_DO_CABECALHO }],
    });
    planilha.columns = definicao.colunas.map((coluna) => ({
      header: coluna.titulo,
      width: coluna.largura,
      style: calcularEstiloDaColuna(coluna.formato),
    }));
    const cabecalho = planilha.getRow(LINHA_DO_CABECALHO);
    cabecalho.font = { bold: true, color: { argb: COR_DO_TEXTO_DO_CABECALHO } };
    cabecalho.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR_DO_CABECALHO } };
    planilha.addRows(definicao.linhas);
    if (definicao.linhas.length > 0) {
      planilha.autoFilter = {
        from: { row: LINHA_DO_CABECALHO, column: 1 },
        to: { row: LINHA_DO_CABECALHO, column: definicao.colunas.length },
      };
    }
  }

  return pasta.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

const TAMANHO_DO_PEDACO_DO_BASE64 = 0x8000;

/** ArrayBuffer → base64 sem Buffer (o servidor roda num Worker). */
export function converterEmBase64(conteudo: ArrayBuffer): string {
  const bytes = new Uint8Array(conteudo);
  let binario = "";
  for (let inicio = 0; inicio < bytes.length; inicio += TAMANHO_DO_PEDACO_DO_BASE64) {
    binario += String.fromCharCode(...bytes.subarray(inicio, inicio + TAMANHO_DO_PEDACO_DO_BASE64));
  }
  return btoa(binario);
}
