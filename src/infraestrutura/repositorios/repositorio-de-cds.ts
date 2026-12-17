import { supabase } from "@/integrations/supabase/client";
import type { CentroDeDistribuicao, DadosDoCd } from "@/dominio/administracao";
import { traduzirErroDoBanco } from "./erros";

export async function listarCds(): Promise<CentroDeDistribuicao[]> {
  const { data, error } = await supabase
    .from("cd")
    .select("codigo, sigla, nome, uf, esta_ativo")
    .order("codigo");
  if (error) throw traduzirErroDoBanco(error);
  return data.map((linha) => ({
    codigo: linha.codigo,
    sigla: linha.sigla,
    nome: linha.nome,
    uf: linha.uf,
    estaAtivo: linha.esta_ativo,
  }));
}

/** Cria (eNovo) ou edita um CD. Devolve o código normalizado pelo banco. */
export async function salvarCd(dados: DadosDoCd, eNovo: boolean): Promise<string> {
  const { data, error } = await supabase.rpc("salvar_cd", {
    codigo: dados.codigo,
    sigla: dados.sigla,
    nome: dados.nome,
    uf: dados.uf,
    esta_ativo: dados.estaAtivo,
    e_novo: eNovo,
  });
  if (error) throw traduzirErroDoBanco(error);
  return data;
}
