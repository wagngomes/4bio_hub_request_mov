import { MailCheck, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEmailsComErro, useReenviarEmail } from "@/aplicacao/hooks/use-administracao";
import { MAXIMO_DE_TENTATIVAS_DE_EMAIL } from "@/dominio/constantes";
import {
  calcularEventoDeEmailConhecido,
  ROTULO_DO_EVENTO_DE_EMAIL,
  type EmailComErro,
} from "@/dominio/email";
import { formatarDataHora, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";

function nomearEvento(evento: string): string {
  return calcularEventoDeEmailConhecido(evento) ? ROTULO_DO_EVENTO_DE_EMAIL[evento] : evento;
}

export function AbaDeEmailsComErro() {
  const emails = useEmailsComErro();

  if (emails.isPending) return <EsqueletoDeTabela />;
  if (emails.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(emails.error)} />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        E-mails que o provedor recusou. O sistema tenta de novo a cada 5 minutos, até{" "}
        {MAXIMO_DE_TENTATIVAS_DE_EMAIL} vezes. Depois disso, corrija a causa e use Reenviar.
      </p>

      {emails.data.length === 0 ? (
        <EstadoVazio
          icone={MailCheck}
          titulo="Nenhum e-mail com erro"
          descricao="Todos os e-mails da fila foram entregues ao provedor."
        />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-40">Criado em</TableHead>
                <TableHead className="w-48">Evento</TableHead>
                <TableHead>Destinatários</TableHead>
                <TableHead className="w-24 text-right">Tentativas</TableHead>
                <TableHead>Erro</TableHead>
                <TableHead className="w-32">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {emails.data.map((email) => (
                <LinhaDoEmailComErro key={email.id} email={email} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function LinhaDoEmailComErro({ email }: { email: EmailComErro }) {
  const reenviar = useReenviarEmail();

  return (
    <TableRow>
      <TableCell className="tabular-nums">{formatarDataHora(email.criadoEm)}</TableCell>
      <TableCell>{nomearEvento(email.evento)}</TableCell>
      <TableCell className="text-sm">{email.destinatarios.join(", ")}</TableCell>
      <TableCell className="text-right tabular-nums">
        {email.tentativas}/{MAXIMO_DE_TENTATIVAS_DE_EMAIL}
      </TableCell>
      <TableCell className="text-sm text-destructive">
        <span
          className="line-clamp-3 block max-w-md whitespace-normal"
          title={email.erro ?? undefined}
        >
          {email.erro ?? TEXTO_PARA_VALOR_AUSENTE}
        </span>
      </TableCell>
      <TableCell>
        <Button
          variant="outline"
          size="sm"
          disabled={reenviar.isPending}
          onClick={() => reenviar.mutate(email.id)}
        >
          <RotateCw
            aria-hidden="true"
            className={reenviar.isPending ? "animate-spin" : undefined}
          />
          Reenviar
        </Button>
      </TableCell>
    </TableRow>
  );
}
