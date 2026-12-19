import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

// Só no servidor: chama, com a service role, funções que só ela executa.

type FuncoesDoBanco = Database["public"]["Functions"];

export async function chamarRpcDoServidor<Nome extends keyof FuncoesDoBanco>(
  nome: Nome,
  argumentos: FuncoesDoBanco[Nome]["Args"],
): Promise<FuncoesDoBanco[Nome]["Returns"]> {
  const { data, error } = await supabaseAdmin.rpc(nome, argumentos as never);
  if (error) throw new Error(`${String(nome)}: ${error.message}`);
  return data as FuncoesDoBanco[Nome]["Returns"];
}

/**
 * Para funções novas que ainda não estão em types.ts (o Lovable regenera os
 * tipos ao aplicar a migration). O retorno é validado por quem chama.
 */
export async function chamarRpcDoServidorSemTipo(
  nome: string,
  argumentos: Record<string, unknown> = {},
): Promise<unknown> {
  const { data, error } = await (
    supabaseAdmin.rpc as unknown as (
      nome: string,
      argumentos: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>
  )(nome, argumentos);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data;
}
