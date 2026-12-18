import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Warehouse } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCds, useSalvarCd } from "@/aplicacao/hooks/use-administracao";
import { esquemaDoCd, type CentroDeDistribuicao, type DadosDoCd } from "@/dominio/administracao";
import { TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeloDeStatus } from "@/interface/comum/selo-de-status";

/** null = diálogo fechado; "novo" = cadastro; um CD = edição. */
type CdEmEdicao = CentroDeDistribuicao | "novo" | null;

const CD_EM_BRANCO: DadosDoCd = { codigo: "", sigla: "", nome: "", uf: "", estaAtivo: true };

export function AbaDeCds() {
  const cds = useCds();
  const [cdEmEdicao, setCdEmEdicao] = useState<CdEmEdicao>(null);

  if (cds.isPending) return <EsqueletoDeTabela colunas={5} />;
  if (cds.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(cds.error)} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          CD inativo não aparece como origem ou destino em solicitações novas.
        </p>
        <Button onClick={() => setCdEmEdicao("novo")}>
          <Plus aria-hidden="true" />
          Novo CD
        </Button>
      </div>

      {cds.data.length === 0 ? (
        <EstadoVazio icone={Warehouse} titulo="Nenhum CD cadastrado" />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Código</TableHead>
                <TableHead className="w-28">Sigla</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead className="w-16">UF</TableHead>
                <TableHead className="w-28">Situação</TableHead>
                <TableHead className="w-16">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cds.data.map((cd) => (
                <TableRow key={cd.codigo}>
                  <TableCell className="font-mono">{cd.codigo}</TableCell>
                  <TableCell className="font-mono">
                    {cd.sigla ?? TEXTO_PARA_VALOR_AUSENTE}
                  </TableCell>
                  <TableCell>{cd.nome}</TableCell>
                  <TableCell>{cd.uf}</TableCell>
                  <TableCell>
                    <SeloDeStatus
                      tom={cd.estaAtivo ? "sucesso" : "inativo"}
                      rotulo={cd.estaAtivo ? "Ativo" : "Inativo"}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCdEmEdicao(cd)}
                      aria-label={`Editar CD ${cd.codigo}`}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={cdEmEdicao !== null}
        onOpenChange={(estaAberto) => !estaAberto && setCdEmEdicao(null)}
      >
        <DialogContent>
          {cdEmEdicao !== null && (
            <FormularioDoCd
              key={cdEmEdicao === "novo" ? "novo" : cdEmEdicao.codigo}
              cd={cdEmEdicao}
              aoConcluir={() => setCdEmEdicao(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormularioDoCd({
  cd,
  aoConcluir,
}: {
  cd: CentroDeDistribuicao | "novo";
  aoConcluir: () => void;
}) {
  const eNovo = cd === "novo";
  const salvar = useSalvarCd();
  const formulario = useForm<DadosDoCd>({
    resolver: zodResolver(esquemaDoCd),
    defaultValues: eNovo ? CD_EM_BRANCO : { ...cd, sigla: cd.sigla ?? "" },
  });

  async function enviar(dados: DadosDoCd) {
    await salvar.mutateAsync({ dados, eNovo });
    aoConcluir();
  }

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((dados) => enviar(dados).catch(() => undefined))}
        className="space-y-4"
        noValidate
      >
        <DialogHeader>
          <DialogTitle>{eNovo ? "Novo CD" : `Editar CD ${cd.codigo}`}</DialogTitle>
          <DialogDescription>
            {eNovo
              ? "O código é a chave do CD e não pode ser mudado depois."
              : "O código não muda. Para trocar, cadastre um CD novo e inative este."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={formulario.control}
            name="codigo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Código</FormLabel>
                <FormControl>
                  <Input className="font-mono" disabled={!eNovo} {...field} />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
          <FormField
            control={formulario.control}
            name="sigla"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Sigla</FormLabel>
                <FormControl>
                  <Input className="font-mono" placeholder="Opcional" {...field} />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <FormField
            control={formulario.control}
            name="nome"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
          <FormField
            control={formulario.control}
            name="uf"
            render={({ field }) => (
              <FormItem>
                <FormLabel>UF</FormLabel>
                <FormControl>
                  <Input maxLength={2} className="uppercase" {...field} />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={formulario.control}
          name="estaAtivo"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <FormLabel>Ativo</FormLabel>
                <FormDescription className="text-xs">
                  Inativo continua nas solicitações antigas.
                </FormDescription>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />

        {/* Erro do banco (ex.: sigla repetida) aparece no aviso flutuante. */}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={aoConcluir}>
            Cancelar
          </Button>
          <BotaoDeEnvio estaEnviando={salvar.isPending} className="w-auto">
            Salvar
          </BotaoDeEnvio>
        </DialogFooter>
      </form>
    </Form>
  );
}
