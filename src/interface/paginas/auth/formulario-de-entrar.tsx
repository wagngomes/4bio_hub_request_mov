import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "@tanstack/react-router";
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
import { calcularDestinoDepoisDeEntrar } from "@/aplicacao/guardas-de-rota";
import { useEntrar } from "@/aplicacao/hooks/use-autenticacao";
import { esquemaDeEntrar, type DadosDeEntrar } from "@/dominio/autenticacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { CampoDeSenha } from "./campo-de-senha";

export function FormularioDeEntrar({ destino }: { destino?: string | undefined }) {
  const navegar = useNavigate();
  const entrar = useEntrar();
  const formulario = useForm<DadosDeEntrar>({
    resolver: zodResolver(esquemaDeEntrar),
    defaultValues: { email: "", senha: "" },
  });

  async function enviar(dados: DadosDeEntrar) {
    const usuario = await entrar.mutateAsync(dados);
    await navegar({ href: calcularDestinoDepoisDeEntrar(usuario, destino), replace: true });
  }

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((dados) => enviar(dados).catch(() => undefined))}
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
        <FormField
          control={formulario.control}
          name="senha"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Senha</FormLabel>
                <Link
                  to="/esqueci-senha"
                  className="text-xs text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <FormControl>
                <CampoDeSenha autoComplete="current-password" {...field} />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        <AvisoDeErro mensagem={entrar.isError ? obterMensagemDoErro(entrar.error) : null} />
        <BotaoDeEnvio estaEnviando={entrar.isPending}>Entrar</BotaoDeEnvio>
      </form>
    </Form>
  );
}
