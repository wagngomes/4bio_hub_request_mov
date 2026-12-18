import { formatarData, formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "./formatos";
import {
  APARENCIA_DO_STATUS_DA_LINHA,
  APARENCIA_DO_STATUS_DA_SOLICITACAO,
  STATUS_DA_LINHA,
  STATUS_DA_SOLICITACAO,
} from "./status";

/** Registro gravado pelo trigger de auditoria (antes e depois em JSON). */
export interface EventoDoHistorico {
  id: number;
  tabela: string;
  acao: "inclusao" | "alteracao" | "exclusao";
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
  usuarioNome: string | null;
  criadoEm: string;
}

export interface DescricaoDoEvento {
  titulo: string;
  detalhes: string[];
}

/** Traduz o código do CD em nome legível (a tela injeta a lista de CDs). */
export type NomearCd = (codigo: string) => string;

const TABELA_DA_SOLICITACAO = "solicitacao";
const TABELA_DA_LINHA = "solicitacao_item";

function lerTexto(registro: Record<string, unknown> | null, campo: string): string | null {
  const valor = registro?.[campo];
  if (valor === null || valor === undefined) return null;
  return String(valor);
}

function mudou(evento: EventoDoHistorico, campo: string): boolean {
  return lerTexto(evento.antes, campo) !== lerTexto(evento.depois, campo);
}

function rotuloDoStatusDaSolicitacao(valor: string | null): string {
  const status = STATUS_DA_SOLICITACAO.find((item) => item === valor);
  return status ? APARENCIA_DO_STATUS_DA_SOLICITACAO[status].rotulo : TEXTO_PARA_VALOR_AUSENTE;
}

function rotuloDoStatusDaLinha(valor: string | null): string {
  const status = STATUS_DA_LINHA.find((item) => item === valor);
  return status ? APARENCIA_DO_STATUS_DA_LINHA[status].rotulo : TEXTO_PARA_VALOR_AUSENTE;
}

function textoOuTraco(valor: string | null): string {
  return valor === null || valor.trim() === "" ? TEXTO_PARA_VALOR_AUSENTE : valor;
}

function quantidadeOuTraco(valor: string | null): string {
  return valor === null ? TEXTO_PARA_VALOR_AUSENTE : formatarNumero(Number(valor));
}

// ------------------------------------------------------------------ solicitação

function descreverAlteracaoDaSolicitacao(evento: EventoDoHistorico): DescricaoDoEvento {
  const { antes, depois } = evento;
  const detalhes: string[] = [];

  if (mudou(evento, "titulo")) {
    detalhes.push(
      `Título: ${textoOuTraco(lerTexto(antes, "titulo"))} → ${textoOuTraco(lerTexto(depois, "titulo"))}`,
    );
  }
  if (mudou(evento, "observacao")) {
    detalhes.push(`Observação: ${textoOuTraco(lerTexto(depois, "observacao"))}`);
  }

  const foiEnviada = lerTexto(antes, "numero") === null && lerTexto(depois, "numero") !== null;
  if (foiEnviada) {
    return { titulo: `Enviou a solicitação ${lerTexto(depois, "numero") ?? ""}`.trim(), detalhes };
  }

  const foiInativada =
    lerTexto(antes, "inativada_em") === null && lerTexto(depois, "inativada_em") !== null;
  if (foiInativada) {
    detalhes.push(`Motivo: ${textoOuTraco(lerTexto(depois, "motivo_inativacao"))}`);
    return { titulo: "Inativou a solicitação", detalhes };
  }

  if (mudou(evento, "status")) {
    detalhes.push(
      `Status: ${rotuloDoStatusDaSolicitacao(lerTexto(antes, "status"))} → ${rotuloDoStatusDaSolicitacao(lerTexto(depois, "status"))}`,
    );
  }
  const mudouSoOStatus = detalhes.length === 1 && mudou(evento, "status");
  return { titulo: mudouSoOStatus ? "Status atualizado" : "Alterou a solicitação", detalhes };
}

function descreverEventoDaSolicitacao(evento: EventoDoHistorico): DescricaoDoEvento {
  if (evento.acao === "inclusao") return { titulo: "Criou a solicitação", detalhes: [] };
  if (evento.acao === "exclusao") return { titulo: "Excluiu a solicitação", detalhes: [] };
  return descreverAlteracaoDaSolicitacao(evento);
}

// ------------------------------------------------------------------ linha

function resumirLinha(registro: Record<string, unknown> | null, nomearCd: NomearCd): string {
  const produto = lerTexto(registro, "produto_codigo") ?? TEXTO_PARA_VALOR_AUSENTE;
  const origem = nomearCd(lerTexto(registro, "origem_cd") ?? "");
  const destino = nomearCd(lerTexto(registro, "destino_cd") ?? "");
  const quantidade = quantidadeOuTraco(lerTexto(registro, "quantidade_solicitada"));
  return `Produto ${produto} · ${origem} → ${destino} · Qtd. ${quantidade}`;
}

function descreverAlteracaoDaLinha(evento: EventoDoHistorico, nomearCd: NomearCd): string[] {
  const { antes, depois } = evento;
  const detalhes: string[] = [];
  const de = (campo: string) => lerTexto(antes, campo);
  const para = (campo: string) => lerTexto(depois, campo);

  if (mudou(evento, "produto_codigo")) {
    detalhes.push(
      `Produto: ${textoOuTraco(de("produto_codigo"))} → ${textoOuTraco(para("produto_codigo"))}`,
    );
  }
  if (mudou(evento, "origem_cd")) {
    detalhes.push(
      `Origem: ${nomearCd(de("origem_cd") ?? "")} → ${nomearCd(para("origem_cd") ?? "")}`,
    );
  }
  if (mudou(evento, "destino_cd")) {
    detalhes.push(
      `Destino: ${nomearCd(de("destino_cd") ?? "")} → ${nomearCd(para("destino_cd") ?? "")}`,
    );
  }
  if (mudou(evento, "quantidade_solicitada")) {
    detalhes.push(
      `Quantidade: ${quantidadeOuTraco(de("quantidade_solicitada"))} → ${quantidadeOuTraco(para("quantidade_solicitada"))}`,
    );
  }
  if (mudou(evento, "status")) {
    detalhes.push(
      `Status: ${rotuloDoStatusDaLinha(de("status"))} → ${rotuloDoStatusDaLinha(para("status"))}`,
    );
  }
  if (mudou(evento, "quantidade_executada") && para("quantidade_executada") !== null) {
    detalhes.push(`Executado: ${quantidadeOuTraco(para("quantidade_executada"))}`);
  }
  if (mudou(evento, "executado_em") && para("executado_em") !== null) {
    detalhes.push(`Data da execução: ${formatarData(para("executado_em"))}`);
  }
  if (mudou(evento, "motivo") && para("motivo") !== null) {
    detalhes.push(`Motivo: ${textoOuTraco(para("motivo"))}`);
  }
  if (mudou(evento, "lote_id")) {
    detalhes.push(para("lote_id") === null ? "Saiu do lote" : "Entrou em um lote");
  }
  return detalhes;
}

function descreverEventoDaLinha(evento: EventoDoHistorico, nomearCd: NomearCd): DescricaoDoEvento {
  const registro = evento.depois ?? evento.antes;
  const numeroDaLinha = lerTexto(registro, "linha") ?? "";
  if (evento.acao === "inclusao") {
    return {
      titulo: `Incluiu a linha ${numeroDaLinha}`,
      detalhes: [resumirLinha(evento.depois, nomearCd)],
    };
  }
  if (evento.acao === "exclusao") {
    return {
      titulo: `Removeu a linha ${numeroDaLinha}`,
      detalhes: [resumirLinha(evento.antes, nomearCd)],
    };
  }
  return {
    titulo: `Alterou a linha ${numeroDaLinha}`,
    detalhes: descreverAlteracaoDaLinha(evento, nomearCd),
  };
}

// ------------------------------------------------------------------ entrada

const NOMEAR_CD_PELO_CODIGO: NomearCd = (codigo) => codigo;

/** Frase curta (título) e o que mudou (detalhes) para a aba Histórico. */
export function descreverEventoDoHistorico(
  evento: EventoDoHistorico,
  nomearCd: NomearCd = NOMEAR_CD_PELO_CODIGO,
): DescricaoDoEvento {
  if (evento.tabela === TABELA_DA_SOLICITACAO) return descreverEventoDaSolicitacao(evento);
  if (evento.tabela === TABELA_DA_LINHA) return descreverEventoDaLinha(evento, nomearCd);
  return { titulo: "Alteração registrada", detalhes: [] };
}
