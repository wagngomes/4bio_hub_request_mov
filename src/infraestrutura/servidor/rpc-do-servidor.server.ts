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
