import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Rota, RotaParaGravar } from "@/dominio/rota";
import { traduzirErroDoBanco } from "./erros";

// A tabela e as RPCs da 0015 ainda não estão nos tipos gerados: até o Lovable
// aplicar a migration e regenerar os tipos, o acesso é sem tipo. O zod confere
// o que volta.
const clienteDasRotas = supabase as unknown as SupabaseClient;

const esquemaDaRota = z
  .object({
    id: z.string(),
    origem_cd: z.string(),
    destino_cd: z.string(),
    esta_habilitada: z.boolean(),
    sla_em_dias_uteis: z.number().nullable(),
  })
  .transform((linha): Rota => ({
    id: linha.id,
    origemCd: linha.origem_cd,
    destinoCd: linha.destino_cd,
    estaHabilitada: linha.esta_habilitada,
    slaEmDiasUteis: linha.sla_em_dias_uteis,
  }));

export async function listarRotas(): Promise<Rota[]> {
  const { data, error } = await clienteDasRotas
    .from("rota")
    .select("id, origem_cd, destino_cd, esta_habilitada, sla_em_dias_uteis")
    .order("origem_cd")
    .order("destino_cd");
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDaRota).parse(data);
}

const esquemaDoResultadoDaImportacao = z.object({
  ok: z.boolean(),
  erros: z.array(
    z.object({ indice: z.number().nullable(), codigo: z.string(), mensagem: z.string() }),
  ),
  novas: z.coerce.number(),
  alteradas: z.coerce.number(),
});
export type ResultadoDaImportacaoDeRotas = z.infer<typeof esquemaDoResultadoDaImportacao>;

function converterParaOBanco(rotas: readonly RotaParaGravar[]) {
  return rotas.map((rota) => ({
    origem: rota.origem,
    destino: rota.destino,
    esta_habilitada: rota.estaHabilitada,
    sla_em_dias_uteis: rota.slaEmDiasUteis,
  }));
}

/** Prévia: erros por linha (indice 1..n na ordem enviada) e quantas são novas. */
export async function simularImportacaoDeRotas(
  rotas: readonly RotaParaGravar[],
): Promise<ResultadoDaImportacaoDeRotas> {
  const { data, error } = await clienteDasRotas.rpc("simular_importacao_de_rotas", {
    rotas: converterParaOBanco(rotas),
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDoResultadoDaImportacao.parse(data);
}

/** Tudo ou nada. */
export async function importarRotas(
  rotas: readonly RotaParaGravar[],
): Promise<ResultadoDaImportacaoDeRotas> {
  const { data, error } = await clienteDasRotas.rpc("importar_rotas", {
    rotas: converterParaOBanco(rotas),
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDoResultadoDaImportacao.parse(data);
}

export async function salvarRota(rota: RotaParaGravar): Promise<void> {
  const { error } = await clienteDasRotas.rpc("salvar_rota", {
    origem: rota.origem,
    destino: rota.destino,
    esta_habilitada: rota.estaHabilitada,
    sla_em_dias_uteis: rota.slaEmDiasUteis,
  });
  if (error) throw traduzirErroDoBanco(error);
}
