import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CabecalhoDoCard, EstruturaDeAutenticacao } from "./estrutura-de-autenticacao";
import { FormularioDeCriarConta } from "./formulario-de-criar-conta";
import { FormularioDeEntrar } from "./formulario-de-entrar";

type AbaDoLogin = "entrar" | "criar-conta";

export function PaginaDeLogin({ destino }: { destino?: string | undefined }) {
  const [abaAtiva, setAbaAtiva] = useState<AbaDoLogin>("entrar");

  return (
    <EstruturaDeAutenticacao>
      <CabecalhoDoCard titulo="Bem-vindo" descricao="Entre com seu e-mail corporativo." />
      <Tabs value={abaAtiva} onValueChange={(aba) => setAbaAtiva(aba as AbaDoLogin)}>
        <TabsList className="mb-6 grid w-full grid-cols-2">
          <TabsTrigger value="entrar">Entrar</TabsTrigger>
          <TabsTrigger value="criar-conta">Criar conta</TabsTrigger>
        </TabsList>
        <TabsContent value="entrar">
          <FormularioDeEntrar destino={destino} />
        </TabsContent>
        <TabsContent value="criar-conta">
          <FormularioDeCriarConta aoVoltarParaEntrar={() => setAbaAtiva("entrar")} />
        </TabsContent>
      </Tabs>
    </EstruturaDeAutenticacao>
  );
}
