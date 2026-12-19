import { ClipboardPaste, Keyboard, Upload } from "lucide-react";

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
import {
  CabecalhoDoDialogo,
  CLASSE_DO_DIALOGO_COM_CABECALHO,
  SeloDoCabecalho,
} from "@/interface/comum/cabecalho-do-dialogo";
import { cn } from "@/lib/utils";
import { ColagemDeLinhas } from "./colagem-de-linhas";
import { FormularioDeLinha } from "./formulario-de-linha";
import { ImportadorDeLinhas } from "./importador-de-linhas";

interface PropriedadesDoDialogoDeItens {
  estaAberto: boolean;
  aoFechar: () => void;
  idDaSolicitacao: string;
  quantidadeDeLinhas: number;
  cds: readonly CentroDeDistribuicao[];
}

/** Modal "Adicionar itens" (PRD Parte E): digitar, colar do Excel ou importar CSV. */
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
      <DialogContent
        className={cn(
          "max-h-[90dvh] overflow-y-auto sm:max-w-4xl",
          CLASSE_DO_DIALOGO_COM_CABECALHO,
        )}
      >
        <CabecalhoDoDialogo
          titulo="Adicionar itens"
          descricao={
            estaCheia
              ? "A solicitação chegou ao limite de linhas."
              : "Digite, cole do Excel ou importe um CSV. Cada linha é gravada assim que entra."
          }
          complemento={
            <SeloDoCabecalho estaEmAlerta={estaCheia}>
              {formatarContadorDeLinhas(quantidadeDeLinhas)} linhas
            </SeloDoCabecalho>
          }
        />

        <Tabs defaultValue="digitar">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="digitar">
              <Keyboard aria-hidden="true" />
              Digitar
            </TabsTrigger>
            <TabsTrigger value="colar">
              <ClipboardPaste aria-hidden="true" />
              Colar do Excel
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
          <TabsContent value="colar" className="pt-4">
            <ColagemDeLinhas
              idDaSolicitacao={idDaSolicitacao}
              quantidadeDeLinhas={quantidadeDeLinhas}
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
