import { Loader2, MessagesSquare, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useEnviarMensagem,
  useMarcarChatComoLido,
  useMensagensDoChat,
} from "@/aplicacao/hooks/use-chat-da-solicitacao";
import {
  agruparMensagensPorDia,
  calcularMensagemContinuaAnterior,
  validarTextoDaMensagem,
  type MensagemDoChat,
} from "@/dominio/chat";
import { CARACTERES_RESTANTES_PARA_AVISAR, TAMANHO_MAXIMO_DA_MENSAGEM } from "@/dominio/constantes";
import { formatarHora, formatarNumero } from "@/dominio/formatos";
import { ROTULO_DO_PERFIL } from "@/dominio/perfil";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface PropriedadesDoChat {
  idDaSolicitacao: string;
  /** Rascunho não tem chat (só o dono o vê). */
  estaDisponivel: boolean;
  className?: string;
}

/**
 * Conversa assíncrona da solicitação: solicitante, planejamento, operação e
 * admin. Busca mensagens novas de tempos em tempos e marca como lidas o que
 * aparece na tela. Enter quebra a linha; Ctrl + Enter (ou o botão) envia.
 */
export function ChatDaSolicitacao({
  idDaSolicitacao,
  estaDisponivel,
  className,
}: PropriedadesDoChat) {
  const mensagens = useMensagensDoChat(idDaSolicitacao, estaDisponivel);
  const enviar = useEnviarMensagem(idDaSolicitacao);
  const [texto, setTexto] = useState("");
  const fimDaLista = useRef<HTMLDivElement>(null);
  const lista = mensagens.data ?? [];
  const idDaUltima = lista[lista.length - 1]?.id ?? null;

  useMarcarChatComoLido(idDaSolicitacao, idDaUltima);

  // Mensagem nova (ou a primeira carga): rola até o fim.
  useEffect(() => {
    fimDaLista.current?.scrollIntoView({ block: "end" });
  }, [idDaUltima]);

  const erroDoTexto = texto.trim() === "" ? null : validarTextoDaMensagem(texto);
  const restantes = TAMANHO_MAXIMO_DA_MENSAGEM - texto.trim().length;

  function aoEnviar(evento?: FormEvent) {
    evento?.preventDefault();
    if (validarTextoDaMensagem(texto) !== null || enviar.isPending) return;
    enviar.mutate(texto, { onSuccess: () => setTexto("") });
  }

  function aoTeclar(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key === "Enter" && (evento.ctrlKey || evento.metaKey)) {
      evento.preventDefault();
      aoEnviar();
    }
  }

  return (
    <section
      aria-label="Conversa da solicitação"
      className={cn("flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs", className)}
    >
      <header className="flex items-center gap-3 border-b bg-primary px-4 py-3 text-primary-foreground">
        <MessagesSquare aria-hidden="true" className="size-5 shrink-0" />
        <div className="min-w-0">
          <h2 className="font-semibold leading-tight">Conversa</h2>
          <p className="text-xs opacity-90">Solicitante, planejamento e operação</p>
        </div>
        {mensagens.isFetching && !mensagens.isPending && (
          <Loader2 aria-label="Atualizando" className="ml-auto size-4 animate-spin opacity-80" />
        )}
      </header>

      <div className="flex-1 overflow-y-auto bg-muted/30 px-3 py-4" aria-live="polite">
        {!estaDisponivel && (
          <EstadoDoChat texto="A conversa abre quando a solicitação for enviada." />
        )}
        {estaDisponivel && mensagens.isPending && (
          <div className="space-y-3">
            <Skeleton className="h-14 w-3/4 rounded-2xl" />
            <Skeleton className="ml-auto h-10 w-2/3 rounded-2xl" />
            <Skeleton className="h-16 w-4/5 rounded-2xl" />
          </div>
        )}
        {estaDisponivel && mensagens.isError && (
          <AvisoDeErro mensagem={obterMensagemDoErro(mensagens.error)} />
        )}
        {estaDisponivel && mensagens.isSuccess && lista.length === 0 && (
          <EstadoDoChat texto="Nenhuma mensagem ainda. Comece a conversa: dúvidas, prazos, combinados." />
        )}
        {agruparMensagensPorDia(lista).map((dia) => (
          <div key={dia.dia} className="space-y-1.5">
            <p className="sticky top-0 z-10 my-3 flex justify-center">
              <span className="rounded-full border bg-card px-2.5 py-0.5 text-xs text-muted-foreground shadow-xs">
                {dia.rotulo}
              </span>
            </p>
            {dia.mensagens.map((mensagem, posicao) => (
              <BolhaDaMensagem
                key={mensagem.id}
                mensagem={mensagem}
                continuaAnterior={calcularMensagemContinuaAnterior(
                  dia.mensagens[posicao - 1],
                  mensagem,
                )}
              />
            ))}
          </div>
        ))}
        <div ref={fimDaLista} />
      </div>

      {estaDisponivel && (
        <form onSubmit={aoEnviar} className="space-y-2 border-t p-3">
          <Textarea
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={aoTeclar}
            rows={3}
            placeholder="Escreva uma mensagem…"
            aria-label="Mensagem"
            aria-invalid={erroDoTexto !== null}
            className="max-h-40 resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <p className={cn("text-xs text-muted-foreground", erroDoTexto && "text-destructive")}>
              {erroDoTexto ??
                (restantes <= CARACTERES_RESTANTES_PARA_AVISAR
                  ? `${formatarNumero(restantes)} caracteres restantes`
                  : "Ctrl + Enter envia")}
            </p>
            <Button
              type="submit"
              size="sm"
              disabled={validarTextoDaMensagem(texto) !== null || enviar.isPending}
            >
              {enviar.isPending ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <SendHorizontal aria-hidden="true" />
              )}
              Enviar
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function EstadoDoChat({ texto }: { texto: string }) {
  return (
    <div className="grid h-full min-h-40 place-items-center px-4 text-center">
      <div className="space-y-2">
        <MessagesSquare aria-hidden="true" className="mx-auto size-8 text-muted-foreground/60" />
        <p className="text-sm text-muted-foreground">{texto}</p>
      </div>
    </div>
  );
}

function BolhaDaMensagem({
  mensagem,
  continuaAnterior,
}: {
  mensagem: MensagemDoChat;
  continuaAnterior: boolean;
}) {
  const perfil = mensagem.autorPerfil ? ROTULO_DO_PERFIL[mensagem.autorPerfil] : null;
  return (
    <div
      className={cn(
        "flex",
        mensagem.eMinha ? "justify-end" : "justify-start",
        !continuaAnterior && "pt-2",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-xs",
          mensagem.eMinha
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border bg-card",
        )}
      >
        {!continuaAnterior && !mensagem.eMinha && (
          <p className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-marca dark:text-primary">
            {mensagem.autorNome ?? "Usuário"}
            {perfil && (
              <span className="rounded-full bg-muted px-1.5 py-px text-[0.6875rem] font-medium text-muted-foreground">
                {perfil}
              </span>
            )}
          </p>
        )}
        <p className="break-words whitespace-pre-wrap">{mensagem.texto}</p>
        <p
          className={cn(
            "mt-0.5 text-right text-[0.6875rem] tabular-nums",
            mensagem.eMinha ? "text-primary-foreground/75" : "text-muted-foreground",
          )}
        >
          {formatarHora(mensagem.criadaEm)}
        </p>
      </div>
    </div>
  );
}
