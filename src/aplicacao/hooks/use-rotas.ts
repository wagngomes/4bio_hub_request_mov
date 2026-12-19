import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { RotaParaGravar } from "@/dominio/rota";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  importarRotas,
  listarRotas,
  salvarRota,
  simularImportacaoDeRotas,
} from "@/infraestrutura/repositorios/repositorio-de-rotas";

const CHAVE_DAS_ROTAS = ["rotas"] as const;

export function useRotas() {
  return useQuery({ queryKey: CHAVE_DAS_ROTAS, queryFn: listarRotas });
}

export function useSalvarRota() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (rota: RotaParaGravar) => salvarRota(rota),
    onSuccess: () => toast.success("Rota salva."),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_ROTAS }),
  });
}

export function useSimularImportacaoDeRotas() {
  return useMutation({
    mutationFn: (rotas: readonly RotaParaGravar[]) => simularImportacaoDeRotas(rotas),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
  });
}

export function useImportarRotas() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (rotas: readonly RotaParaGravar[]) => importarRotas(rotas),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_ROTAS }),
  });
}
