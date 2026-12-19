import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  BUCKET_DE_ARQUIVOS_DE_IMPORTACAO,
  ITENS_POR_PAGINA,
  TIPO_DO_EXCEL,
} from "@/dominio/constantes";
import { formatarNomeDoCd } from "@/dominio/administracao";
import {
  converterFiltrosParaOBanco,
  STATUS_DA_EXECUCAO,
  STATUS_DO_LOTE,
  type IndicadoresDaOperacao,
  type ItemDaExecucao,
  type LinhaDisponivel,
  type LinhaDoLoteSimulado,
  type LotesCriados,
  type PedidoDeLotes,
  type PreviaDaExecucao,
  type ResumoDaExecucao,
  type ResumoDoLote,
  type SimulacaoDeLotes,
  type StatusDoLote,
} from "@/dominio/operacao";
import type { ResumoDaSolicitacao } from "@/dominio/solicitacao";
import type { LinhaDoExcelDoLote } from "@/infraestrutura/arquivos/excel-do-lote";
import { traduzirErroDoBanco } from "./erros";
import { limparTermoDeBusca, montarBuscaPorTexto } from "./filtros";
import { listarSolicitacoesPorStatus } from "./repositorio-de-solicitacoes";

// Nas views, o gerador de tipos marca toda coluna como opcional e nula; o zod
// confere as que nunca chegam nulas e converte para o domínio.

const numeroDoBanco = z.coerce.number();
const textoOpcional = z.string().nullable();
const listaDeTextos = z.array(z.string());

// ------------------------------------------------------------ linhas e fila

const esquemaDaLinhaDisponivel = z
  .object({
    id: z.string(),
    solicitacao_id: z.string(),
    solicitacao_numero: z.string(),
    solicitacao_titulo: z.string(),
    solicitacao_enviada_em: z.string(),
    solicitante_nome: z.string().nullable(),
    linha: numeroDoBanco,
    produto_codigo: numeroDoBanco,
    produto_descricao: z.string(),
    produto_laboratorio: textoOpcional,
    produto_comprador: textoOpcional,
    produto_tributacao: textoOpcional,
    produto_tipo_de_conservacao: textoOpcional,
    origem_cd: z.string(),
    origem_nome: z.string(),
    destino_cd: z.string(),
    destino_nome: z.string(),
    quantidade_solicitada: numeroDoBanco,
    cmv_unitario: numeroDoBanco.nullable(),
    valor: numeroDoBanco.nullable(),
    possui_cmv: z.boolean(),
  })
  .transform((linha): LinhaDisponivel => ({
    id: linha.id,
    solicitacaoId: linha.solicitacao_id,
    solicitacaoNumero: linha.solicitacao_numero,
    solicitacaoTitulo: linha.solicitacao_titulo,
    solicitacaoEnviadaEm: linha.solicitacao_enviada_em,
    solicitanteNome: linha.solicitante_nome ?? "",
    linha: linha.linha,
    produtoCodigo: linha.produto_codigo,
    produtoDescricao: linha.produto_descricao,
    produtoLaboratorio: linha.produto_laboratorio,
    produtoComprador: linha.produto_comprador,
    produtoTributacao: linha.produto_tributacao,
    produtoTipoDeConservacao: linha.produto_tipo_de_conservacao,
    origemCd: linha.origem_cd,
    origemNome: linha.origem_nome,
    destinoCd: linha.destino_cd,
    destinoNome: linha.destino_nome,
    quantidadeSolicitada: linha.quantidade_solicitada,
    cmvUnitario: linha.cmv_unitario,
    valor: linha.valor,
    possuiCmv: linha.possui_cmv,
  }));

/** Linhas disponíveis de uma rota (Lake), na ordem do motor de lotes. */
export async function listarLinhasDisponiveisDaRota(
  origem: string,
  destino: string,
): Promise<LinhaDisponivel[]> {
  const { data, error } = await supabase
    .from("linha_disponivel_da_operacao")
    .select("*")
    .eq("origem_cd", origem)
    .eq("destino_cd", destino)
    .order("solicitacao_enviada_em")
    .order("solicitacao_numero")
    .order("linha");
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDaLinhaDisponivel).parse(data);
}

