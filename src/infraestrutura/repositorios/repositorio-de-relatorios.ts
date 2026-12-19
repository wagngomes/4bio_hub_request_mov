import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import {
  DIAS_DA_SEMANA,
  esquemaDosDadosGerados,
  TIPOS_DE_BLOCO,
  type DadosDoRelatorio,
  type DadosGeradosDoRelatorio,
  type DiaDaSemana,
  type Relatorio,
  type TipoDeBloco,
} from "@/dominio/relatorio";
import { traduzirErroDoBanco } from "./erros";

// A tabela e as RPCs da 0013 ainda não estão nos tipos gerados: até o Lovable
// aplicar a migration e regenerar os tipos, o acesso é sem tipo. O zod confere
// o que volta.
const clienteDosRelatorios = supabase as unknown as SupabaseClient;

const TAMANHO_DO_HORARIO = "HH:MM".length;

function calcularDiaConhecido(dia: number): dia is DiaDaSemana {
  return (DIAS_DA_SEMANA as readonly number[]).includes(dia);
}

function calcularBlocoConhecido(bloco: string): bloco is TipoDeBloco {
  return (TIPOS_DE_BLOCO as readonly string[]).includes(bloco);
}

const esquemaDoRelatorio = z
  .object({
    id: z.string(),
    nome: z.string(),
    destinatarios: z.array(z.string()),
    dias_da_semana: z.array(z.number()),
    horario: z.string(),
    blocos: z.array(z.string()),
    cds: z.array(z.string()),
    esta_ativo: z.boolean(),
    ultimo_envio_em: z.string().nullable(),
  })
  .transform((linha): Relatorio => ({
    id: linha.id,
    nome: linha.nome,
    destinatarios: linha.destinatarios,
    diasDaSemana: linha.dias_da_semana.filter(calcularDiaConhecido),
    // time do banco vem como "07:00:00".
    horario: linha.horario.slice(0, TAMANHO_DO_HORARIO),
    blocos: linha.blocos.filter(calcularBlocoConhecido),
    cds: linha.cds,
    estaAtivo: linha.esta_ativo,
    ultimoEnvioEm: linha.ultimo_envio_em,
  }));

/** RLS: só o admin lê. Em ordem de nome. */
export async function listarRelatorios(): Promise<Relatorio[]> {
  const { data, error } = await clienteDosRelatorios
    .from("relatorio")
    .select(
      "id, nome, destinatarios, dias_da_semana, horario, blocos, cds, esta_ativo, ultimo_envio_em",
    )
    .order("nome");
  if (error) throw traduzirErroDoBanco(error);
  return z.array(esquemaDoRelatorio).parse(data);
}

/** Cria (id null) ou altera. Devolve o id. */
export async function salvarRelatorio(dados: DadosDoRelatorio): Promise<string> {
  const { data, error } = await clienteDosRelatorios.rpc("salvar_relatorio", {
    id_do_relatorio: dados.id,
    nome: dados.nome,
    destinatarios: dados.destinatarios,
    dias_da_semana: dados.diasDaSemana,
    horario: dados.horario,
    blocos: dados.blocos,
    cds: dados.cds,
    esta_ativo: dados.estaAtivo,
  });
  if (error) throw traduzirErroDoBanco(error);
  return z.string().parse(data);
}

export async function excluirRelatorio(id: string): Promise<void> {
  const { error } = await clienteDosRelatorios.rpc("excluir_relatorio", { id_do_relatorio: id });
  if (error) throw traduzirErroDoBanco(error);
}

export interface PedidoDePrevia {
  id: string | null;
  nome: string;
  blocos: TipoDeBloco[];
  cds: string[];
}

/** Os dados como iriam no próximo envio (o que está na tela, sem salvar). */
export async function calcularPreviaDoRelatorio(
  pedido: PedidoDePrevia,
): Promise<DadosGeradosDoRelatorio> {
  const { data, error } = await clienteDosRelatorios.rpc("calcular_previa_do_relatorio", {
    id_do_relatorio: pedido.id,
    nome: pedido.nome,
    blocos: pedido.blocos,
    cds: pedido.cds,
  });
  if (error) throw traduzirErroDoBanco(error);
  return esquemaDosDadosGerados.parse(data);
}

/** Enfileira um envio de teste para os destinatários salvos. Devolve o id do e-mail. */
export async function enviarRelatorioAgora(id: string): Promise<string | null> {
  const { data, error } = await clienteDosRelatorios.rpc("enviar_relatorio_agora", {
    id_do_relatorio: id,
  });
  if (error) throw traduzirErroDoBanco(error);
  return z.object({ fila_email_id: z.string().nullable() }).parse(data).fila_email_id;
}
