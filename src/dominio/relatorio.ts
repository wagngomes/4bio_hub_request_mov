import { z } from "zod";

import { calcularEmailEValido } from "./administracao";
import { EXTENSAO_DO_EXCEL, SOLICITACOES_MAIS_ANTIGAS_NO_RELATORIO } from "./constantes";
import { calcularDataNoFusoDoSistema } from "./formatos";

export { calcularDataNoFusoDoSistema };

/**
 * Relatórios por e-mail (0013). O admin escolhe os blocos e a ordem; o banco
 * monta os dados (calcular_dados_do_relatorio) e o servidor monta o e-mail e o
 * Excel anexo.
 */

/** Espelho de calcular_tipos_de_bloco_do_relatorio() (0013). */
export const TIPOS_DE_BLOCO = [
  "resumo_em_numeros",
  "solicitacoes_em_aberto",
  "solicitacoes_enviadas_no_periodo",
  "solicitacoes_processadas_no_periodo",
  "status_na_fila",
  "lotes_abertos",
  "linhas_nao_realizadas",
  "solicitacoes_mais_antigas",
] as const;
export type TipoDeBloco = (typeof TIPOS_DE_BLOCO)[number];

/** Nome do ícone; a interface traduz para o componente lucide. */
export type IconeDoBloco =
  | "numeros"
  | "abertas"
  | "enviadas"
  | "processadas"
  | "fila"
  | "lotes"
  | "nao-realizadas"
  | "antigas";

export interface DescricaoDoBloco {
  titulo: string;
  descricao: string;
  icone: IconeDoBloco;
  /** Nome da aba no Excel (até 31 caracteres, sem / \ ? * [ ]). */
  abaDoExcel: string;
}

export const DESCRICAO_DO_BLOCO: Record<TipoDeBloco, DescricaoDoBloco> = {
  resumo_em_numeros: {
    titulo: "Resumo em números",
    descricao: "Cards com pendentes, valor pendente, lotes, enviadas e processadas no período.",
    icone: "numeros",
    abaDoExcel: "Resumo",
  },
  solicitacoes_em_aberto: {
    titulo: "Solicitações em aberto",
    descricao: "Enviadas e em execução, com valor e dias em aberto.",
    icone: "abertas",
    abaDoExcel: "Em aberto",
  },
  solicitacoes_enviadas_no_periodo: {
    titulo: "Enviadas no período",
    descricao: "Solicitações enviadas desde o último relatório.",
    icone: "enviadas",
    abaDoExcel: "Enviadas no período",
  },
  solicitacoes_processadas_no_periodo: {
    titulo: "Processadas no período",
    descricao: "Linhas com resultado fechado desde o último relatório, por solicitação.",
    icone: "processadas",
    abaDoExcel: "Processadas no período",
  },
  status_na_fila: {
    titulo: "Status na fila da operação",
    descricao: "Andamento de cada solicitação em aberto: pendentes, em lote e finalizadas.",
    icone: "fila",
    abaDoExcel: "Status na fila",
  },
  lotes_abertos: {
    titulo: "Lotes abertos e em conferência",
    descricao: "Rota, valor e linhas com resultado de cada lote.",
    icone: "lotes",
    abaDoExcel: "Lotes abertos",
  },
  linhas_nao_realizadas: {
    titulo: "Linhas não realizadas",
    descricao: "Linhas não realizadas no período, com o motivo.",
    icone: "nao-realizadas",
    abaDoExcel: "Não realizadas",
  },
  solicitacoes_mais_antigas: {
    titulo: "Solicitações mais antigas",
    descricao: `As ${SOLICITACOES_MAIS_ANTIGAS_NO_RELATORIO} em aberto há mais tempo.`,
    icone: "antigas",
    abaDoExcel: "Mais antigas",
  },
};

/** Ordem sugerida para um relatório novo. */
export const BLOCOS_DO_RELATORIO_NOVO: readonly TipoDeBloco[] = [
  "resumo_em_numeros",
  "solicitacoes_enviadas_no_periodo",
  "solicitacoes_processadas_no_periodo",
  "status_na_fila",
];

export function calcularBlocosDisponiveis(escolhidos: readonly TipoDeBloco[]): TipoDeBloco[] {
  return TIPOS_DE_BLOCO.filter((tipo) => !escolhidos.includes(tipo));
}

/** Move o bloco da posição `de` para a posição `para` (drag-and-drop ou setas). */
export function moverBloco(
  blocos: readonly TipoDeBloco[],
  de: number,
  para: number,
): TipoDeBloco[] {
  const resultado = [...blocos];
  const [movido] = resultado.splice(de, 1);
  if (movido === undefined) return [...blocos];
  resultado.splice(Math.max(0, Math.min(para, resultado.length)), 0, movido);
  return resultado;
}