const esquemaDosIndicadores = z
  .object({
    linhas_pendentes: numeroDoBanco,
    valor_pendente: numeroDoBanco,
    lotes_abertos: numeroDoBanco,
    lotes_importados: numeroDoBanco,
    mais_antiga_numero: textoOpcional,
    mais_antiga_dias_em_aberto: numeroDoBanco.nullable(),
  })
  .transform((linha): IndicadoresDaOperacao => ({
    linhasPendentes: linha.linhas_pendentes,
    valorPendente: linha.valor_pendente,
    lotesAbertos: linha.lotes_abertos,
    lotesImportados: linha.lotes_importados,
    maisAntiga:
      linha.mais_antiga_dias_em_aberto === null
        ? null
        : { numero: linha.mais_antiga_numero, diasEmAberto: linha.mais_antiga_dias_em_aberto },
  }));

export async function obterIndicadoresDaOperacao(): Promise<IndicadoresDaOperacao> {
  const { data, error } = await supabase.from("indicadores_da_operacao").select("*").single();
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDosIndicadores.parse(data);
}

export interface FiltrosDaFila {
  busca: string;
  pagina: number;
}

/** Fila "Por solicitação": enviadas e em execução, da mais antiga à mais nova. */
export function listarSolicitacoesDaFila(
  filtros: FiltrosDaFila,
): Promise<{ solicitacoes: ResumoDaSolicitacao[]; total: number }> {
  return listarSolicitacoesPorStatus({
    status: ["enviada", "em_execucao"],
    busca: filtros.busca,
    pagina: filtros.pagina,
    ordem: "mais_antigas_primeiro",
  });
}

// ------------------------------------------------------------ processar

// O gerador de tipos marca todo argumento de RPC como obrigatório e não nulo,
// mas na tela a execução não tem lote nem arquivo: o SQL recebe null.
const NULO_NO_BANCO = null as unknown as string;

function converterItensDaExecucao(itens: readonly ItemDaExecucao[]): Json {
  return itens.map((item) => ({
    item_id: item.itemId,
    quantidade_executada: item.quantidadeExecutada,
    motivo: item.motivo,
    executado_em: item.executadoEm,
  }));
}

const esquemaDoResumoDosResultados = z
  .object({ transferidas: numeroDoBanco, parciais: numeroDoBanco, nao_realizadas: numeroDoBanco })
  .transform((resumo) => ({
    transferidas: resumo.transferidas,
    parciais: resumo.parciais,
    naoRealizadas: resumo.nao_realizadas,
  }));

const esquemaDaPrevia = z.object({
  ok: z.boolean(),
  erros: z.array(
    z.object({ indice: numeroDoBanco.nullable(), codigo: z.string(), mensagem: z.string() }),
  ),
  resumo: esquemaDoResumoDosResultados,
});

