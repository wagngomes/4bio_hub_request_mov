import { TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES } from "./constantes";

/** Regras dos arquivos importados (PRD B6). */

export const EXTENSOES_DE_CSV = [".csv"] as const;
export const TIPO_DE_CONTEUDO_DO_CSV = "text/csv";
const BYTES_POR_MEGABYTE = 1024 * 1024;

/** Erro amigável antes de qualquer leitura, ou null se o arquivo pode seguir. */
export function validarArquivoDeImportacao(
  arquivo: { name: string; size: number },
  extensoesAceitas: readonly string[],
): string | null {
  const nome = arquivo.name.toLowerCase();
  if (!extensoesAceitas.some((extensao) => nome.endsWith(extensao))) {
    return `Envie um arquivo ${extensoesAceitas.join(" ou ")}.`;
  }
  if (arquivo.size === 0) return "O arquivo está vazio.";
  if (arquivo.size > TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES) {
    const limiteEmMegabytes = TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES / BYTES_POR_MEGABYTE;
    return `O arquivo passa de ${limiteEmMegabytes} MB.`;
  }
  return null;
}

/** Nome seguro para o Storage: sem acento, espaço ou símbolo. */
export function normalizarNomeDoArquivo(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** produtos/{AAAA}/{MM}/{AAAAMMDDTHHMMSS}-{nome}.csv (horário UTC). */
export function montarCaminhoDoArquivoDeProdutos(instante: Date, nomeDoArquivo: string): string {
  const iso = instante.toISOString();
  const ano = iso.slice(0, 4);
  const mes = iso.slice(5, 7);
  const marcaDeTempo = iso.slice(0, 19).replace(/[-:]/g, "");
  return `produtos/${ano}/${mes}/${marcaDeTempo}-${normalizarNomeDoArquivo(nomeDoArquivo)}`;
}

/** [1..7] em lotes de 3 → [[1,2,3],[4,5,6],[7]]. */
export function dividirEmLotes<Item>(itens: readonly Item[], tamanhoDoLote: number): Item[][] {
  const lotes: Item[][] = [];
  for (let inicio = 0; inicio < itens.length; inicio += tamanhoDoLote) {
    lotes.push(itens.slice(inicio, inicio + tamanhoDoLote));
  }
  return lotes;
}

// ------------------------------------------------------- prévia da importação

export type SituacaoNaPrevia = "novo" | "alterado" | "sem_alteracao" | "erro";

export interface LinhaDaPrevia {
  /** Linha do arquivo (a 1 é o cabeçalho). */
  numeroDaLinha: number;
  codigo: number | null;
  situacao: SituacaoNaPrevia;
  colunasAlteradas: string[];
  erro: string | null;
}

export interface ResumoDaPrevia {
  novos: number;
  alterados: number;
  semAlteracao: number;
  erros: number;
}

export function calcularResumoDaPrevia(linhas: readonly LinhaDaPrevia[]): ResumoDaPrevia {
  const contar = (situacao: SituacaoNaPrevia) =>
    linhas.filter((linha) => linha.situacao === situacao).length;
  return {
    novos: contar("novo"),
    alterados: contar("alterado"),
    semAlteracao: contar("sem_alteracao"),
    erros: contar("erro"),
  };
}

/** Só vale gravar o que é novo ou mudou; linhas com erro ficam de fora. */
export function calcularLinhaDeveSerGravada(linha: LinhaDaPrevia): boolean {
  return linha.situacao === "novo" || linha.situacao === "alterado";
}
