import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useEnviarLinkDeRedefinicaoDeSenha } from "@/aplicacao/hooks/use-autenticacao";
import { esquemaDeEsqueciSenha, type DadosDeEsqueciSenha } from "@/dominio/autenticacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { CabecalhoDoCard, EstruturaDeAutenticacao } from "./estrutura-de-autenticacao";
import { LinkParaOLogin } from "./link-para-o-login";

export function PaginaEsqueciSenha() {
  const enviarLink = useEnviarLinkDeRedefinicaoDeSenha();
  const formulario = useForm<DadosDeEsqueciSenha>({
    resolver: zodResolver(esquemaDeEsqueciSenha),
    defaultValues: { email: "" },
  });

  return (
    <EstruturaDeAutenticacao>
      <CabecalhoDoCard
        titulo="Esqueci minha senha"
        descricao="Enviamos um link para você criar uma senha nova."
      />

      {enviarLink.isSuccess ? (
        // Mesma resposta exista ou não a conta: não revela quem está cadastrado.
        <div className="space-y-4 text-center" role="status">
          <MailCheck aria-hidden="true" className="mx-auto size-10 text-primary" />
          <p className="text-sm text-muted-foreground">
            Se houver uma conta para{" "}
            <span className="font-medium text-foreground">{enviarLink.variables.email}</span>, o
            link chega em alguns minutos. Confira também a caixa de spam.
          </p>
        </div>
      ) : (
        <Form {...formulario}>
          <form
            onSubmit={formulario.handleSubmit((dados) =>
              enviarLink.mutateAsync(dados).catch(() => undefined),
            )}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={formulario.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="email" inputMode="email" {...field} />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
            <AvisoDeErro
              mensagem={enviarLink.isError ? obterMensagemDoErro(enviarLink.error) : null}
            />
            <BotaoDeEnvio estaEnviando={enviarLink.isPending}>Enviar link</BotaoDeEnvio>
          </form>
        </Form>
      )}

      <div className="mt-6 text-center">
        <LinkParaOLogin />
      </div>
    </EstruturaDeAutenticacao>
  );
}
