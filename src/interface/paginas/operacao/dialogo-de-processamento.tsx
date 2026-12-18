import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  useRegistrarExecucaoNaTela,
  useSimularExecucaoNaTela,
} from "@/aplicacao/hooks/use-operacao";
import { formatarNumero } from "@/dominio/formatos";
import {
  calcularDataDeHojeNoSistema,
  esquemaDaDecisaoDaTela,
  montarItensDaExecucao,
  RESULTADOS_DA_TELA,
  resultadoExigeMotivo,
  ROTULO_DO_RESULTADO_DA_TELA,
  type DadosDaDecisaoDaTela,
  type ErroDaExecucao,
  type LinhaParaProcessar,
} from "@/dominio/operacao";
import { converterQuantidadeDigitada } from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";

interface PropriedadesDoDialogoDeProcessamento {
  /** Vazio = diálogo fechado. */
  linhas: readonly LinhaParaProcessar[];
  aoFechar: () => void;
  aoConcluir?: (() => void) | undefined;
}

/**
 * Processa na tela uma ou várias linhas com o mesmo resultado. O banco valida
 * (simular_execucao) e grava tudo ou nada (registrar_execucao).
 */
export function DialogoDeProcessamento({
  linhas,
  aoFechar,
  aoConcluir,
}: PropriedadesDoDialogoDeProcessamento) {
  return (
    <Dialog open={linhas.length > 0} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="sm:max-w-2xl">
        {linhas.length > 0 && (
          <FormularioDeProcessamento linhas={linhas} aoFechar={aoFechar} aoConcluir={aoConcluir} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormularioDeProcessamento({
  linhas,
  aoFechar,
  aoConcluir,
}: PropriedadesDoDialogoDeProcessamento) {
  const simular = useSimularExecucaoNaTela();
  const registrar = useRegistrarExecucaoNaTela();
  const [quantidadesDigitadas, setQuantidadesDigitadas] = useState<Record<string, string>>({});
  const [errosDasLinhas, setErrosDasLinhas] = useState<ErroDaExecucao[]>([]);
  const formulario = useForm<DadosDaDecisaoDaTela>({
    resolver: zodResolver(esquemaDaDecisaoDaTela),
    defaultValues: {
      resultado: "transferido",
      motivo: "",
      executadoEm: calcularDataDeHojeNoSistema(),
    },
  });
  const resultado = formulario.watch("resultado");
  const estaGravando = simular.isPending || registrar.isPending;
  const erroGeral = simular.error ?? registrar.error;

  async function confirmar(dados: DadosDaDecisaoDaTela) {
    setErrosDasLinhas([]);
    const quantidadesDoParcial = Object.fromEntries(
      linhas.map((linha) => [
        linha.id,
        converterQuantidadeDigitada(quantidadesDigitadas[linha.id] ?? ""),
      ]),
    );
    const itens = montarItensDaExecucao(linhas, { ...dados, quantidadesDoParcial });
    const previa = await simular.mutateAsync(itens);
    if (!previa.ok) {
      setErrosDasLinhas(previa.erros);
      return;
    }
    const numero = await registrar.mutateAsync(itens);
    toast.success(
      `Resultado gravado (${numero}). As linhas ficam em conferência até o fechamento.`,
    );
    aoConcluir?.();
    aoFechar();
  }

  const errosPorLinha = new Map(
    errosDasLinhas
      .filter((erro) => erro.indice !== null)
      .map((erro) => [linhas[(erro.indice ?? 0) - 1]?.id, erro.mensagem]),
  );
  const errosSemLinha = errosDasLinhas.filter((erro) => erro.indice === null);

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((dados) => confirmar(dados).catch(() => undefined))}
        className="space-y-4"
        noValidate
      >
        <DialogHeader>
          <DialogTitle>
            Processar {linhas.length === 1 ? "a linha" : `${formatarNumero(linhas.length)} linhas`}
          </DialogTitle>
          <DialogDescription>
            O resultado fica em conferência até o fechamento do dia; o solicitante é avisado depois.
          </DialogDescription>
        </DialogHeader>

        <FormField
          control={formulario.control}
          name="resultado"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Resultado</FormLabel>
              <FormControl>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-4"
                >
                  {RESULTADOS_DA_TELA.map((opcao) => (
                    <label key={opcao} className="flex cursor-pointer items-center gap-2 text-sm">
                      <RadioGroupItem value={opcao} />
                      {ROTULO_DO_RESULTADO_DA_TELA[opcao]}
                    </label>
                  ))}
                </RadioGroup>
              </FormControl>
            </FormItem>
          )}
        />

        <div className="max-h-64 overflow-y-auto rounded-lg border">
          <ul className="divide-y">
            {linhas.map((linha) => {
              const erro = errosPorLinha.get(linha.id);
              return (
                <li key={linha.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      <span className="font-mono text-muted-foreground">{linha.produtoCodigo}</span>{" "}
                      {linha.produtoDescricao}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {linha.solicitacaoNumero && (
                        <span className="font-mono">{linha.solicitacaoNumero} · </span>
                      )}
                      Linha {linha.linha} · solicitado{" "}
                      <span className="tabular-nums">
                        {formatarNumero(linha.quantidadeSolicitada)}
                      </span>
                    </p>
                    {erro && <p className="text-xs text-destructive">{erro}</p>}
                  </div>
                  {resultado === "parcial" && (
                    <Input
                      inputMode="numeric"
                      aria-label={`Quantidade executada da linha ${linha.linha}`}
                      placeholder="Executada"
                      className="w-28 tabular-nums"
                      value={quantidadesDigitadas[linha.id] ?? ""}
                      onChange={(evento) =>
                        setQuantidadesDigitadas((atuais) => ({
                          ...atuais,
                          [linha.id]: evento.target.value,
                        }))
                      }
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <FormField
            control={formulario.control}
            name="executadoEm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Data da execução</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {resultadoExigeMotivo(resultado) && (
            <FormField
              control={formulario.control}
              name="motivo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {errosSemLinha.map((erro) => (
          <AvisoDeErro key={erro.codigo} mensagem={erro.mensagem} />
        ))}
        <AvisoDeErro mensagem={erroGeral ? obterMensagemDoErro(erroGeral) : null} />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={aoFechar} disabled={estaGravando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={estaGravando}>
            {estaGravando && <Loader2 aria-hidden="true" className="animate-spin" />}
            Gravar resultado
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
