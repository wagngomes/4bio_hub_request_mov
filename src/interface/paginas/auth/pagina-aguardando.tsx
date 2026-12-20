import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Hourglass, ShieldOff } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useSair } from "@/aplicacao/hooks/use-autenticacao";
import { CHAVE_DO_USUARIO_ATUAL } from "@/aplicacao/hooks/use-usuario-atual";
import type { UsuarioAtual } from "@/dominio/usuario";
import { EstruturaDeAutenticacao } from "./estrutura-de-autenticacao";
import { FluxoAnimadoDoApp } from "./fluxo-animado-do-app";

/**
 * Conta confirmada, mas ainda sem perfil (ou desativada por um admin).
 * Em modo de prévia (Admin → "Ver tela de espera"), os botões ficam desativados.
 */
export function PaginaAguardando({
  usuario,
  eModoDePrevia = false,
}: {
  usuario: UsuarioAtual;
  eModoDePrevia?: boolean;
}) {
  const clienteDeConsultas = useQueryClient();
  const roteador = useRouter();
  const sair = useSair();
  const [estaVerificando, setEstaVerificando] = useState(false);

  const contaFoiDesativada = !usuario.estaAtivo;
  const Icone = contaFoiDesativada ? ShieldOff : Hourglass;

  async function verificarDeNovo() {
    setEstaVerificando(true);
    try {
      await clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DO_USUARIO_ATUAL });
      await roteador.invalidate();
    } finally {
      setEstaVerificando(false);
    }
  }

  return (
    <EstruturaDeAutenticacao larguraDoCard={contaFoiDesativada ? "padrao" : "larga"}>
      <div className="space-y-4 text-center" role="status">
        <Icone aria-hidden="true" className="mx-auto size-10 text-primary" />
        <h2 className="text-xl font-bold">
          {contaFoiDesativada ? "Seu acesso está desativado" : "Quase lá, " + usuario.nome}
        </h2>
        <p className="text-sm text-muted-foreground">
          {contaFoiDesativada
            ? "Um administrador desativou sua conta. Se for engano, fale com ele."
            : "Seu acesso será liberado por um administrador. Assim que ele definir seu perfil, é só verificar de novo."}
        </p>
        <p className="text-xs text-muted-foreground">{usuario.email}</p>
        {!contaFoiDesativada && (
          <figure className="space-y-3 rounded-xl border bg-muted/40 p-4">
            <figcaption className="text-sm font-semibold text-marca-escura dark:text-foreground">
              Enquanto isso, veja como funciona
            </figcaption>
            <FluxoAnimadoDoApp className="mx-auto w-full max-w-lg" />
            <p className="text-xs text-muted-foreground">
              Cada etapa avisa por e-mail quem participa, e cada solicitação tem uma conversa para
              tirar dúvidas com a operação.
            </p>
          </figure>
        )}
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          {!contaFoiDesativada && (
            <Button
              onClick={() => void verificarDeNovo()}
              disabled={eModoDePrevia || estaVerificando}
            >
              Verificar de novo
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => sair.mutate()}
            disabled={eModoDePrevia || sair.isPending}
          >
            Sair
          </Button>
        </div>
      </div>
    </EstruturaDeAutenticacao>
  );
}