/** Valida o processamento na tela sem gravar (erros por linha). */
export async function simularExecucaoNaTela(
  itens: readonly ItemDaExecucao[],
): Promise<PreviaDaExecucao> {
  const { data, error } = await supabase.rpc("simular_execucao", {
    origem: "tela",
    id_do_lote: NULO_NO_BANCO,
    itens: converterItensDaExecucao(itens),
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDaPrevia.parse(data);
}

/**
 * Grava o resultado (tudo ou nada). Pela tela ele já é definitivo: o banco fecha
 * a execução e devolve os e-mails de retorno enfileirados.
 */
export async function registrarExecucaoNaTela(
  itens: readonly ItemDaExecucao[],
): Promise<{ numero: string; idsDosEmails: string[] }> {
  const { data, error } = await supabase.rpc("registrar_execucao", {
    origem: "tela",
    id_do_lote: NULO_NO_BANCO,
    arquivo_nome: NULO_NO_BANCO,
    arquivo_caminho: NULO_NO_BANCO,
    itens: converterItensDaExecucao(itens),
  });
  if (error) throw traduzirErroDoBanco(error);
  const resultado = z
    .object({ numero: z.string(), fila_email_ids: z.array(z.string()).nullish() })
    .parse(data);
  return { numero: resultado.numero, idsDosEmails: resultado.fila_email_ids ?? [] };
}

// ------------------------------------------------------------ lotes

const esquemaDoAviso = z.object({ codigo: z.string(), mensagem: z.string() });

const esquemaDaLinhaDoLoteSimulado = z
  .object({
    item_id: z.string(),
    solicitacao_numero: z.string(),
    linha: numeroDoBanco,
    produto_codigo: numeroDoBanco,
    produto_descricao: z.string(),
    quantidade_solicitada: numeroDoBanco,
    valor: numeroDoBanco.nullable().optional(),
  })
  .transform((linha): LinhaDoLoteSimulado => ({
    itemId: linha.item_id,
    solicitacaoNumero: linha.solicitacao_numero,
    linha: linha.linha,
    produtoCodigo: linha.produto_codigo,
    produtoDescricao: linha.produto_descricao,
    quantidadeSolicitada: linha.quantidade_solicitada,
    valor: linha.valor ?? null,
  }));

const esquemaDaSimulacao = z
  .object({
    lotes: z.array(
      z.object({
        indice: numeroDoBanco,
        valor_total: numeroDoBanco,
        quantidade_de_linhas: numeroDoBanco,
        acima_do_teto: z.boolean(),
        linhas: z.array(esquemaDaLinhaDoLoteSimulado),
      }),
    ),
    sem_cmv: z.array(esquemaDaLinhaDoLoteSimulado),
    avisos: z.array(esquemaDoAviso),
    valor_total: numeroDoBanco,
    quantidade_de_linhas: numeroDoBanco,
  })
  .transform((simulacao): SimulacaoDeLotes => ({
    lotes: simulacao.lotes.map((lote) => ({
      indice: lote.indice,
      valorTotal: lote.valor_total,
      quantidadeDeLinhas: lote.quantidade_de_linhas,
      estaAcimaDoTeto: lote.acima_do_teto,
      linhas: lote.linhas,
    })),
    semCmv: simulacao.sem_cmv,
    avisos: simulacao.avisos,
    valorTotal: simulacao.valor_total,
    quantidadeDeLinhas: simulacao.quantidade_de_linhas,
  }));

function converterPedidoDeLotes(pedido: PedidoDeLotes) {
  return {
    origem: pedido.origem,
    destino: pedido.destino,
    filtros: converterFiltrosParaOBanco(pedido.filtros) as Json,
    teto: pedido.teto,
  };
}

/** Prévia do motor de lotes (não grava). */
export async function simularLotes(pedido: PedidoDeLotes): Promise<SimulacaoDeLotes> {
  const { data, error } = await supabase.rpc("simular_lotes", converterPedidoDeLotes(pedido));
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDaSimulacao.parse(data);
}

/** Cria os lotes (o banco recalcula: vale o que estiver disponível agora). */
export async function criarLotes(pedido: PedidoDeLotes): Promise<LotesCriados> {
  const { data, error } = await supabase.rpc("criar_lotes", converterPedidoDeLotes(pedido));
  if (error) throw traduzirErroDoBanco(error);
  const resultado = z
    .object({
      lotes: z.array(
        z.object({
          id: z.string(),
          numero: z.string(),
          valor_total: numeroDoBanco,
          quantidade_de_linhas: numeroDoBanco,
        }),
      ),
      avisos: z.array(esquemaDoAviso),
    })
    .parse(data);
  return {
    lotes: resultado.lotes.map((lote) => ({
      id: lote.id,
      numero: lote.numero,
      valorTotal: lote.valor_total,
      quantidadeDeLinhas: lote.quantidade_de_linhas,
    })),
    avisos: resultado.avisos,
  };
}

const esquemaDosFiltrosDoLote = z
  .object({
    conservacao: listaDeTextos.optional(),
    tributacao: listaDeTextos.optional(),
    fornecedor: listaDeTextos.optional(),
    comprador: listaDeTextos.optional(),
  })
  .nullable();

const esquemaDoResumoDoLote = z
  .object({
    id: z.string(),
    numero: z.string(),
    origem_cd: z.string(),
    origem_nome: z.string(),
    destino_cd: z.string(),
    destino_nome: z.string(),
    filtros: esquemaDosFiltrosDoLote,
    teto_valor: numeroDoBanco,
    valor_total: numeroDoBanco,
    quantidade_de_linhas: numeroDoBanco,
    quantidade_de_linhas_com_resultado: numeroDoBanco,
    status: z.enum(STATUS_DO_LOTE),
    criado_por_nome: z.string().nullable(),
    created_at: z.string(),
    fechado_em: textoOpcional,
    cancelado_em: textoOpcional,
    pode_ser_cancelado: z.boolean(),
    pode_ser_fechado: z.boolean(),
  })
  .transform((lote): ResumoDoLote => ({
    id: lote.id,
    numero: lote.numero,
    origemCd: lote.origem_cd,
    origemNome: lote.origem_nome,
    destinoCd: lote.destino_cd,
    destinoNome: lote.destino_nome,
    filtros: lote.filtros,
    tetoValor: lote.teto_valor,
    valorTotal: lote.valor_total,
    quantidadeDeLinhas: lote.quantidade_de_linhas,
    quantidadeDeLinhasComResultado: lote.quantidade_de_linhas_com_resultado,
    status: lote.status,
    criadoPorNome: lote.criado_por_nome ?? "",
    criadoEm: lote.created_at,
    fechadoEm: lote.fechado_em,
    canceladoEm: lote.cancelado_em,
    podeSerCancelado: lote.pode_ser_cancelado,
    podeSerFechado: lote.pode_ser_fechado,
  }));

export interface FiltrosDosLotesDaLista {
  status: StatusDoLote;
  busca: string;
  pagina: number;
}

export async function listarLotes(
  filtros: FiltrosDosLotesDaLista,
): Promise<{ lotes: ResumoDoLote[]; total: number }> {
  const primeiraLinha = (filtros.pagina - 1) * ITENS_POR_PAGINA;
  let consulta = supabase
    .from("lote_resumo")
    .select("*", { count: "exact" })
    .eq("status", filtros.status)
    .order("created_at", { ascending: false })
    .range(primeiraLinha, primeiraLinha + ITENS_POR_PAGINA - 1);

  const termo = limparTermoDeBusca(filtros.busca);
  if (termo !== "") {
    consulta = consulta.or(montarBuscaPorTexto(["numero", "origem_nome", "destino_nome"], termo));
  }

  const { data, error, count } = await consulta;
  if (error) throw traduzirErroDoBanco(error);
  return { lotes: z.array(esquemaDoResumoDoLote).parse(data), total: count ?? 0 };
}

export async function obterLote(idDoLote: string): Promise<ResumoDoLote | null> {
  const { data, error } = await supabase
    .from("lote_resumo")
    .select("*")
    .eq("id", idDoLote)
    .maybeSingle();
  if (error) throw traduzirErroDoBanco(error);
  return data ? esquemaDoResumoDoLote.parse(data) : null;
}

export async function cancelarLote(idDoLote: string): Promise<void> {
  const { error } = await supabase.rpc("cancelar_lote", { id_do_lote: idDoLote });
  if (error) throw traduzirErroDoBanco(error);
}

/** Fecha o lote e devolve os e-mails de retorno enfileirados. */
export async function fecharLote(idDoLote: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("fechar_lote", { id_do_lote: idDoLote });
  if (error) throw traduzirErroDoBanco(error);
  return (
    z.object({ fila_email_ids: z.array(z.string()).nullable() }).parse(data).fila_email_ids ?? []
  );
}

const esquemaDoResumoDaExecucao = z
  .object({
    id: z.string(),
    numero: z.string(),
    lote_id: textoOpcional,
    lote_numero: textoOpcional,
    origem: z.enum(["excel", "tela"]),
    status: z.enum(STATUS_DA_EXECUCAO),
    arquivo_nome: textoOpcional,
    arquivo_caminho: textoOpcional,
    quantidade_de_linhas: numeroDoBanco,
    resumo: esquemaDoResumoDosResultados,
    criado_por_nome: z.string().nullable(),
    created_at: z.string(),
    fechada_em: textoOpcional,
    estornada_em: textoOpcional,
    motivo_estorno: textoOpcional,
    pode_ser_desfeita: z.boolean(),
  })
  .transform((execucao): ResumoDaExecucao => ({
    id: execucao.id,
    numero: execucao.numero,
    loteId: execucao.lote_id,
    loteNumero: execucao.lote_numero,
    origem: execucao.origem,
    status: execucao.status,
    arquivoNome: execucao.arquivo_nome,
    arquivoCaminho: execucao.arquivo_caminho,
    quantidadeDeLinhas: execucao.quantidade_de_linhas,
    resumo: execucao.resumo,
    criadoPorNome: execucao.criado_por_nome ?? "",
    criadoEm: execucao.created_at,
    fechadaEm: execucao.fechada_em,
    estornadaEm: execucao.estornada_em,
    motivoDoEstorno: execucao.motivo_estorno,
    podeSerDesfeita: execucao.pode_ser_desfeita,
  }));

/** Execuções (importações) do lote, da mais recente à mais antiga. */
export async function listarExecucoesDoLote(idDoLote: string): Promise<ResumoDaExecucao[]> {
  const { data, error } = await supabase
    .from("execucao_resumo")
    .select("*")
    .eq("lote_id", idDoLote)
    .order("created_at", { ascending: false });
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDoResumoDaExecucao).parse(data);
}

// ------------------------------------------------------------ Excel do lote

/**
 * Linhas do lote que ainda esperam resultado (em processamento), com o número
 * da solicitação e os nomes dos CDs, na ordem do lote.
 */
export async function listarLinhasDoExcelDoLote(idDoLote: string): Promise<LinhaDoExcelDoLote[]> {
  const { data: linhas, error } = await supabase
    .from("solicitacao_item_detalhado")
    .select(
      "id, solicitacao_id, linha, produto_codigo, produto_descricao, origem_cd, destino_cd, quantidade_solicitada",
    )
    .eq("lote_id", idDoLote)
    .eq("status", "em_processamento");
  if (error) throw traduzirErroDoBanco(error);

  const idsDasSolicitacoes = [...new Set(linhas.map((linha) => linha.solicitacao_id ?? ""))];
  const [solicitacoes, cds] = await Promise.all([
    supabase.from("solicitacao").select("id, numero").in("id", idsDasSolicitacoes),
    supabase.from("cd").select("codigo, nome"),
  ]);
  if (solicitacoes.error) throw traduzirErroDoBanco(solicitacoes.error);
  if (cds.error) throw traduzirErroDoBanco(cds.error);

  const numeroDaSolicitacao = new Map(
    solicitacoes.data.map((item) => [item.id, item.numero ?? ""]),
  );
  const nomeDoCd = new Map(cds.data.map((cd) => [cd.codigo, formatarNomeDoCd(cd)]));
  return linhas
    .map((linha) => ({
      id: linha.id ?? "",
      solicitacaoNumero: numeroDaSolicitacao.get(linha.solicitacao_id ?? "") ?? "",
      linha: linha.linha ?? 0,
      produtoCodigo: linha.produto_codigo ?? 0,
      produtoDescricao: linha.produto_descricao ?? "",
      origem: nomeDoCd.get(linha.origem_cd ?? "") ?? linha.origem_cd ?? "",
      destino: nomeDoCd.get(linha.destino_cd ?? "") ?? linha.destino_cd ?? "",
      quantidadeSolicitada: linha.quantidade_solicitada ?? 0,
    }))
    .sort((a, b) => a.solicitacaoNumero.localeCompare(b.solicitacaoNumero) || a.linha - b.linha);
}

/**
 * Linhas que a fila pode processar (pendentes, fora de lote, solicitação em
 * aberto: a regra da view), no formato da planilha. Com id, só as da solicitação.
 */
export async function listarLinhasDaFilaParaOExcel(
  idDaSolicitacao: string | null,
): Promise<LinhaDoExcelDoLote[]> {
  let consulta = supabase
    .from("linha_disponivel_da_operacao")
    .select(
      "id, solicitacao_id, solicitacao_numero, linha, produto_codigo, produto_descricao, origem_cd, origem_nome, destino_cd, destino_nome, quantidade_solicitada",
    );
  if (idDaSolicitacao !== null) consulta = consulta.eq("solicitacao_id", idDaSolicitacao);
  const { data, error } = await consulta
    .order("solicitacao_enviada_em")
    .order("solicitacao_numero")
    .order("linha");
  if (error) throw traduzirErroDoBanco(error);
  return data.map((linha) => ({
    id: linha.id ?? "",
    solicitacaoNumero: linha.solicitacao_numero ?? "",
    linha: linha.linha ?? 0,
    produtoCodigo: linha.produto_codigo ?? 0,
    produtoDescricao: linha.produto_descricao ?? "",
    origem: formatarNomeDoCd({ codigo: linha.origem_cd ?? "", nome: linha.origem_nome ?? "" }),
    destino: formatarNomeDoCd({ codigo: linha.destino_cd ?? "", nome: linha.destino_nome ?? "" }),
    quantidadeSolicitada: linha.quantidade_solicitada ?? 0,
  }));
}

/** Prévia do retorno do lote (não grava): erros por linha e resumo. */
export async function simularImportacaoDoLote(
  idDoLote: string,
  itens: readonly ItemDaExecucao[],
): Promise<PreviaDaExecucao> {
  const { data, error } = await supabase.rpc("simular_execucao", {
    origem: "excel",
    id_do_lote: idDoLote,
    itens: converterItensDaExecucao(itens),
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDaPrevia.parse(data);
}

export interface ImportacaoDoLote {
  idDoLote: string;
  idDaExecucao: string;
  arquivo: File;
  caminhoDoArquivo: string;
  itens: readonly ItemDaExecucao[];
}

/**
 * Guarda o arquivo original no Storage e grava o resultado (tudo ou nada).
 * O arquivo sobe primeiro: a execução nasce já apontando para ele.
 */
export async function registrarImportacaoDoLote(importacao: ImportacaoDoLote): Promise<string> {
  const envio = await supabase.storage
    .from(BUCKET_DE_ARQUIVOS_DE_IMPORTACAO)
    .upload(importacao.caminhoDoArquivo, importacao.arquivo, {
      contentType: TIPO_DO_EXCEL,
      upsert: false,
    });
  if (envio.error) throw traduzirErroDoBanco(envio.error);

  const { data, error } = await supabase.rpc("registrar_execucao", {
    origem: "excel",
    id_do_lote: importacao.idDoLote,
    arquivo_nome: importacao.arquivo.name,
    arquivo_caminho: importacao.caminhoDoArquivo,
    itens: converterItensDaExecucao(importacao.itens),
    id_da_execucao: importacao.idDaExecucao,
  });
  if (error) throw traduzirErroDoBanco(error);
  return z.object({ numero: z.string() }).parse(data).numero;
}

/** Desfaz a importação (só a última do lote, em conferência): as linhas voltam ao lote. */
export async function desfazerExecucao(idDaExecucao: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc("desfazer_execucao", {
    id_da_execucao: idDaExecucao,
    motivo,
  });
  if (error) throw traduzirErroDoBanco(error);
}

const SEGUNDOS_DE_VALIDADE_DO_LINK_DO_ARQUIVO = 60;

/** Link temporário para baixar o arquivo original de uma importação. */
export async function obterLinkDoArquivoDaExecucao(caminho: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET_DE_ARQUIVOS_DE_IMPORTACAO)
    .createSignedUrl(caminho, SEGUNDOS_DE_VALIDADE_DO_LINK_DO_ARQUIVO, { download: true });
  if (error) throw traduzirErroDoBanco(error);
  return data.signedUrl;
}
