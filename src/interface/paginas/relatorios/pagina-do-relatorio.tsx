import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileChartColumn, Loader2, Send, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useCds } from "@/aplicacao/hooks/use-administracao";
import {
  useEnviarRelatorioAgora,
  useExcluirRelatorio,
  usePreviaDoRelatorio,
  useRelatorios,
  useSalvarRelatorio,
} from "@/aplicacao/hooks/use-relatorios";
import { useValorComAtraso } from "@/aplicacao/hooks/use-valor-com-atraso";
import { calcularEmailEValido, formatarNomeDoCd } from "@/dominio/administracao";
import { TEMPO_DE_ESPERA_DA_BUSCA_EM_MS } from "@/dominio/constantes";
import { descreverPeriodoDoRelatorio, montarHtmlDoRelatorio } from "@/dominio/email-do-relatorio";
import { formatarDataHora } from "@/dominio/formatos";
import {
  calcularRelatorioFoiAlterado,
  criarRelatorioNovo,
  DIAS_DA_SEMANA,
  DIAS_UTEIS,
  descreverAgenda,
  ordenarDias,
  ROTULO_CURTO_DO_DIA,
  validarDadosDoRelatorio,
  type DadosDoRelatorio,
  type DiaDaSemana,
  type Relatorio,
} from "@/dominio/relatorio";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { CampoDeLista } from "@/interface/comum/campo-de-lista";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeletorMultiplo } from "@/interface/comum/seletor-multiplo";
import { MontadorDeBlocos } from "./montador-de-blocos";

export const ID_DO_RELATORIO_NOVO = "novo";

interface PropriedadesDaPagina {
  idDoRelatorio: string;
  aoCriar: (id: string) => void;
  aoExcluir: () => void;
}

function converterEmDados(relatorio: Relatorio): DadosDoRelatorio {
  const { ultimoEnvioEm: _ultimoEnvio, ...dados } = relatorio;
  return dados;
}

export function PaginaDoRelatorio({ idDoRelatorio, aoCriar, aoExcluir }: PropriedadesDaPagina) {
  const relatorios = useRelatorios();
  const ehNovo = idDoRelatorio === ID_DO_RELATORIO_NOVO;

  if (!ehNovo && relatorios.isPending) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }
  if (!ehNovo && relatorios.isError) {
    return <AvisoDeErro mensagem={obterMensagemDoErro(relatorios.error)} />;
  }
  const relatorio = relatorios.data?.find((item) => item.id === idDoRelatorio) ?? null;
  if (!ehNovo && !relatorio) {
    return (
      <EstadoVazio
        icone={FileChartColumn}
        titulo="Relatório não encontrado"
        descricao="Ele pode ter sido excluído."
        acao={
          <Button asChild variant="outline">
            <Link to="/relatorios">Voltar para os relatórios</Link>
          </Button>
        }
      />
    );
  }

  const salvo = relatorio ? converterEmDados(relatorio) : criarRelatorioNovo();
  return (
    // key com os dados salvos: depois de salvar, o editor recomeça do valor do banco.
    <EditorDoRelatorio
      key={JSON.stringify(salvo)}
      salvo={salvo}
      ultimoEnvioEm={relatorio?.ultimoEnvioEm ?? null}
      aoCriar={aoCriar}
      aoExcluir={aoExcluir}
    />
  );
}

function Secao({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-5 shadow-xs">
      <header>
        <h2 className="font-semibold tracking-tight">{titulo}</h2>
        {descricao && <p className="text-sm text-muted-foreground">{descricao}</p>}
      </header>
      {children}
    </section>
  );
}

