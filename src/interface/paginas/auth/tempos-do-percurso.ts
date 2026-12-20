/**
 * Tempos do ponto que percorre o fluxo animado da tela de aguardando: ele para
 * um pouco em cada etapa e anda entre elas com velocidade constante.
 * Saída no formato do <animateMotion> (keyPoints e keyTimes, de 0 a 1) e o
 * instante de chegada em cada etapa (para sincronizar o destaque da etapa).
 */
export interface TemposDoPercurso {
  pontos: number[];
  tempos: number[];
  chegadas: number[];
}

const CASAS_DECIMAIS = 4;

function arredondar(valor: number): number {
  const fator = 10 ** CASAS_DECIMAIS;
  return Math.round(valor * fator) / fator;
}

/**
 * @param posicoesDasParadas posição de cada etapa no caminho (fração de 0 a 1, crescente)
 * @param fracaoParadaPorEtapa parte do tempo total que o ponto fica parado em cada etapa
 */
export function calcularTemposDoPercurso(
  posicoesDasParadas: readonly number[],
  fracaoParadaPorEtapa: number,
): TemposDoPercurso {
  const primeira = posicoesDasParadas[0] ?? 0;
  const ultima = posicoesDasParadas[posicoesDasParadas.length - 1] ?? 1;
  const distanciaTotal = ultima - primeira || 1;
  const fracaoEmMovimento = 1 - posicoesDasParadas.length * fracaoParadaPorEtapa;

  const pontos: number[] = [];
  const tempos: number[] = [];
  const chegadas: number[] = [];
  let instante = 0;

  posicoesDasParadas.forEach((posicao, indice) => {
    if (indice > 0) {
      const anterior = posicoesDasParadas[indice - 1] ?? posicao;
      instante += (fracaoEmMovimento * (posicao - anterior)) / distanciaTotal;
    }
    chegadas.push(arredondar(instante));
    pontos.push(arredondar(posicao));
    tempos.push(arredondar(instante));
    instante += fracaoParadaPorEtapa;
    pontos.push(arredondar(posicao));
    tempos.push(arredondar(instante));
  });

  // O último tempo é exatamente 1 (exigência do keyTimes), sem resto de arredondamento.
  if (tempos.length > 0) tempos[tempos.length - 1] = 1;
  return { pontos, tempos, chegadas };
}
