import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { useDesfazerExecucao } from "@/aplicacao/hooks/use-operacao";
import { esquemaDoDesfazer, type DadosDoDesfazer, type ResumoDaExecucao } from "@/dominio/operacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";

interface PropriedadesDoDialogoDeDesfazer {
  /** null = diálogo fechado. */
  execucao: ResumoDaExecucao | null;
  aoFechar: () => void;
}

/** Desfazer importação: as linhas voltam a "em processamento" e a execução fica estornada. */
export function DialogoDeDesfazer({ execucao, aoFechar }: PropriedadesDoDialogoDeDesfazer) {
  const desfazer = useDesfazerExecucao();
  const formulario = useForm<DadosDoDesfazer>({
    resolver: zodResolver(esquemaDoDesfazer),
    defaultValues: { motivo: "" },
  });

  function fechar() {
    if (desfazer.isPending) return;
    formulario.reset();
    desfazer.reset();
    aoFechar();
  }

  async function confirmar({ motivo }: DadosDoDesfazer) {
    if (!execucao) return;
    await desfazer.mutateAsync({ idDaExecucao: execucao.id, motivo });
    toast.success("Importação desfeita. As linhas voltaram para o lote.");
    fechar();
  }

  return (
    <Dialog open={execucao !== null} onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent>
        <Form {...formulario}>
          <form
            onSubmit={formulario.handleSubmit((dados) => confirmar(dados).catch(() => undefined))}
            className="space-y-4"
            noValidate
          >
            <DialogHeader>
              <DialogTitle>
                Desfazer a importação <span className="font-mono">{execucao?.numero}</span>?
              </DialogTitle>
              <DialogDescription>
                Os resultados desta importação são apagados das linhas, que voltam a ficar em
                processamento no lote. O registro da importação continua no histórico.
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
            <AvisoDeErro mensagem={desfazer.isError ? obterMensagemDoErro(desfazer.error) : null} />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={fechar}
                disabled={desfazer.isPending}
              >
                Voltar
              </Button>
              <Button type="submit" variant="destructive" disabled={desfazer.isPending}>
                {desfazer.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
                Desfazer
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