/** Acrescenta o bloco na posição (ou no fim), sem repetir. */
export function incluirBloco(
  blocos: readonly TipoDeBloco[],
  tipo: TipoDeBloco,
  posicao: number = blocos.length,
): TipoDeBloco[] {
  if (blocos.includes(tipo)) return [...blocos];
  const resultado = [...blocos];
  resultado.splice(Math.max(0, Math.min(posicao, resultado.length)), 0, tipo);
  return resultado;
}

// ------------------------------------------------------------------ agenda

/** 0 = domingo ... 6 = sábado, como extract(dow) do banco. */
export const DIAS_DA_SEMANA = [0, 1, 2, 3, 4, 5, 6] as const;
export type DiaDaSemana = (typeof DIAS_DA_SEMANA)[number];

export const ROTULO_CURTO_DO_DIA: Record<DiaDaSemana, string> = {
  0: "Dom",
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
};

/** Atalhos da tela. */
export const DIAS_UTEIS: readonly DiaDaSemana[] = [1, 2, 3, 4, 5];

/** Segunda primeiro (como no calendário brasileiro de trabalho). */
const ORDEM_DE_EXIBICAO_DOS_DIAS: readonly DiaDaSemana[] = [1, 2, 3, 4, 5, 6, 0];

export function ordenarDias(dias: readonly DiaDaSemana[]): DiaDaSemana[] {
  return ORDEM_DE_EXIBICAO_DOS_DIAS.filter((dia) => dias.includes(dia));
}

/** "Todos os dias às 07:00", "Dias úteis às 07:00", "Seg, Qua e Sex às 07:00". */
export function descreverAgenda(dias: readonly DiaDaSemana[], horario: string): string {
  const ordenados = ordenarDias(dias);
  let quando: string;
  if (ordenados.length === DIAS_DA_SEMANA.length) quando = "Todos os dias";
  else if (
    ordenados.length === DIAS_UTEIS.length &&
    DIAS_UTEIS.every((dia) => ordenados.includes(dia))
  ) {
    quando = "Dias úteis";
  } else {
    const rotulos = ordenados.map((dia) => ROTULO_CURTO_DO_DIA[dia]);
    quando =
      rotulos.length <= 1
        ? (rotulos[0] ?? "")
        : `${rotulos.slice(0, -1).join(", ")} e ${rotulos[rotulos.length - 1]}`;
  }
  return `${quando} às ${horario}`;
}

// ------------------------------------------------------------------ relatório

export interface Relatorio {
  id: string;
  nome: string;
  destinatarios: string[];
  diasDaSemana: DiaDaSemana[];
  /** "HH:MM", Brasília. */
  horario: string;
  blocos: TipoDeBloco[];
  /** Filtro de CDs (códigos); vazio = todos. */
  cds: string[];
  estaAtivo: boolean;
  ultimoEnvioEm: string | null;
}

/** O que o editor salva (id null = novo). */
export type DadosDoRelatorio = Omit<Relatorio, "id" | "ultimoEnvioEm"> & { id: string | null };

export const HORARIO_DO_RELATORIO_NOVO = "07:00";

export function criarRelatorioNovo(): DadosDoRelatorio {
  return {
    id: null,
    nome: "",
    destinatarios: [],
    diasDaSemana: [...DIAS_UTEIS],
    horario: HORARIO_DO_RELATORIO_NOVO,
    blocos: [...BLOCOS_DO_RELATORIO_NOVO],
    cds: [],
    estaAtivo: true,
  };
}

/** Mesmas regras de validar_relatorio (o banco revalida tudo). */
export const esquemaDoRelatorio = z.object({
  nome: z.string().trim().min(1, "Dê um nome ao relatório."),
  destinatarios: z
    .array(z.string())
    .min(1, "Informe pelo menos um destinatário.")
    .refine((emails) => emails.every(calcularEmailEValido), "Há um e-mail inválido."),
  diasDaSemana: z.array(z.number()).min(1, "Escolha pelo menos um dia da semana."),
  horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe o horário no formato HH:MM."),
  blocos: z.array(z.enum(TIPOS_DE_BLOCO)).min(1, "Coloque pelo menos um bloco no relatório."),
});

/** Primeira mensagem de erro do formulário, ou null se estiver tudo certo. */
export function validarDadosDoRelatorio(dados: DadosDoRelatorio): string | null {
  const resultado = esquemaDoRelatorio.safeParse(dados);
  return resultado.success ? null : (resultado.error.issues[0]?.message ?? "Dados inválidos.");
}

export function calcularRelatorioFoiAlterado(
  salvo: DadosDoRelatorio,
  atual: DadosDoRelatorio,
): boolean {
  return JSON.stringify(salvo) !== JSON.stringify(atual);
}

// ------------------------------------------------------- dados (payload)

const numero = z.coerce.number();
const numeroOpcional = z.coerce.number().nullable().optional();
const textoOpcional = z.string().nullable().optional();

