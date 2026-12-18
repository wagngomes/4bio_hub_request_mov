import { Keyboard, Upload } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CentroDeDistribuicao } from "@/dominio/administracao";
import {
  calcularLinhasRestantes,
  formatarContadorDeLinhas,
  type LinhaDaSolicitacao,
} from "@/dominio/solicitacao";
import { cn } from "@/lib/utils";
import { FormularioDeLinha } from "./formulario-de-linha";
import { ImportadorDeLinhas } from "./importador-de-linhas";

interface PropriedadesDoDialogoDeItens {
  estaAberto: boolean;
  aoFechar: () => void;
  idDaSolicitacao: string;
  quantidadeDeLinhas: number;
  cds: readonly CentroDeDistribuicao[];
}

/** Modal "Adicionar itens" (PRD Parte E): digitar ou importar CSV. */
export function DialogoDeItens({
  estaAberto,
  aoFechar,
  idDaSolicitacao,
  quantidadeDeLinhas,
  cds,
}: PropriedadesDoDialogoDeItens) {
  const estaCheia = calcularLinhasRestantes(quantidadeDeLinhas) === 0;

  return (
    <Dialog open={estaAberto} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-8">
            <DialogTitle>Adicionar itens</DialogTitle>
            <span
              className={cn(
                "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium tabular-nums",
                estaCheia && "bg-status-pendencia/12 text-status-pendencia",
              )}
              aria-live="polite"
            >
              {formatarContadorDeLinhas(quantidadeDeLinhas)} linhas
            </span>
          </div>
          <DialogDescription>
            {estaCheia
              ? "A solicitação chegou ao limite de linhas."
              : "Cada linha é gravada assim que você tecla Enter na quantidade."}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="digitar">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="digitar">
              <Keyboard aria-hidden="true" />
              Digitar
            </TabsTrigger>
            <TabsTrigger value="importar">
              <Upload aria-hidden="true" />
              Importar CSV
            </TabsTrigger>
          </TabsList>
          <TabsContent value="digitar" className="pt-4">
            <FormularioDeLinha
              idDaSolicitacao={idDaSolicitacao}
              cds={cds}
              estaBloqueado={estaCheia}
            />
          </TabsContent>
          <TabsContent value="importar" className="pt-4">
            <ImportadorDeLinhas
              idDaSolicitacao={idDaSolicitacao}
              quantidadeDeLinhas={quantidadeDeLinhas}
              aoConcluir={aoFechar}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

interface PropriedadesDoDialogoDeEdicaoDeLinha {
  linha: LinhaDaSolicitacao | null;
  aoFechar: () => void;
  idDaSolicitacao: string;
  cds: readonly CentroDeDistribuicao[];
}

export function DialogoDeEdicaoDeLinha({
  linha,
  aoFechar,
  idDaSolicitacao,
  cds,
}: PropriedadesDoDialogoDeEdicaoDeLinha) {
  return (
    <Dialog open={linha !== null} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Alterar a linha {linha?.linha}</DialogTitle>
          <DialogDescription>
            Produto, rota e quantidade. O CMV só muda se o produto mudar.
          </DialogDescription>
        </DialogHeader>
        {linha && (
          <FormularioDeLinha
            key={linha.id}
            idDaSolicitacao={idDaSolicitacao}
            cds={cds}
            linhaEmEdicao={linha}
            aoGravar={aoFechar}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
