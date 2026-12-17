import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ITENS_POR_PAGINA } from "@/dominio/constantes";
import { CONSERVACAO_REFRIGERADA } from "@/dominio/produto";
import {
  STATUS_DA_ABA_DO_INICIO,
  type AbaDoInicio,
  type IndicadoresDoInicio,
  type LinhaDaSolicitacao,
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
  };
}

function converterLinha(linha: LinhaDoItem): LinhaDaSolicitacao {
  return {
    id: linha.id ?? "",
    linha: linha.linha ?? 0,
    produtoCodigo: linha.produto_codigo ?? 0,
    produtoDescricao: linha.produto_descricao ?? "",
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
    loteNumero: linha.lote_numero,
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

/** O RLS decide o que cada um vê (comercial: só as próprias). */
export async function listarSolicitacoes(filtros: FiltrosDoInicio): Promise<PaginaDeSolicitacoes> {
  const primeiraLinha = (filtros.pagina - 1) * ITENS_POR_PAGINA;
  let consulta = supabase
    .from("solicitacao_resumo")
    .select("*", { count: "exact" })
    .in("status", [...STATUS_DA_ABA_DO_INICIO[filtros.aba]])
    .order("created_at", { ascending: false })
    .range(primeiraLinha, primeiraLinha + ITENS_POR_PAGINA - 1);

  const termo = limparTermoDeBusca(filtros.busca);
  if (termo !== "") {
    consulta = consulta.or(montarBuscaPorTexto(["numero", "titulo", "criado_por_nome"], termo));
  }
  if (filtros.idDoCriador !== null) consulta = consulta.eq("criado_por", filtros.idDoCriador);

  const { data, error, count } = await consulta;
  if (error) throw traduzirErroDoBanco(error);
  return { solicitacoes: data.map(converterResumo), total: count ?? 0 };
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