export const esquemaDaLinhaDoRelatorio = z.object({
  solicitacao_numero: z.string().nullable(),
  solicitacao_titulo: z.string(),
  solicitacao_status: z.string(),
  solicitante_nome: z.string(),
  linha: numero,
  produto_codigo: z.coerce.string(),
  produto_descricao: z.string().nullable(),
  produto_laboratorio: textoOpcional,
  produto_tributacao: textoOpcional,
  origem_codigo: z.string(),
  origem_nome: z.string(),
  destino_codigo: z.string(),
  destino_nome: z.string(),
  quantidade_solicitada: numero,
  quantidade_executada: numeroOpcional,
  cmv_unitario: numeroOpcional,
  valor: numeroOpcional,
  valor_executado: numeroOpcional,
  status: z.string(),
  motivo: textoOpcional,
  executado_em: textoOpcional,
  lote_numero: textoOpcional,
});
export type LinhaDoRelatorio = z.infer<typeof esquemaDaLinhaDoRelatorio>;

export const esquemaDaSolicitacaoDoRelatorio = z.object({
  numero: z.string().nullable(),
  titulo: z.string(),
  solicitante: z.string(),
  status: z.string(),
  enviada_em: z.string().nullable(),
  dias_em_aberto: numeroOpcional,
  linhas: numero,
  pendentes: numero,
  em_lote: numero,
  transferidas: numero,
  parciais: numero,
  nao_realizadas: numero,
  valor: numero,
  valor_executado: numero,
});
export type SolicitacaoDoRelatorio = z.infer<typeof esquemaDaSolicitacaoDoRelatorio>;

const esquemaDoLoteDoRelatorio = z.object({
  numero: z.string(),
  status: z.string(),
  origem_codigo: z.string(),
  origem_nome: z.string(),
  destino_codigo: z.string(),
  destino_nome: z.string(),
  linhas: numero,
  linhas_com_resultado: numero,
  valor: numero,
  criado_em: z.string(),
});
export type LoteDoRelatorio = z.infer<typeof esquemaDoLoteDoRelatorio>;

const esquemaDoResumoEmNumeros = z.object({
  tipo: z.literal("resumo_em_numeros"),
  solicitacoes_em_aberto: numero,
  linhas_pendentes: numero,
  valor_pendente: numero,
  lotes_abertos: numero,
  lotes_em_conferencia: numero,
  solicitacoes_enviadas_no_periodo: numero,
  linhas_processadas_no_periodo: numero,
  valor_transferido_no_periodo: numero,
  mais_antiga: z.object({ numero: z.string().nullable(), dias_em_aberto: numero }).nullable(),
});

const esquemaDoBlocoDeSolicitacoes = z.object({
  tipo: z.enum([
    "solicitacoes_em_aberto",
    "solicitacoes_enviadas_no_periodo",
    "solicitacoes_processadas_no_periodo",
    "status_na_fila",
    "solicitacoes_mais_antigas",
  ]),
  solicitacoes: z.array(esquemaDaSolicitacaoDoRelatorio),
  linhas: z.array(esquemaDaLinhaDoRelatorio),
});

const esquemaDoBlocoDeLotes = z.object({
  tipo: z.literal("lotes_abertos"),
  lotes: z.array(esquemaDoLoteDoRelatorio),
  linhas: z.array(esquemaDaLinhaDoRelatorio),
});

const esquemaDoBlocoDeNaoRealizadas = z.object({
  tipo: z.literal("linhas_nao_realizadas"),
  linhas: z.array(esquemaDaLinhaDoRelatorio),
});

export const esquemaDoBlocoDoRelatorio = z.discriminatedUnion("tipo", [
  esquemaDoResumoEmNumeros,
  esquemaDoBlocoDeSolicitacoes,
  esquemaDoBlocoDeLotes,
  esquemaDoBlocoDeNaoRealizadas,
]);
export type BlocoDoRelatorio = z.infer<typeof esquemaDoBlocoDoRelatorio>;
export type BlocoDeSolicitacoes = z.infer<typeof esquemaDoBlocoDeSolicitacoes>;
export type ResumoEmNumeros = z.infer<typeof esquemaDoResumoEmNumeros>;

/** calcular_dados_do_relatorio (0013): o payload do e-mail e da prévia. */
export const esquemaDosDadosGerados = z.object({
  nome: z.string(),
  e_teste: z.boolean(),
  periodo: z.object({ inicio: z.string(), fim: z.string() }),
  gerado_em: z.string(),
  cds: z.array(z.object({ codigo: z.string(), nome: z.string() })),
  blocos: z.array(esquemaDoBlocoDoRelatorio),
});
export type DadosGeradosDoRelatorio = z.infer<typeof esquemaDosDadosGerados>;

/** "Relatorio-diario-2026-12-21.xlsx": sem acento nem espaço, seguro em anexo. */
export function montarNomeDoExcelDoRelatorio(nome: string, geradoEm: string): string {
  const base =
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "Relatorio";
  return `${base}-${calcularDataNoFusoDoSistema(geradoEm)}${EXTENSAO_DO_EXCEL}`;
}
