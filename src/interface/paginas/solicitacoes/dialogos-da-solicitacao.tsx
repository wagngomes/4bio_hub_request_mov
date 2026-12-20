import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { Check, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  useEnviarSolicitacao,
  useInativarSolicitacao,
} from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { TEMPO_DO_AVISO_DE_COPIADO_EM_MS } from "@/dominio/constantes";
import { formatarMoeda, formatarNumero } from "@/dominio/formatos";
import {
  esquemaDaInativacao,
  type DadosDaInativacao,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";

interface PropriedadesDoDialogo {
  solicitacao: ResumoDaSolicitacao;
  estaAberto: boolean;
  aoFechar: () => void;
}

// ------------------------------------------------------------------ envio

interface PropriedadesDoDialogoDeEnvio extends PropriedadesDoDialogo {
  /** "Ver a solicitação" na tela de sucesso. Sem ela, o botão só fecha (já está na página). */
  aoVerASolicitacao?: (() => void) | undefined;
}

/** Confirma o envio e, depois, mostra o número gerado em destaque para copiar. */
export function DialogoDeEnvio({
  solicitacao,
  estaAberto,
  aoFechar,
  aoVerASolicitacao,
}: PropriedadesDoDialogoDeEnvio) {
  const enviar = useEnviarSolicitacao(solicitacao.id);
  const [numeroGerado, setNumeroGerado] = useState<string | null>(null);

  function fechar() {
    if (enviar.isPending) return;
    setNumeroGerado(null);
    enviar.reset();
    aoFechar();
  }

  return (
    <Dialog open={estaAberto} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent>
        {numeroGerado === null ? (
          <>
            <DialogHeader>
              <DialogTitle>Enviar a solicitação?</DialogTitle>
              <DialogDescription>
                {formatarNumero(solicitacao.quantidadeDeLinhas)} linhas ·{" "}
                {formatarMoeda(solicitacao.valorTotal)}. Depois do envio, a operação passa a ver a
                solicitação. Você ainda pode alterar as linhas pendentes que não estiverem em lote.
              </DialogDescription>
            </DialogHeader>
            <AvisoDeErro mensagem={enviar.isError ? obterMensagemDoErro(enviar.error) : null} />
            <DialogFooter>
              <Button variant="outline" onClick={fechar} disabled={enviar.isPending}>
                Cancelar
              </Button>
              <Button
                onClick={() =>
                  enviar.mutate(undefined, { onSuccess: (numero) => setNumeroGerado(numero) })
                }
                disabled={enviar.isPending}
              >
                {enviar.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
                Enviar
              </Button>
            </DialogFooter>
          </>
        ) : (
          <TelaDeSucessoDoEnvio
            numero={numeroGerado}
            aoVerASolicitacao={() => {
              fechar();
              aoVerASolicitacao?.();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TelaDeSucessoDoEnvio({
  numero,
  aoVerASolicitacao,
}: {
  numero: string;
  aoVerASolicitacao: () => void;
}) {
  const [foiCopiado, setFoiCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(numero);
      setFoiCopiado(true);
      setTimeout(() => setFoiCopiado(false), TEMPO_DO_AVISO_DE_COPIADO_EM_MS);
    } catch {
      toast.error("Não foi possível copiar. Selecione o número e copie.");
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <CheckCircle2 aria-hidden="true" className="size-12 text-status-sucesso" />
      <DialogHeader className="items-center text-center">
        <DialogTitle>Solicitação enviada</DialogTitle>
        <DialogDescription>Guarde o número para acompanhar.</DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2 rounded-xl border bg-muted/50 px-5 py-3">
        <span className="font-mono text-3xl font-bold tracking-tight select-all">{numero}</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void copiar()}
          aria-label="Copiar o número"
        >
          {foiCopiado ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </Button>
      </div>
      <div className="flex gap-2">
        <Link to="/inicio" className={buttonVariants({ variant: "outline" })}>
          Voltar ao início
        </Link>
        <Button onClick={aoVerASolicitacao}>Ver a solicitação</Button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ inativação

export function DialogoDeInativacao({ solicitacao, estaAberto, aoFechar }: PropriedadesDoDialogo) {
  const inativar = useInativarSolicitacao(solicitacao.id);
  const formulario = useForm<DadosDaInativacao>({
    resolver: zodResolver(esquemaDaInativacao),
    defaultValues: { motivo: "" },
  });

  function fechar() {
    if (inativar.isPending) return;
    formulario.reset();
    inativar.reset();
    aoFechar();
  }

  async function confirmar({ motivo }: DadosDaInativacao) {
    await inativar.mutateAsync(motivo);
    toast.success("Solicitação inativada.");
    fechar();
  }

  return (
    <Dialog open={estaAberto} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent>
        <Form {...formulario}>
          <form
            onSubmit={formulario.handleSubmit((dados) => confirmar(dados).catch(() => undefined))}
            className="space-y-4"
            noValidate
          >
            <DialogHeader>
              <DialogTitle>Inativar a solicitação?</DialogTitle>
              <DialogDescription>
                Nada é excluído: a solicitação fica inativa e o motivo vai para o histórico.
              </DialogDescription>
            </DialogHeader>
            <FormField
              control={formulario.control}
              name="motivo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo</FormLabel>
                  <FormControl>
                    <Textarea rows={3} autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <AvisoDeErro mensagem={inativar.isError ? obterMensagemDoErro(inativar.error) : null} />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={fechar}
                disabled={inativar.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="destructive" disabled={inativar.isPending}>
                {inativar.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
                Inativar
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
