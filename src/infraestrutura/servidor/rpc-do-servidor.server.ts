import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Só no servidor: chama, com a service role, funções que só ela executa.

type ResultadoDaRpc = { data: unknown; error: { message: string } | null };

// As RPCs da 0007 e da 0008 entram nos tipos gerados depois que o Lovable
// aplicar as migrations; até lá, a chamada passa sem o tipo da função.
export async function chamarRpcDoServidor(
  nome: string,
  argumentos: Record<string, unknown> = {},
): Promise<unknown> {
  const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
    nome: string,
    argumentos: Record<string, unknown>,
  ) => PromiseLike<ResultadoDaRpc>;
  const { data, error } = await rpc(nome, argumentos);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data;
}
