import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { ITENS_POR_PAGINA } from "@/dominio/constantes";
import type { EventoDoHistorico } from "@/dominio/historico";
import { CONSERVACAO_REFRIGERADA, SITUACOES_DO_PRODUTO } from "@/dominio/produto";
import type { StatusDaSolicitacao } from "@/dominio/status";
import {
  STATUS_DA_ABA_DO_INICIO,
  type AbaDoInicio,
  type CabecalhoDaSolicitacao,
  type ErroDoItem,
  type IndicadoresDoInicio,
  type ItemParaSalvar,
  type LinhaDaSolicitacao,
  type ResultadoDaGravacaoDeItens,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { traduzirErroDoBanco } from "./erros";
import { limparTermoDeBusca, montarBuscaPorTexto } from "./filtros";

// Nas views, o gerador de tipos marca toda coluna como opcional; as que vêm da
// tabela com "not null" nunca chegam nulas.
type LinhaDoResumo = Tables<"solicitacao_resumo">;
type LinhaDoItem = Tables<"solicitacao_item_detalhado">;

function converterResumo(linha: LinhaDoResumo): ResumoDaSolicitacao {
  return {
    id: linha.id ?? "",
    numero: linha.numero,
    titulo: linha.titulo ?? "",
    observacao: linha.observacao,
    status: linha.status ?? "rascunho",
    criadoPor: linha.criado_por ?? "",
    criadoPorNome: linha.criado_por_nome ?? "",
    criadaEm: linha.created_at ?? "",
    enviadaEm: linha.enviada_em,
    concluidaEm: linha.concluida_em,
    inativadaEm: linha.inativada_em,
    motivoDaInativacao: linha.motivo_inativacao,
    quantidadeDeLinhas: linha.quantidade_de_linhas ?? 0,
    quantidadeDeLinhasFinalizadas: linha.quantidade_de_linhas_finalizadas ?? 0,
    valorTotal: linha.valor_total ?? 0,
    diasEmAberto: linha.dias_em_aberto,
    aceitaAlteracao: linha.aceita_alteracao ?? false,
    podeSerInativada: linha.pode_ser_inativada ?? false,
  };
}

function converterLinha(linha: LinhaDoItem): LinhaDaSolicitacao {
  return {
    id: linha.id ?? "",
    linha: linha.linha ?? 0,
    produtoCodigo: linha.produto_codigo ?? 0,
    produtoDescricao: linha.produto_descricao ?? "",
    produtoLaboratorio: linha.produto_laboratorio,
    produtoComprador: linha.produto_comprador,
    produtoTributacao: linha.produto_tributacao,
    produtoSituacao:
      SITUACOES_DO_PRODUTO.find((situacao) => situacao === linha.produto_situacao) ?? "ATIVO",
    produtoEstaRefrigerado: linha.produto_tipo_de_conservacao === CONSERVACAO_REFRIGERADA,
    origemCd: linha.origem_cd ?? "",
    destinoCd: linha.destino_cd ?? "",
    quantidadeSolicitada: linha.quantidade_solicitada ?? 0,
    quantidadeExecutada: linha.quantidade_executada,
    cmvUnitario: linha.cmv_unitario ?? 0,
    valor: linha.valor ?? 0,
    status: linha.status ?? "pendente",
    motivo: linha.motivo,
    estaEmConferencia: linha.esta_em_conferencia ?? false,
    podeSerEditada: linha.pode_ser_editada ?? false,
    loteNumero: linha.lote_numero,
    execucaoNumero: linha.execucao_numero,
  };
}

export interface FiltrosDoInicio {
  aba: AbaDoInicio;
  busca: string;
  /** Só as criadas por este usuário (null = todas que o RLS deixa ver). */
  idDoCriador: string | null;
  pagina: number;
}

export interface PaginaDeSolicitacoes {
  solicitacoes: ResumoDaSolicitacao[];
  total: number;
}

export interface FiltrosPorStatus {
  status: readonly StatusDaSolicitacao[];
  busca: string;
  pagina: number;
  /** Início: as mais novas primeiro. Fila da operação: as enviadas há mais tempo. */
  ordem: "mais_novas_primeiro" | "mais_antigas_primeiro";
  idDoCriador?: string | null;
}

/** O RLS decide o que cada um vê (comercial: só as próprias). */
export async function listarSolicitacoesPorStatus(
  filtros: FiltrosPorStatus,
): Promise<PaginaDeSolicitacoes> {
  const primeiraLinha = (filtros.pagina - 1) * ITENS_POR_PAGINA;
  const consultaBase = supabase
    .from("solicitacao_resumo")
    .select("*", { count: "exact" })
    .in("status", [...filtros.status]);
  let consulta = (
    filtros.ordem === "mais_antigas_primeiro"
      ? consultaBase.order("enviada_em", { ascending: true }).order("numero")
      : consultaBase.order("created_at", { ascending: false })
  ).range(primeiraLinha, primeiraLinha + ITENS_POR_PAGINA - 1);

  const termo = limparTermoDeBusca(filtros.busca);
  if (termo !== "") {
    consulta = consulta.or(montarBuscaPorTexto(["numero", "titulo", "criado_por_nome"], termo));
  }
  if (filtros.idDoCriador) consulta = consulta.eq("criado_por", filtros.idDoCriador);

  const { data, error, count } = await consulta;
  if (error) throw traduzirErroDoBanco(error);
  return { solicitacoes: data.map(converterResumo), total: count ?? 0 };
}

export function listarSolicitacoes(filtros: FiltrosDoInicio): Promise<PaginaDeSolicitacoes> {
  return listarSolicitacoesPorStatus({
    status: STATUS_DA_ABA_DO_INICIO[filtros.aba],
    busca: filtros.busca,
    pagina: filtros.pagina,
    ordem: "mais_novas_primeiro",
    idDoCriador: filtros.idDoCriador,
  });
}

function consultarContagemDeSolicitacoes() {
  return supabase.from("solicitacao").select("id", { count: "exact", head: true });
}
type ConsultaDeContagem = ReturnType<typeof consultarContagemDeSolicitacoes>;

async function contarSolicitacoes(
  filtrar: (consulta: ConsultaDeContagem) => ConsultaDeContagem,
): Promise<number> {
  const { count, error } = await filtrar(consultarContagemDeSolicitacoes());
  if (error) throw traduzirErroDoBanco(error);
  return count ?? 0;
}

/** Cards do Início, sobre o que o usuário pode ver. */
export async function obterIndicadoresDoInicio(
  inicioDaJanelaDeConcluidas: Date,
): Promise<IndicadoresDoInicio> {
  const [enviadas, emExecucao, concluidasNaJanela, maisAntiga] = await Promise.all([
    contarSolicitacoes((consulta) => consulta.eq("status", "enviada")),
    contarSolicitacoes((consulta) => consulta.eq("status", "em_execucao")),
    contarSolicitacoes((consulta) =>
      consulta
        .in("status", ["concluida", "concluida_com_pendencias"])
        .gte("concluida_em", inicioDaJanelaDeConcluidas.toISOString()),
    ),
    supabase
      .from("solicitacao_resumo")
      .select("numero, dias_em_aberto")
      .not("dias_em_aberto", "is", null)
      .order("dias_em_aberto", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (maisAntiga.error) throw traduzirErroDoBanco(maisAntiga.error);

  return {
    enviadas,
    emExecucao,
    concluidasNaJanela,
    maisAntigaEmAberto:
      maisAntiga.data?.dias_em_aberto != null
        ? { numero: maisAntiga.data.numero, diasEmAberto: maisAntiga.data.dias_em_aberto }
        : null,
  };
}

/** Linhas de um lote (tela de lotes), na ordem da solicitação e da linha. */
export async function listarLinhasDoLote(idDoLote: string): Promise<LinhaDaSolicitacao[]> {
  const { data, error } = await supabase
    .from("solicitacao_item_detalhado")
    .select("*")
    .eq("lote_id", idDoLote)
    .order("solicitacao_id")
    .order("linha");
  if (error) throw traduzirErroDoBanco(error);
  return data.map(converterLinha);
}

export async function listarLinhasDaSolicitacao(
  idDaSolicitacao: string,
): Promise<LinhaDaSolicitacao[]> {
  const { data, error } = await supabase
    .from("solicitacao_item_detalhado")
    .select("*")
    .eq("solicitacao_id", idDaSolicitacao)
    .order("linha");
  if (error) throw traduzirErroDoBanco(error);
  return data.map(converterLinha);
}

// ------------------------------------------------------------------ detalhe

export async function obterSolicitacao(id: string): Promise<ResumoDaSolicitacao | null> {
  const { data, error } = await supabase
    .from("solicitacao_resumo")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw traduzirErroDoBanco(error);
  return data ? converterResumo(data) : null;
}

const esquemaDoEventoDoHistorico = z.object({
  id: z.number(),
  tabela: z.string(),
  acao: z.enum(["inclusao", "alteracao", "exclusao"]),
  antes: z.record(z.string(), z.unknown()).nullable(),
  depois: z.record(z.string(), z.unknown()).nullable(),
  usuario_nome: z.string().nullable(),
  created_at: z.string(),
});

/** Histórico da solicitação e das linhas, do mais recente ao mais antigo. */
export async function listarHistoricoDaSolicitacao(id: string): Promise<EventoDoHistorico[]> {
  // O zod confere o formato: o tipo gerado marca usuario_nome como não nulo, mas
  // ele vem nulo quando a alteração não tem usuário (ex.: rotina automática).
  const { data, error } = await supabase.rpc("listar_historico_da_solicitacao", {
    id_da_solicitacao: id,
  });
  if (error) throw traduzirErroDoBanco(error);
  return z
    .array(esquemaDoEventoDoHistorico)
    .parse(data)
    .map((evento) => ({
      id: evento.id,
      tabela: evento.tabela,
      acao: evento.acao,
      antes: evento.antes,
      depois: evento.depois,
      usuarioNome: evento.usuario_nome,
      criadoEm: evento.created_at,
    }));
}

// ------------------------------------------------------------------ escrita

export async function criarSolicitacao(cabecalho: CabecalhoDaSolicitacao): Promise<string> {
  const { data, error } = await supabase.rpc("criar_solicitacao", {
    titulo: cabecalho.titulo,
    observacao: cabecalho.observacao,
  });
  if (error) throw traduzirErroDoBanco(error);
  return data;
}

export async function atualizarSolicitacao(
  id: string,
  cabecalho: CabecalhoDaSolicitacao,
): Promise<void> {
  const { error } = await supabase.rpc("atualizar_solicitacao", {
    id_da_solicitacao: id,
    titulo: cabecalho.titulo,
    observacao: cabecalho.observacao,
  });
  if (error) throw traduzirErroDoBanco(error);
}

function converterItemParaOBanco(item: ItemParaSalvar): Json {
  return {
    ...(item.id === undefined ? {} : { id: item.id }),
    produto_codigo: item.produtoCodigo,
    origem: item.origem,
    destino: item.destino,
    quantidade_solicitada: item.quantidadeSolicitada,
    confirmar_produto_inativo: item.confirmarProdutoInativo,
  };
}

const esquemaDoErroDoItem = z.object({
  indice: z.number().nullable(),
  codigo: z.string(),
  mensagem: z.string(),
});

const esquemaDoResultadoDaGravacao = z.object({
  ok: z.boolean(),
  ids: z.array(z.string()),
  erros: z.array(esquemaDoErroDoItem),
});

/** Tudo ou nada: com qualquer erro, nada é gravado e os erros voltam por linha. */
export async function salvarItens(
  id: string,
  itens: readonly ItemParaSalvar[],
): Promise<ResultadoDaGravacaoDeItens> {
  const { data, error } = await supabase.rpc("salvar_itens", {
    id_da_solicitacao: id,
    itens: itens.map(converterItemParaOBanco),
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDoResultadoDaGravacao.parse(data);
}

/** Valida as linhas sem gravar (prévia do CSV). */
export async function simularItens(
  id: string,
  itens: readonly ItemParaSalvar[],
): Promise<ErroDoItem[]> {
  const { data, error } = await supabase.rpc("simular_itens", {
    id_da_solicitacao: id,
    itens: itens.map(converterItemParaOBanco),
  });
  if (error) throw traduzirErroDoBanco(error);
  return z.object({ erros: z.array(esquemaDoErroDoItem) }).parse(data).erros;
}

export async function removerItem(idDoItem: string): Promise<void> {
  const { error } = await supabase.rpc("remover_item", { id_do_item: idDoItem });
  if (error) throw traduzirErroDoBanco(error);
}

/** Devolve o número gerado (SOL-AAAA-NNNN). */
/** fila_email_id: e-mail enfileirado (null se o evento estiver desligado). */
const esquemaDoEmailEnfileirado = z.object({ fila_email_id: z.string().nullable() });

export async function enviarSolicitacao(
  id: string,
): Promise<{ numero: string; idDoEmail: string | null }> {
  const { data, error } = await supabase.rpc("enviar_solicitacao", { id_da_solicitacao: id });
  if (error) throw traduzirErroDoBanco(error);
  const resultado = esquemaDoEmailEnfileirado.extend({ numero: z.string() }).parse(data);
  return { numero: resultado.numero, idDoEmail: resultado.fila_email_id };
}

/** Devolve o id do e-mail enfileirado (null se ninguém é avisado). */
export async function inativarSolicitacao(id: string, motivo: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("inativar_solicitacao", {
    id_da_solicitacao: id,
    motivo,
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDoEmailEnfileirado.parse(data).fila_email_id;
}
