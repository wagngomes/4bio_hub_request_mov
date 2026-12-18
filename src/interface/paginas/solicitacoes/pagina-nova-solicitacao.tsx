import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCriarSolicitacao } from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { LIMITE_DE_LINHAS_POR_SOLICITACAO } from "@/dominio/constantes";
import type { CabecalhoDaSolicitacao } from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { FormularioDoCabecalho } from "./formulario-do-cabecalho";

const CABECALHO_EM_BRANCO: CabecalhoDaSolicitacao = { titulo: "", observacao: "" };

/** Passo 1: cria o rascunho. As linhas entram na página da solicitação. */
export function PaginaNovaSolicitacao() {
  const criar = useCriarSolicitacao();
  const navegar = useNavigate();

  async function criarRascunho(cabecalho: CabecalhoDaSolicitacao) {
    try {
      const id = await criar.mutateAsync(cabecalho);
      toast.success("Rascunho criado. Agora inclua as linhas.");
      await navegar({ to: "/solicitacoes/$id", params: { id }, search: { adicionar: true } });
    } catch (erro) {
      toast.error(obterMensagemDoErro(erro));
      throw erro;
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nova solicitação</h1>
        <p className="text-sm text-muted-foreground">
          Dê um título. O número SOL-AAAA-NNNN é gerado quando você enviar.
        </p>
      </div>
      <Card>
        <CardHeader className="border-b bg-muted/50">
          <CardTitle className="text-base">Cabeçalho</CardTitle>
          <CardDescription>
            Depois de salvar, você inclui até {LIMITE_DE_LINHAS_POR_SOLICITACAO} linhas.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <FormularioDoCabecalho
            valoresIniciais={CABECALHO_EM_BRANCO}
            rotuloDoBotao="Salvar rascunho e incluir linhas"
            estaEnviando={criar.isPending}
            aoEnviar={criarRascunho}
          />
        </CardContent>
      </Card>
    </div>
  );
}
