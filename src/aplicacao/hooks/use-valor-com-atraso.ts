import { useEffect, useState } from "react";

/** Devolve o valor só depois que ele para de mudar (ex.: busca enquanto digita). */
export function useValorComAtraso<Valor>(valor: Valor, atrasoEmMs: number): Valor {
  const [valorComAtraso, setValorComAtraso] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setValorComAtraso(valor), atrasoEmMs);
    return () => clearTimeout(temporizador);
  }, [valor, atrasoEmMs]);
  return valorComAtraso;
}
