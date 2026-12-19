import { TAMANHO_MAXIMO_DA_MENSAGEM } from "./constantes";
import { calcularDataNoFusoDoSistema, formatarData } from "./formatos";
import type { Perfil } from "./perfil";

/** Chat da solicitação (0014): mensagens de quem vê a solicitação, sem edição. */
export interface MensagemDoChat {
  id: string;
  solicitacaoId: string;
  autorId: string;
  autorNome: string | null;
  autorPerfil: Perfil | null;
  texto: string;
  criadaEm: string;
  eMinha: boolean;
}

export interface DiaDoChat {
  /** "AAAA-MM-DD" (Brasília). */
  dia: string;
  rotulo: string;
  mensagens: MensagemDoChat[];
}

const UM_DIA_EM_MS = 24 * 60 * 60 * 1000;

/** Hoje, Ontem ou a data. */
export function nomearDiaDoChat(dia: string, agora: Date): string {
  if (dia === calcularDataNoFusoDoSistema(agora)) return "Hoje";
  if (dia === calcularDataNoFusoDoSistema(new Date(agora.getTime() - UM_DIA_EM_MS))) return "Ontem";
  return formatarData(dia);
}

/** Agrupa por dia (Brasília), na ordem em que as mensagens vieram. */
export function agruparMensagensPorDia(
  mensagens: readonly MensagemDoChat[],
  agora: Date = new Date(),
): DiaDoChat[] {
  const dias: DiaDoChat[] = [];
  for (const mensagem of mensagens) {
    const dia = calcularDataNoFusoDoSistema(mensagem.criadaEm);
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === dia) ultimo.mensagens.push(mensagem);
    else dias.push({ dia, rotulo: nomearDiaDoChat(dia, agora), mensagens: [mensagem] });
  }
  return dias;
}

/** Igual a validar_mensagem (o banco revalida). null = pode enviar. */
export function validarTextoDaMensagem(texto: string): string | null {
  const limpo = texto.trim();
  if (limpo === "") return "Escreva a mensagem.";
  if (limpo.length > TAMANHO_MAXIMO_DA_MENSAGEM) {
    return `A mensagem passa de ${TAMANHO_MAXIMO_DA_MENSAGEM} caracteres.`;
  }
  return null;
}

/** Mensagem seguida do mesmo autor no mesmo dia: a bolha não repete o nome. */
export function calcularMensagemContinuaAnterior(
  anterior: MensagemDoChat | undefined,
  atual: MensagemDoChat,
): boolean {
  return anterior !== undefined && anterior.autorId === atual.autorId;
}
