import { useQuery } from "@tanstack/react-query";

import { obterDadosDoPainel } from "@/infraestrutura/repositorios/repositorio-do-painel";

export const CHAVE_DO_PAINEL = ["painel"] as const;

/** Uma leitura só; trocar o período não busca de novo (o recorte é na tela). */
export function useDadosDoPainel() {
  return useQuery({ queryKey: CHAVE_DO_PAINEL, queryFn: obterDadosDoPainel });
}
