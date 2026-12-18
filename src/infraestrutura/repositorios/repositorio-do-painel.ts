import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import {
  ETAPAS_DO_FLUXO,
  type DadosDoPainel,
  type ProcessadoNoMes,
  type RotaNoMes,
  type SituacaoAtualDoPainel,
  type TempoDaEtapaNoMes,
} from "@/dominio/painel";
import { traduzirErroDoBanco } from "./erros";

// As views da 0011 ainda não estão nos tipos gerados: até o Lovable aplicar a
// migration e regenerar os tipos, o acesso a elas é sem tipo. O zod confere tudo.
const clienteDasViewsDoPainel = supabase as unknown as SupabaseClient;

const numeroDoBanco = z.coerce.number();

const esquemaDoTempo = z
  .object({
    mes: z.string(),
    etapa: z.enum(ETAPAS_DO_FLUXO),
    quantidade: numeroDoBanco,
    soma_das_horas: numeroDoBanco,
  })
  .transform((tempo): TempoDaEtapaNoMes => ({
    mes: tempo.mes,
    etapa: tempo.etapa,
    quantidade: tempo.quantidade,
    somaDasHoras: tempo.soma_das_horas,
  }));

const esquemaDaSituacao = z
  .object({
    solicitacoes_em_rascunho: numeroDoBanco,
    linhas_na_fila: numeroDoBanco,
    linhas_em_lote: numeroDoBanco,
    linhas_em_conferencia: numeroDoBanco,
    solicitacoes_concluidas: numeroDoBanco,
    solicitacoes_em_aberto: numeroDoBanco,
    linhas_em_aberto: numeroDoBanco,
    valor_em_aberto: numeroDoBanco,
  })
  .transform((situacao): SituacaoAtualDoPainel => ({
    solicitacoesEmRascunho: situacao.solicitacoes_em_rascunho,
    linhasNaFila: situacao.linhas_na_fila,
    linhasEmLote: situacao.linhas_em_lote,
    linhasEmConferencia: situacao.linhas_em_conferencia,
    solicitacoesConcluidas: situacao.solicitacoes_concluidas,
    solicitacoesEmAberto: situacao.solicitacoes_em_aberto,
    linhasEmAberto: situacao.linhas_em_aberto,
    valorEmAberto: situacao.valor_em_aberto,
  }));

const esquemaDaRota = z
  .object({
    mes: z.string(),
    origem_cd: z.string(),
    origem_nome: z.string(),
    destino_cd: z.string(),
    destino_nome: z.string(),
    linhas_solicitadas: numeroDoBanco,
    quantidade_solicitada: numeroDoBanco,
    valor_solicitado: numeroDoBanco,
    quantidade_transferida: numeroDoBanco,
    valor_transferido: numeroDoBanco,
  })
  .transform((rota): RotaNoMes => ({
    mes: rota.mes,
    origemCd: rota.origem_cd,
    origemNome: rota.origem_nome,
    destinoCd: rota.destino_cd,
    destinoNome: rota.destino_nome,
    linhasSolicitadas: rota.linhas_solicitadas,
    quantidadeSolicitada: rota.quantidade_solicitada,
    valorSolicitado: rota.valor_solicitado,
    quantidadeTransferida: rota.quantidade_transferida,
    valorTransferido: rota.valor_transferido,
  }));

const esquemaDoProcessado = z
  .object({
    mes: z.string(),
    linhas_processadas: numeroDoBanco,
    linhas_transferidas: numeroDoBanco,
    linhas_nao_realizadas: numeroDoBanco,
    quantidade_transferida: numeroDoBanco,
    valor_transferido: numeroDoBanco,
  })
  .transform((processado): ProcessadoNoMes => ({
    mes: processado.mes,
    linhasProcessadas: processado.linhas_processadas,
    linhasTransferidas: processado.linhas_transferidas,
    linhasNaoRealizadas: processado.linhas_nao_realizadas,
    quantidadeTransferida: processado.quantidade_transferida,
    valorTransferido: processado.valor_transferido,
  }));

async function lerView(nome: string): Promise<unknown[]> {
  const { data, error } = await clienteDasViewsDoPainel.from(nome).select("*");
  if (error) throw traduzirErroDoBanco(error);
  return data ?? [];
}

/** Tudo o que o dashboard mostra; o período é escolhido na tela (dominio/painel.ts). */
export async function obterDadosDoPainel(): Promise<DadosDoPainel> {
  const [tempos, situacoes, rotas, processados] = await Promise.all([
    lerView("painel_tempo_das_etapas"),
    lerView("painel_situacao_atual"),
    lerView("painel_rotas_por_mes"),
    lerView("painel_processado_por_mes"),
  ]);
  return {
    tempos: z.array(esquemaDoTempo).parse(tempos),
    situacao: esquemaDaSituacao.parse(situacoes[0]),
    rotas: z.array(esquemaDaRota).parse(rotas),
    processados: z.array(esquemaDoProcessado).parse(processados),
  };
}
