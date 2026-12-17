import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSalvarProduto } from "@/aplicacao/hooks/use-produtos";
import { SITUACOES_DO_PRODUTO, type Produto } from "@/dominio/produto";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import {
  converterProdutoEmCampos,
  esquemaDoFormularioDeProduto,
  PRODUTO_EM_BRANCO,
  SECOES_DO_FORMULARIO_DE_PRODUTO,
  type CamposDoFormularioDeProduto,
} from "./esquema-do-formulario-de-produto";

const ROTULO_DA_SITUACAO = { ATIVO: "Ativo", INATIVO: "Inativo" } as const;
const OPCAO_APLICACAO_VAZIA = "vazio";

interface PropriedadesDoFormularioDeProduto {
  /** null = produto novo. */
  produto: Produto | null;
  aoConcluir: () => void;
}

export function FormularioDeProduto({ produto, aoConcluir }: PropriedadesDoFormularioDeProduto) {
  const eNovo = produto === null;
  const salvar = useSalvarProduto();
  const formulario = useForm<CamposDoFormularioDeProduto, unknown, Produto>({
    resolver: zodResolver(esquemaDoFormularioDeProduto),
    defaultValues: eNovo ? PRODUTO_EM_BRANCO : converterProdutoEmCampos(produto),
  });

  async function enviar(dados: Produto) {
    await salvar.mutateAsync({ produto: dados, eNovo });
    aoConcluir();
  }

  return (
    <Form {...formulario}>
      <form
        onSubmit={formulario.handleSubmit((dados) => enviar(dados).catch(() => undefined))}
        className="flex max-h-[85vh] flex-col"
        noValidate
      >
        <DialogHeader className="pb-4">
          <DialogTitle>{eNovo ? "Novo produto" : `Editar produto ${produto.codigo}`}</DialogTitle>
          <DialogDescription>
            Números com vírgula (ex.: 1.447,50). Mudar o CMV não altera as solicitações já feitas:
            cada linha guarda o CMV do momento.
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-6 flex-1 space-y-6 overflow-y-auto px-6 pb-2">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-[8rem_1fr_9rem]">
            <FormField
              control={formulario.control}
              name="codigo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Código</FormLabel>
                  <FormControl>
                    <Input inputMode="numeric" className="font-mono" disabled={!eNovo} {...field} />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
            <FormField
              control={formulario.control}
              name="descricao"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
            <FormField
              control={formulario.control}
              name="situacaoDoProduto"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Situação</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {SITUACOES_DO_PRODUTO.map((situacao) => (
                        <SelectItem key={situacao} value={situacao}>
                          {ROTULO_DA_SITUACAO[situacao]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </section>

          {SECOES_DO_FORMULARIO_DE_PRODUTO.map((secao) => (
            <section key={secao.titulo} className="space-y-3">
              <h3 className="border-b pb-1 text-sm font-semibold text-muted-foreground">
                {secao.titulo}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {secao.campos.map((definicao) => (
                  <FormField
                    key={definicao.campo}
                    control={formulario.control}
                    name={definicao.campo}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{definicao.rotulo}</FormLabel>
                        <FormControl>
                          <Input
                            inputMode={definicao.tipo === "numero" ? "decimal" : undefined}
                            className={definicao.tipo === "numero" ? "tabular-nums" : undefined}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                ))}
                {secao.titulo === "Registro e conservação" && (
                  <FormField
                    control={formulario.control}
                    name="aplicacao"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Aplicação</FormLabel>
                        <Select
                          value={field.value === "" ? OPCAO_APLICACAO_VAZIA : field.value}
                          onValueChange={(opcao) =>
                            field.onChange(opcao === OPCAO_APLICACAO_VAZIA ? "" : opcao)
                          }
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={OPCAO_APLICACAO_VAZIA}>Não informado</SelectItem>
                            <SelectItem value="S">Sim</SelectItem>
                            <SelectItem value="N">Não</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </section>
          ))}
        </div>

        <DialogFooter className="pt-4">
          <Button type="button" variant="outline" onClick={aoConcluir}>
            Cancelar
          </Button>
          <BotaoDeEnvio estaEnviando={salvar.isPending} className="w-auto">
            Salvar produto
          </BotaoDeEnvio>
        </DialogFooter>
      </form>
    </Form>
  );
}
