import { AlertTriangle, Loader2, Snowflake } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBuscarProduto, useSalvarItens } from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import type { CentroDeDistribuicao } from "@/dominio/administracao";
import { formatarMoeda, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { estaRefrigerado, type Produto } from "@/dominio/produto";
import {
  converterCodigoDoProdutoDigitado,
  converterQuantidadeDigitada,
  type LinhaDaSolicitacao,
} from "@/dominio/solicitacao";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { SeletorDeCd } from "@/interface/comum/seletor-de-cd";
import { cn } from "@/lib/utils";

interface PropriedadesDoFormularioDeLinha {
  idDaSolicitacao: string;
  cds: readonly CentroDeDistribuicao[];
  /** Linha existente (edição). Sem ela, o formulário inclui linhas novas. */
  linhaEmEdicao?: LinhaDaSolicitacao;
  estaBloqueado?: boolean;
  aoGravar?: () => void;
}

type SituacaoDaBusca =
  | { nome: "vazia" }
  | { nome: "buscando" }
  | { nome: "encontrado"; produto: Produto }
  | { nome: "erro"; mensagem: string };

/**
 * Fluxo de teclado do PRD: código + Enter busca o produto; origem e destino
 * por combobox; quantidade + Enter grava, limpa e volta ao código.
 * Origem e destino ficam escolhidos para a próxima linha (costumam se repetir).
 */
export function FormularioDeLinha({
  idDaSolicitacao,
  cds,
  linhaEmEdicao,
  estaBloqueado = false,
  aoGravar,
}: PropriedadesDoFormularioDeLinha) {
  const buscarProduto = useBuscarProduto();
  const salvarItens = useSalvarItens(idDaSolicitacao);

  const [codigoDigitado, setCodigoDigitado] = useState(
    linhaEmEdicao ? String(linhaEmEdicao.produtoCodigo) : "",
  );
  const [busca, setBusca] = useState<SituacaoDaBusca>({ nome: "vazia" });
  const [origem, setOrigem] = useState<string | null>(linhaEmEdicao?.origemCd ?? null);
  const [destino, setDestino] = useState<string | null>(linhaEmEdicao?.destinoCd ?? null);
  const [quantidadeDigitada, setQuantidadeDigitada] = useState(
    linhaEmEdicao ? String(linhaEmEdicao.quantidadeSolicitada) : "",
  );
  const [confirmaProdutoInativo, setConfirmaProdutoInativo] = useState(false);
  const [erroDaGravacao, setErroDaGravacao] = useState<string | null>(null);
  const [erroDaQuantidade, setErroDaQuantidade] = useState<string | null>(null);

  const campoDoCodigo = useRef<HTMLInputElement>(null);
  const campoDaOrigem = useRef<HTMLButtonElement>(null);
  const campoDoDestino = useRef<HTMLButtonElement>(null);
  const campoDaQuantidade = useRef<HTMLInputElement>(null);

  const produto = busca.nome === "encontrado" ? busca.produto : null;
  const produtoEstaInativo = produto?.situacaoDoProduto === "INATIVO";

  async function buscar(moverOFoco: boolean) {
    const codigo = converterCodigoDoProdutoDigitado(codigoDigitado);
    if (codigo === null) {
      setBusca(
        codigoDigitado.trim() === ""
          ? { nome: "vazia" }
          : { nome: "erro", mensagem: "Informe um código de produto válido." },
      );
      return;
    }
    if (produto?.codigo === codigo) {
      if (moverOFoco) focarProximoCampo(origem, destino);
      return;
    }
    setBusca({ nome: "buscando" });
    setConfirmaProdutoInativo(false);
    try {
      const encontrado = await buscarProduto(codigo);
      if (!encontrado) {
        setBusca({ nome: "erro", mensagem: `Produto ${codigo} não encontrado.` });
        return;
      }
      setBusca({ nome: "encontrado", produto: encontrado });
      if (moverOFoco) focarProximoCampo(origem, destino);
    } catch (erro) {
      setBusca({ nome: "erro", mensagem: obterMensagemDoErro(erro) });
    }
  }

  // Na edição, mostra o card do produto da linha logo ao abrir.
  useEffect(() => {
    if (linhaEmEdicao) void buscar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao montar
  }, []);

  function focarProximoCampo(origemAtual: string | null, destinoAtual: string | null) {
    if (origemAtual === null) campoDaOrigem.current?.focus();
    else if (destinoAtual === null) campoDoDestino.current?.focus();
    else campoDaQuantidade.current?.focus();
  }

  function aoTeclarNoCodigo(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key !== "Enter") return;
    evento.preventDefault();
    void buscar(true);
  }

  function limparParaAProximaLinha() {
    setCodigoDigitado("");
    setBusca({ nome: "vazia" });
    setQuantidadeDigitada("");
    setConfirmaProdutoInativo(false);
    campoDoCodigo.current?.focus();
  }

  async function gravar() {
    setErroDaGravacao(null);
    setErroDaQuantidade(null);

    const codigo = converterCodigoDoProdutoDigitado(codigoDigitado);
    if (produto === null || produto.codigo !== codigo) {
      await buscar(false);
      campoDoCodigo.current?.focus();
      return;
    }
    if (origem === null) {
      setErroDaGravacao("Escolha o CD de origem.");
      campoDaOrigem.current?.focus();
      return;
    }
    if (destino === null) {
      setErroDaGravacao("Escolha o CD de destino.");
      campoDoDestino.current?.focus();
      return;
    }
    const quantidade = converterQuantidadeDigitada(quantidadeDigitada);
    if (quantidade === null) {
      setErroDaQuantidade("A quantidade deve ser um número inteiro maior que zero.");
      campoDaQuantidade.current?.focus();
      return;
    }
    if (produtoEstaInativo && !confirmaProdutoInativo) {
      setErroDaGravacao("Confirme que quer incluir um produto INATIVO.");
      return;
    }

    try {
      const resultado = await salvarItens.mutateAsync([
        {
          ...(linhaEmEdicao ? { id: linhaEmEdicao.id } : {}),
          produtoCodigo: produto.codigo,
          origem,
          destino,
          quantidadeSolicitada: quantidade,
          confirmarProdutoInativo: confirmaProdutoInativo,
        },
      ]);
      if (!resultado.ok) {
        setErroDaGravacao(resultado.erros.map((erro) => erro.mensagem).join(" "));
        return;
      }
      if (linhaEmEdicao) {
        toast.success("Linha alterada.");
        aoGravar?.();
        return;
      }
      toast.success(`Linha incluída: ${produto.codigo} · ${produto.descricao}`);
      limparParaAProximaLinha();
      aoGravar?.();
    } catch (erro) {
      setErroDaGravacao(obterMensagemDoErro(erro));
    }
  }

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        void gravar();
      }}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="codigo-do-produto">Código do produto</Label>
        <div className="flex gap-2">
          <Input
            ref={campoDoCodigo}
            id="codigo-do-produto"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={!linhaEmEdicao}
            placeholder="Digite e tecle Enter"
            value={codigoDigitado}
            disabled={estaBloqueado}
            aria-invalid={busca.nome === "erro"}
            onChange={(evento) => setCodigoDigitado(evento.target.value)}
            onKeyDown={aoTeclarNoCodigo}
            onBlur={() => void buscar(false)}
            className="font-mono"
          />
          {busca.nome === "buscando" && (
            <Loader2 aria-label="Buscando produto" className="mt-2.5 size-4 animate-spin" />
          )}
        </div>
        {busca.nome === "erro" && <p className="text-xs text-destructive">{busca.mensagem}</p>}
      </div>

      {produto && (
        <CardDoProduto
          produto={produto}
          confirmaProdutoInativo={confirmaProdutoInativo}
          aoConfirmarProdutoInativo={setConfirmaProdutoInativo}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="origem-da-linha">Origem</Label>
          <SeletorDeCd
            ref={campoDaOrigem}
            id="origem-da-linha"
            cds={cds}
            valor={origem}
            estaDesabilitado={estaBloqueado}
            aoMudar={(codigo) => {
              setOrigem(codigo);
              focarProximoCampo(codigo, destino);
            }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="destino-da-linha">Destino</Label>
          <SeletorDeCd
            ref={campoDoDestino}
            id="destino-da-linha"
            cds={cds}
            valor={destino}
            estaDesabilitado={estaBloqueado}
            aoMudar={(codigo) => {
              setDestino(codigo);
              focarProximoCampo(origem, codigo);
            }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="quantidade-da-linha">Quantidade</Label>
        <Input
          ref={campoDaQuantidade}
          id="quantidade-da-linha"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Tecle Enter para gravar"
          value={quantidadeDigitada}
          disabled={estaBloqueado}
          aria-invalid={erroDaQuantidade !== null}
          onChange={(evento) => setQuantidadeDigitada(evento.target.value)}
          className="tabular-nums sm:w-48"
        />
        {erroDaQuantidade && <p className="text-xs text-destructive">{erroDaQuantidade}</p>}
      </div>

      <AvisoDeErro mensagem={erroDaGravacao} />

      <div className="flex justify-end">
        <Button type="submit" disabled={estaBloqueado || salvarItens.isPending}>
          {salvarItens.isPending && <Loader2 aria-hidden="true" className="animate-spin" />}
          {linhaEmEdicao ? "Salvar linha" : "Incluir linha"}
        </Button>
      </div>
    </form>
  );
}

function CardDoProduto({
  produto,
  confirmaProdutoInativo,
  aoConfirmarProdutoInativo,
}: {
  produto: Produto;
  confirmaProdutoInativo: boolean;
  aoConfirmarProdutoInativo: (confirma: boolean) => void;
}) {
  const estaInativo = produto.situacaoDoProduto === "INATIVO";
  return (
    <div
      className={cn(
        "space-y-3 rounded-lg border bg-muted/40 p-4 text-sm",
        estaInativo && "border-status-pendencia/50 bg-status-pendencia/5",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">
          <span className="mr-1.5 font-mono text-muted-foreground">{produto.codigo}</span>
          {produto.descricao}
        </p>
        {estaRefrigerado(produto) && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-enviado/12 px-2 py-0.5 text-xs font-medium text-status-enviado">
            <Snowflake aria-hidden="true" className="size-3" />
            Refrigerado
          </span>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <DadoDoProduto rotulo="CMV">
          <span className="tabular-nums">{formatarMoeda(produto.cmv)}</span>
        </DadoDoProduto>
        <DadoDoProduto rotulo="Tributação">{produto.tributacao}</DadoDoProduto>
        <DadoDoProduto rotulo="Fornecedor">{produto.laboratorio}</DadoDoProduto>
        <DadoDoProduto rotulo="Comprador">{produto.comprador}</DadoDoProduto>
      </dl>
      {estaInativo && (
        <div className="space-y-2 border-t pt-3">
          <p className="flex items-center gap-1.5 font-medium text-status-pendencia">
            <AlertTriangle aria-hidden="true" className="size-4" />
            Produto INATIVO no cadastro.
          </p>
          <div className="flex items-center gap-2">
            <Checkbox
              id="confirma-produto-inativo"
              checked={confirmaProdutoInativo}
              onCheckedChange={(marcado) => aoConfirmarProdutoInativo(marcado === true)}
            />
            <Label htmlFor="confirma-produto-inativo" className="font-normal">
              Quero incluir mesmo assim
            </Label>
          </div>
        </div>
      )}
    </div>
  );
}

function DadoDoProduto({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="truncate">{children ?? TEXTO_PARA_VALOR_AUSENTE}</dd>
    </div>
  );
}
