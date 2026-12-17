import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";

import { buttonVariants } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useRedefinirSenha } from "@/aplicacao/hooks/use-autenticacao";
import {
  esquemaDeRedefinirSenha,
  MENSAGEM_DE_SENHA_CURTA,
  type DadosDeRedefinirSenha,
} from "@/dominio/autenticacao";
import { calcularCaminhoInicialDoUsuario } from "@/dominio/navegacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { CampoDeSenha } from "./campo-de-senha";
import { CabecalhoDoCard, EstruturaDeAutenticacao } from "./estrutura-de-autenticacao";
import { LinkParaOLogin } from "./link-para-o-login";

/** Destino do link do e-mail de redefinição. O link abre uma sessão temporária. */
export function PaginaRedefinirSenha({ possuiSessao }: { possuiSessao: boolean }) {
  return (
    <EstruturaDeAutenticacao>
      <CabecalhoDoCard
        titulo="Criar senha nova"
        descricao="Escolha a senha que vai usar daqui em diante."
      />
      {possuiSessao ? <FormularioDeRedefinirSenha /> : <AvisoDeLinkInvalido />}
    </EstruturaDeAutenticacao>
  );
}

function AvisoDeLinkInvalido() {
  return (
    <div className="space-y-4 text-center">
      <AvisoDeErro mensagem="O link expirou ou já foi usado. Peça um novo." />
      <Link to="/esqueci-senha" className={buttonVariants({ className: "w-full" })}>
        Pedir um link novo
      </Link>
      <LinkParaOLogin />
    </div>
  );
}

function FormularioDeRedefinirSenha() {
  const navegar = useNavigate();
  const redefinirSenha = useRedefinirSenha();
  const formulario = useForm<DadosDeRedefinirSenha>({
    resolver: zodResolver(esquemaDeRedefinirSenha),
    defaultValues: { senha: "", confirmacaoDaSenha: "" },
  });

  async function enviar(dados: DadosDeRedefinirSenha) {
    const usuario = await redefinirSenha.mutateAsync(dados);
    await navegar({ href: calcularCaminhoInicialDoUsuario(usuario), replace: true });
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
          name="senha"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha nova</FormLabel>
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
              <FormLabel>Confirme a senha nova</FormLabel>
              <FormControl>
                <CampoDeSenha autoComplete="new-password" {...field} />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />
        <AvisoDeErro
          mensagem={redefinirSenha.isError ? obterMensagemDoErro(redefinirSenha.error) : null}
        />
        <BotaoDeEnvio estaEnviando={redefinirSenha.isPending}>Salvar senha</BotaoDeEnvio>
      </form>
    </Form>
  );
}