function EditorDoRelatorio({
  salvo,
  ultimoEnvioEm,
  aoCriar,
  aoExcluir,
}: {
  salvo: DadosDoRelatorio;
  ultimoEnvioEm: string | null;
  aoCriar: (id: string) => void;
  aoExcluir: () => void;
}) {
  const [dados, setDados] = useState(salvo);
  const salvar = useSalvarRelatorio();
  const excluir = useExcluirRelatorio();
  const enviarAgora = useEnviarRelatorioAgora();
  const cds = useCds();
  const possuiAlteracao = calcularRelatorioFoiAlterado(salvo, dados);
  const ehNovo = salvo.id === null;

  function alterar<Campo extends keyof DadosDoRelatorio>(
    campo: Campo,
    valor: DadosDoRelatorio[Campo],
  ) {
    setDados((atual) => ({ ...atual, [campo]: valor }));
  }

  function aoSalvar() {
    const erro = validarDadosDoRelatorio(dados);
    if (erro) {
      toast.error(erro);
      return;
    }
    salvar.mutate(dados, {
      onSuccess: (id) => {
        if (ehNovo) aoCriar(id);
      },
    });
  }

  // CDs: o seletor trabalha com o nome exibido; o relatório guarda o código.
  const nomePorCodigo = new Map((cds.data ?? []).map((cd) => [cd.codigo, formatarNomeDoCd(cd)]));
  const codigoPorNome = new Map([...nomePorCodigo].map(([codigo, nome]) => [nome, codigo]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/relatorios"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Relatórios
          </Link>
          <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">
            {ehNovo ? "Novo relatório" : salvo.nome}
          </h1>
          <p className="text-sm text-muted-foreground">
            {descreverAgenda(dados.diasDaSemana, dados.horario)}
            {!ehNovo &&
              ` · ${ultimoEnvioEm ? `último envio ${formatarDataHora(ultimoEnvioEm)}` : "ainda não enviado"}`}
            {possuiAlteracao && <span className="text-primary"> · alterações não salvas</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!ehNovo && (
            <ExcluirRelatorio
              nome={salvo.nome}
              estaExcluindo={excluir.isPending}
              aoConfirmar={() => {
                if (salvo.id) excluir.mutate(salvo.id, { onSuccess: aoExcluir });
              }}
            />
          )}
          {!ehNovo && (
            <Button
              variant="outline"
              disabled={possuiAlteracao || enviarAgora.isPending}
              title={possuiAlteracao ? "Salve as alterações antes de enviar o teste." : undefined}
              onClick={() => {
                if (salvo.id) enviarAgora.mutate(salvo.id);
              }}
            >
              {enviarAgora.isPending ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <Send aria-hidden="true" />
              )}
              Enviar teste agora
            </Button>
          )}
          {possuiAlteracao && !ehNovo && (
            <Button variant="ghost" onClick={() => setDados(salvo)}>
              Descartar
            </Button>
          )}
          <Button disabled={(!possuiAlteracao && !ehNovo) || salvar.isPending} onClick={aoSalvar}>
            {salvar.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
            {ehNovo ? "Criar relatório" : "Salvar"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Secao titulo="Identificação">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="space-y-2">
                <Label htmlFor="nome-do-relatorio">Nome</Label>
                <Input
                  id="nome-do-relatorio"
                  value={dados.nome}
                  placeholder="Ex.: Resumo diário da operação"
                  onChange={(evento) => alterar("nome", evento.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pb-2">
                <Switch
                  id="relatorio-ativo"
                  checked={dados.estaAtivo}
                  onCheckedChange={(estaAtivo) => alterar("estaAtivo", estaAtivo)}
                />
                <Label htmlFor="relatorio-ativo">{dados.estaAtivo ? "Ativo" : "Pausado"}</Label>
              </div>
            </div>
          </Secao>

          <Secao
            titulo="Quando enviar"
            descricao="Horário de Brasília. Cada envio traz o que aconteceu desde o envio anterior (o primeiro, as últimas 24 horas)."
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label id="dias-do-relatorio">Dias da semana</Label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => alterar("diasDaSemana", [...DIAS_UTEIS])}
                  >
                    Dias úteis
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => alterar("diasDaSemana", [...DIAS_DA_SEMANA])}
                  >
                    Todos
                  </Button>
                </div>
              </div>
              <ToggleGroup
                type="multiple"
                variant="outline"
                aria-labelledby="dias-do-relatorio"
                className="flex-wrap justify-start"
                value={dados.diasDaSemana.map(String)}
                onValueChange={(valores) =>
                  alterar("diasDaSemana", ordenarDias(valores.map(Number) as DiaDaSemana[]))
                }
              >
                {ordenarDias([...DIAS_DA_SEMANA]).map((dia) => (
                  <ToggleGroupItem
                    key={dia}
                    value={String(dia)}
                    className="min-w-12 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {ROTULO_CURTO_DO_DIA[dia]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="max-w-40 space-y-2">
              <Label htmlFor="horario-do-relatorio">Horário</Label>
              <Input
                id="horario-do-relatorio"
                type="time"
                value={dados.horario}
                className="tabular-nums"
                onChange={(evento) => alterar("horario", evento.target.value)}
              />
            </div>
          </Secao>

          <Secao
            titulo="Quem recebe"
            descricao="Cole vários e-mails separados por vírgula ou linha."
          >
            <CampoDeLista
              valores={dados.destinatarios}
              aoAlterar={(destinatarios) => alterar("destinatarios", destinatarios)}
              validarItem={calcularEmailEValido}
              mensagemDeItemInvalido="E-mail inválido"
              placeholder="nome@4bio.com.br, outro@profarma.com.br"
              rotuloAcessivel="Destinatários do relatório"
            />
          </Secao>

          <Secao
            titulo="CDs"
            descricao="Opcional. Com CDs escolhidos, entram só as linhas que saem ou chegam a eles."
          >
            {cds.isError ? (
              <AvisoDeErro mensagem={obterMensagemDoErro(cds.error)} />
            ) : (
              <SeletorMultiplo
                opcoes={[...nomePorCodigo.values()]}
                valores={dados.cds.map((codigo) => nomePorCodigo.get(codigo) ?? codigo)}
                aoMudar={(nomes) =>
                  alterar(
                    "cds",
                    nomes.map((nome) => codigoPorNome.get(nome) ?? nome),
                  )
                }
                textoVazio="Todos os CDs"
                estaDesabilitado={cds.isPending}
              />
            )}
          </Secao>

          <Secao
            titulo="Conteúdo"
            descricao="Arraste os blocos para montar o e-mail. A ordem da lista é a ordem do e-mail; o Excel anexo tem uma aba por bloco."
          >
            <MontadorDeBlocos
              blocos={dados.blocos}
              aoMudar={(blocos) => alterar("blocos", blocos)}
            />
          </Secao>
        </div>

        <PreviaDoRelatorio dados={dados} />
      </div>
    </div>
  );
}

const ALTURA_DA_PREVIA = "h-[52rem]";

function PreviaDoRelatorio({ dados }: { dados: DadosDoRelatorio }) {
  const pedido = useMemo(
    () => ({ id: dados.id, nome: dados.nome, blocos: dados.blocos, cds: dados.cds }),
    [dados.id, dados.nome, dados.blocos, dados.cds],
  );
  const pedidoComAtraso = useValorComAtraso(pedido, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS);
  const previa = usePreviaDoRelatorio(pedidoComAtraso);
  const html = useMemo(
    () => (previa.data ? montarHtmlDoRelatorio(previa.data, window.location.origin) : null),
    [previa.data],
  );

  return (
    <section className="space-y-3 rounded-xl border bg-card p-5 shadow-xs xl:sticky xl:top-20">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-semibold tracking-tight">Prévia do e-mail</h2>
          <p className="text-sm text-muted-foreground">
            {previa.data
              ? `Com os dados de agora: ${descreverPeriodoDoRelatorio(previa.data)}`
              : "Com os dados de agora."}
          </p>
        </div>
        {previa.isFetching && (
          <Loader2
            aria-label="Atualizando a prévia"
            className="size-4 animate-spin text-muted-foreground"
          />
        )}
      </header>
      {dados.blocos.length === 0 && (
        <EstadoVazio
          titulo="Sem blocos"
          descricao="Coloque pelo menos um bloco para ver a prévia."
        />
      )}
      {dados.blocos.length > 0 && previa.isError && (
        <AvisoDeErro mensagem={obterMensagemDoErro(previa.error)} />
      )}
      {dados.blocos.length > 0 && !html && previa.isPending && (
        <Skeleton className={`${ALTURA_DA_PREVIA} w-full rounded-lg`} />
      )}
      {dados.blocos.length > 0 && html && (
        <iframe
          title="Prévia do e-mail do relatório"
          srcDoc={html}
          sandbox=""
          className={`${ALTURA_DA_PREVIA} w-full rounded-lg border bg-white`}
        />
      )}
    </section>
  );
}

function ExcluirRelatorio({
  nome,
  estaExcluindo,
  aoConfirmar,
}: {
  nome: string;
  estaExcluindo: boolean;
  aoConfirmar: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          className="text-destructive hover:text-destructive"
          disabled={estaExcluindo}
        >
          <Trash2 aria-hidden="true" />
          Excluir
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir “{nome}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Os próximos envios param. Os e-mails já enviados não mudam.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={aoConfirmar}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
