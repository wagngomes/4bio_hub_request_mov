import {
  Bell,
  MailPlus,
  Route,
  MailWarning,
  Package,
  Settings,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ABAS_DA_ADMINISTRACAO,
  ROTULO_DA_ABA,
  type AbaDaAdministracao,
} from "@/dominio/administracao";
import { AbaDeCds } from "./aba-de-cds";
import { AbaDeConfiguracoes } from "./aba-de-configuracoes";
import { AbaDeEmailsComErro } from "./aba-de-emails-com-erro";
import { AbaDeEmailsPorCd } from "./aba-de-emails-por-cd";
import { AbaDeRotas } from "./rotas/aba-de-rotas";
import { AbaDeNotificacoes } from "./aba-de-notificacoes";
import { AbaDeUsuarios } from "./aba-de-usuarios";
import { AbaDeProdutos } from "./produtos/aba-de-produtos";

const ICONE_DA_ABA: Record<AbaDaAdministracao, LucideIcon> = {
  usuarios: Users,
  notificacoes: Bell,
  emails_por_cd: MailPlus,
  rotas: Route,
  cds: Warehouse,
  produtos: Package,
  emails: MailWarning,
  configuracoes: Settings,
};

interface PropriedadesDaPaginaDeAdministracao {
  abaAtiva: AbaDaAdministracao;
  aoTrocarDeAba: (aba: AbaDaAdministracao) => void;
  idDoUsuarioAtual: string;
}

export function PaginaDeAdministracao({
  abaAtiva,
  aoTrocarDeAba,
  idDoUsuarioAtual,
}: PropriedadesDaPaginaDeAdministracao) {
  return (
    <Tabs value={abaAtiva} onValueChange={(aba) => aoTrocarDeAba(aba as AbaDaAdministracao)}>
      <TabsList className="mb-4 h-auto flex-wrap">
        {ABAS_DA_ADMINISTRACAO.map((aba) => {
          const Icone = ICONE_DA_ABA[aba];
          return (
            <TabsTrigger key={aba} value={aba} className="gap-1.5">
              <Icone aria-hidden="true" className="size-4" />
              {ROTULO_DA_ABA[aba]}
            </TabsTrigger>
          );
        })}
      </TabsList>
      <TabsContent value="usuarios">
        <AbaDeUsuarios idDoUsuarioAtual={idDoUsuarioAtual} />
      </TabsContent>
      <TabsContent value="notificacoes">
        <AbaDeNotificacoes />
      </TabsContent>
      <TabsContent value="emails_por_cd">
        <AbaDeEmailsPorCd />
      </TabsContent>
      <TabsContent value="cds">
        <AbaDeCds />
      </TabsContent>
      <TabsContent value="rotas">
        <AbaDeRotas />
      </TabsContent>
      <TabsContent value="produtos">
        <AbaDeProdutos />
      </TabsContent>
      <TabsContent value="emails">
        <AbaDeEmailsComErro />
      </TabsContent>
      <TabsContent value="configuracoes">
        <AbaDeConfiguracoes />
      </TabsContent>
    </Tabs>
  );
}
