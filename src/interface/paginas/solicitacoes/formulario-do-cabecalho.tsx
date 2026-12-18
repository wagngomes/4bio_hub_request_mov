import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  esquemaDoCabecalhoDaSolicitacao,
  type CabecalhoDaSolicitacao,
} from "@/dominio/solicitacao";

interface PropriedadesDoFormularioDoCabecalho {
  valoresIniciais: CabecalhoDaSolicitacao;
  rotuloDoBotao: string;
  estaEnviando: boolean;
  estaTravado?: boolean;
  aoEnviar: (cabecalho: CabecalhoDaSolicitacao) => Promise<unknown>;
}

/** Título e observação. Na edição, o botão só liga quando algo mudou. */
export function FormularioDoCabecalho({
  valoresIniciais,
  rotuloDoBotao,
  estaEnviando,
  estaTravado = false,
  aoEnviar,
}: PropriedadesDoFormularioDoCabecalho) {
  const formulario = useForm<CabecalhoDaSolicitacao>({
    resolver: zodResolver(esquemaDoCabecalhoDaSolicitacao),
    values: valoresIniciais,
  });

  async function enviar(cabecalho: CabecalhoDaSolicitacao) {
    await aoEnviar(cabecalho);
    formulario.reset(cabecalho);
  }

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((cabecalho) => enviar(cabecalho).catch(() => undefined))}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={formulario.control}
          name="titulo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Título</FormLabel>
              <FormControl>
                <Input
                  placeholder="Ex.: Reposição de refrigerados para SP"
                  disabled={estaTravado}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={formulario.control}
          name="observacao"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Observação <span className="font-normal text-muted-foreground">(opcional)</span>
              </FormLabel>
              <FormControl>
                <Textarea rows={3} disabled={estaTravado} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {!estaTravado && (
          <div className="flex justify-end">
            <Button type="submit" disabled={estaEnviando || !formulario.formState.isDirty}>
              {estaEnviando && <Loader2 aria-hidden="true" className="animate-spin" />}
              {rotuloDoBotao}
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
