import { Link } from "@tanstack/react-router";
import { CalendarClock, FileChartColumn, Mail, Plus, Warehouse } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useRelatorios } from "@/aplicacao/hooks/use-relatorios";
import { formatarDataHora, formatarNumero } from "@/dominio/formatos";
import { DESCRICAO_DO_BLOCO, descreverAgenda, type Relatorio } from "@/dominio/relatorio";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeCards } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { cn } from "@/lib/utils";
import { ICONES_DOS_BLOCOS } from "./icones-dos-blocos";

/** Relatórios por e-mail (só admin): cada um tem agenda, destinatários e blocos. */
export function PaginaDeRelatorios() {
  const relatorios = useRelatorios();

  const botaoNovo = (
    <Button asChild>
      <Link to="/relatorios/$id" params={{ id: "novo" }}>
        <Plus aria-hidden="true" />
        Novo relatório
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">
            Relatórios
          </h1>
          <p className="text-sm text-muted-foreground">
            E-mails automáticos com o resumo das solicitações e o Excel anexo, por produto. Cada
            envio cobre o que aconteceu desde o envio anterior.
          </p>
        </div>
        {relatorios.data && relatorios.data.length > 0 && botaoNovo}
      </div>

      {relatorios.isPending && <EsqueletoDeCards quantidade={3} />}
      {relatorios.isError && <AvisoDeErro mensagem={obterMensagemDoErro(relatorios.error)} />}
      {relatorios.data?.length === 0 && (
        <EstadoVazio
          icone={FileChartColumn}
          titulo="Nenhum relatório ainda"
          descricao="Monte o primeiro: escolha os blocos, a ordem, os dias e quem recebe."
          acao={botaoNovo}
        />
      )}
      {relatorios.data && relatorios.data.length > 0 && (
        <ul className="grid gap-3 lg:grid-cols-2">
          {relatorios.data.map((relatorio) => (
            <CardDoRelatorio key={relatorio.id} relatorio={relatorio} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CardDoRelatorio({ relatorio }: { relatorio: Relatorio }) {
  return (
    <li>
      <Link
        to="/relatorios/$id"
        params={{ id: relatorio.id }}
        className={cn(
          "block h-full rounded-xl border bg-card p-5 shadow-xs transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          !relatorio.estaAtivo && "opacity-70",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-semibold tracking-tight">{relatorio.nome}</h2>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
              relatorio.estaAtivo
                ? "bg-status-sucesso/10 text-status-sucesso"
                : "bg-muted text-status-inativo",
            )}
          >
            {relatorio.estaAtivo ? "Ativo" : "Pausado"}
          </span>
        </div>

        <dl className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <CalendarClock aria-hidden="true" className="size-4 shrink-0" />
            <dt className="sr-only">Agenda</dt>
            <dd>{descreverAgenda(relatorio.diasDaSemana, relatorio.horario)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Mail aria-hidden="true" className="size-4 shrink-0" />
            <dt className="sr-only">Destinatários</dt>
            <dd className="tabular-nums">
              {formatarNumero(relatorio.destinatarios.length)}{" "}
              {relatorio.destinatarios.length === 1 ? "destinatário" : "destinatários"}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Warehouse aria-hidden="true" className="size-4 shrink-0" />
            <dt className="sr-only">CDs</dt>
            <dd>
              {relatorio.cds.length === 0
                ? "Todos os CDs"
                : `${formatarNumero(relatorio.cds.length)} ${relatorio.cds.length === 1 ? "CD" : "CDs"}`}
            </dd>
          </div>
        </dl>

        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Blocos, na ordem">
          {relatorio.blocos.map((tipo) => {
            const descricao = DESCRICAO_DO_BLOCO[tipo];
            const Icone = ICONES_DOS_BLOCOS[descricao.icone];
            return (
              <li
                key={tipo}
                className="flex items-center gap-1 rounded-full bg-marca/10 px-2 py-0.5 text-xs text-marca dark:bg-primary/15 dark:text-primary"
              >
                <Icone aria-hidden="true" className="size-3" />
                {descricao.titulo}
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-xs text-muted-foreground">
          {relatorio.ultimoEnvioEm
            ? `Último envio: ${formatarDataHora(relatorio.ultimoEnvioEm)}`
            : "Ainda não foi enviado."}
        </p>
      </Link>
    </li>
  );
}
