import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";

import { usePerfil, useUsuarioAtual } from "@/aplicacao/hooks/use-usuario-atual";
import { ROTULO_DO_PERFIL } from "@/dominio/perfil";
import { listarCardsDoPortal, type CardDoPortalComAcesso } from "@/dominio/portal";
import { extrairPrimeiroNome } from "@/dominio/usuario";
import { cn } from "@/lib/utils";
import { IlustracaoDoPortal } from "./ilustracoes-do-portal";

/**
 * Primeira tela: um card quadrado por área; os que o perfil não abre ficam bloqueados.
 * Do md para cima a página tem a altura da tela (3 × 2, sem rolagem): cada célula é
 * um container de tamanho, e o card mede 100cqmin (o menor lado da célula).
 */
export function PaginaDoPortal() {
  const usuario = useUsuarioAtual();
  const perfil = usePerfil();
  const cards = listarCardsDoPortal(perfil);
  const primeiroNome = usuario ? extrairPrimeiroNome(usuario.nome) : "";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 md:h-[calc(100dvh-7rem)] md:min-h-[30rem]">
      <div className="shrink-0 space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-marca-escura dark:text-foreground">
          {primeiroNome ? `Olá, ${primeiroNome}` : "Olá"}
        </h1>
        <p className="text-muted-foreground">
          Escolha uma área para começar.
          {perfil && ` Você entrou como ${ROTULO_DO_PERFIL[perfil]}.`}
        </p>
      </div>

      <ul className="grid min-h-0 flex-1 grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 md:grid-rows-2">
        {cards.map((card) => (
          <li key={card.area} className="md:grid md:place-items-center md:[container-type:size]">
            <CardDaArea card={card} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ConteudoDoCard({ card }: { card: CardDoPortalComAcesso }) {
  return (
    <>
      <div className="relative flex-1 overflow-hidden bg-gradient-to-br from-marca/15 via-marca/5 to-marca-destaque/15">
        <div
          aria-hidden="true"
          className="fundo-pontilhado pointer-events-none absolute inset-0 opacity-60"
        />
        <div
          className={cn(
            "relative h-full p-6 transition-transform duration-300",
            card.estaLiberado && "group-hover:scale-105",
          )}
        >
          <IlustracaoDoPortal area={card.area} />
        </div>
        {!card.estaLiberado && (
          <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-card/90 text-muted-foreground shadow-xs">
            <Lock aria-hidden="true" className="size-4" />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-3 border-t p-4">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">{card.titulo}</h2>
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {card.estaLiberado ? card.descricao : "Seu perfil não acessa esta área."}
          </p>
        </div>
        {card.estaLiberado && (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5">
            <ArrowRight aria-hidden="true" className="size-4" />
          </span>
        )}
      </div>
    </>
  );
}

const CLASSE_DO_CARD =
  "group flex aspect-square w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-xs md:size-[100cqmin]";

function CardDaArea({ card }: { card: CardDoPortalComAcesso }) {
  if (!card.estaLiberado) {
    return (
      <div aria-disabled="true" className={cn(CLASSE_DO_CARD, "opacity-60 grayscale")}>
        <ConteudoDoCard card={card} />
      </div>
    );
  }
  return (
    <Link
      to={card.caminho}
      className={cn(
        CLASSE_DO_CARD,
        "transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
      )}
    >
      <ConteudoDoCard card={card} />
    </Link>
  );
}
