import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useCriarConta, useDominiosPermitidos } from "@/aplicacao/hooks/use-autenticacao";
import {
  criarEsquemaDeCriarConta,
  formatarDominiosParaExibicao,
  MENSAGEM_DE_SENHA_CURTA,
  type DadosDeCriarConta,
} from "@/dominio/autenticacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { CampoDeSenha } from "./campo-de-senha";

const DOMINIOS_AINDA_NAO_CARREGADOS: readonly string[] = [];

export function FormularioDeCriarConta({ aoVoltarParaEntrar }: { aoVoltarParaEntrar: () => void }) {
  const criarConta = useCriarConta();
  const { data: dominiosPermitidos = DOMINIOS_AINDA_NAO_CARREGADOS } = useDominiosPermitidos();
  const esquema = useMemo(() => criarEsquemaDeCriarConta(dominiosPermitidos), [dominiosPermitidos]);

  const formulario = useForm<DadosDeCriarConta>({
    resolver: zodResolver(esquema),
    defaultValues: { nome: "", email: "", senha: "", confirmacaoDaSenha: "" },
  });

  if (criarConta.isSuccess) {
    return (
      <div className="space-y-4 text-center" role="status">
        <MailCheck aria-hidden="true" className="mx-auto size-10 text-primary" />
        <p className="font-semibold">Enviamos um link de confirmação para seu e-mail.</p>
        <p className="text-sm text-muted-foreground">
          Abra a mensagem enviada para{" "}
          <span className="font-medium text-foreground">{criarConta.variables.email}</span> e clique
          no link para ativar a conta. Depois, um administrador libera o seu acesso.
        </p>
        <Button variant="outline" className="w-full" onClick={aoVoltarParaEntrar}>
          Voltar para Entrar
        </Button>
      </div>
    );
  }

  const dicaDoEmail =
    dominiosPermitidos.length > 0
      ? `Use seu e-mail corporativo ${formatarDominiosParaExibicao(dominiosPermitidos)}.`
      : "Use seu e-mail corporativo.";

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((dados) =>
          criarConta.mutateAsync(dados).catch(() => undefined),
        )}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={formulario.control}
          name="nome"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome</FormLabel>
              <FormControl>
                <Input autoComplete="name" {...field} />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <FormField
          control={formulario.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>E-mail</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" inputMode="email" {...field} />
              </FormControl>
              <FormDescription className="text-xs">{dicaDoEmail}</FormDescription>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <FormField
          control={formulario.control}
          name="senha"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha</FormLabel>
              <FormControl>
                <CampoDeSenha autoComplete="new-password" {...field} />
              </FormControl>
              <FormDescription className="text-xs">{MENSAGEM_DE_SENHA_CURTA}</FormDescription>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <FormField
          control={formulario.control}
          name="confirmacaoDaSenha"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirme a senha</FormLabel>
              <FormControl>
                <CampoDeSenha autoComplete="new-password" {...field} />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        <AvisoDeErro mensagem={criarConta.isError ? obterMensagemDoErro(criarConta.error) : null} />
        <BotaoDeEnvio estaEnviando={criarConta.isPending}>Criar conta</BotaoDeEnvio>
      </form>
    </Form>
  );
}
