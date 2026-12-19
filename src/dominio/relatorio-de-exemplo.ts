import type { DadosGeradosDoRelatorio, LinhaDoRelatorio } from "./relatorio";

/** Dados de teste: o payload de calcular_dados_do_relatorio (0013). Só os testes usam. */

export const LINHA_DE_EXEMPLO: LinhaDoRelatorio = {
  solicitacao_numero: "SOL-2026-0001",
  solicitacao_titulo: "Reposição <urgente>",
  solicitacao_status: "em_execucao",
  solicitante_nome: "Ana",
  linha: 1,
  produto_codigo: "1234",
  produto_descricao: "Produto A",
  produto_laboratorio: "Lab",
  produto_tributacao: "Tributado",
  origem_codigo: "1",
  origem_nome: "SP Varejo",
  destino_codigo: "62",
  destino_nome: "Goiás",
  quantidade_solicitada: 10,
  quantidade_executada: null,
  cmv_unitario: 2.5,
  valor: 25,
  valor_executado: null,
  status: "pendente",
  motivo: null,
  executado_em: null,
  lote_numero: null,
};

export function criarRelatorioDeExemplo(
  alteracoes: Partial<DadosGeradosDoRelatorio> = {},
): DadosGeradosDoRelatorio {
  return {
    nome: "Relatório diário",
    e_teste: false,
    periodo: { inicio: "2026-12-20T10:00:00Z", fim: "2026-12-21T10:00:00Z" },
    gerado_em: "2026-12-21T10:00:00Z",
    cds: [],
    blocos: [
      {
        tipo: "resumo_em_numeros",
        solicitacoes_em_aberto: 2,
        linhas_pendentes: 1,
        valor_pendente: 60,
        lotes_abertos: 1,
        lotes_em_conferencia: 0,
        solicitacoes_enviadas_no_periodo: 3,
        linhas_processadas_no_periodo: 2,
        valor_transferido_no_periodo: 40,
        mais_antiga: { numero: "SOL-2026-0001", dias_em_aberto: 8 },
      },
      {
        tipo: "status_na_fila",
        solicitacoes: [
          {
            numero: "SOL-2026-0001",
            titulo: "Reposição <urgente>",
            solicitante: "Ana",
            status: "em_execucao",
            enviada_em: "2026-12-13T10:00:00Z",
            dias_em_aberto: 8,
            linhas: 3,
            pendentes: 1,
            em_lote: 1,
            transferidas: 1,
            parciais: 0,
            nao_realizadas: 0,
            valor: 60,
            valor_executado: 20,
          },
        ],
        linhas: [LINHA_DE_EXEMPLO],
      },
      {
        tipo: "lotes_abertos",
        lotes: [
          {
            numero: "LOT-2026-0001",
            status: "importado",
            origem_codigo: "1",
            origem_nome: "SP Varejo",
            destino_codigo: "62",
            destino_nome: "Goiás",
            linhas: 2,
            linhas_com_resultado: 1,
            valor: 35,
            criado_em: "2026-12-20T12:00:00Z",
          },
        ],
        linhas: [{ ...LINHA_DE_EXEMPLO, linha: 2, lote_numero: "LOT-2026-0001" }],
      },
      {
        tipo: "linhas_nao_realizadas",
        linhas: [],
      },
    ],
    ...alteracoes,
  };
}
