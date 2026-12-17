import { Download, Package, Pencil, Plus, Search, Snowflake, Upload } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useExportarProdutos, useProdutos } from "@/aplicacao/hooks/use-produtos";
import { useValorComAtraso } from "@/aplicacao/hooks/use-valor-com-atraso";
import { ITENS_POR_PAGINA, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS } from "@/dominio/constantes";
import { formatarMoeda, formatarNumero, TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import {
  estaRefrigerado,
  possuiCmv,
  type Produto,
  type SituacaoDoProduto,
} from "@/dominio/produto";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeloDeStatus } from "@/interface/comum/selo-de-status";
import { FormularioDeProduto } from "./formulario-de-produto";
import { ImportadorDeProdutos } from "./importador-de-produtos";

type FiltroDeSituacao = SituacaoDoProduto | "todas";

/** Diálogo aberto: nenhum, produto novo, edição de um produto ou importação. */
type DialogoAberto =
  { tipo: "nenhum" } | { tipo: "produto"; produto: Produto | null } | { tipo: "importacao" };

const PRIMEIRA_PAGINA = 1;

export function AbaDeProdutos() {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<FiltroDeSituacao>("todas");
  const [apenasRefrigerados, setApenasRefrigerados] = useState(false);
  const [apenasSemCmv, setApenasSemCmv] = useState(false);
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA);
  const [dialogo, setDialogo] = useState<DialogoAberto>({ tipo: "nenhum" });

  const buscaComAtraso = useValorComAtraso(busca, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS);
  const produtos = useProdutos({
    busca: buscaComAtraso,
    situacao,
    apenasRefrigerados,
    apenasSemCmv,
    pagina,
  });
  const exportar = useExportarProdutos();

  const total = produtos.data?.total ?? 0;
  const quantidadeDePaginas = Math.max(PRIMEIRA_PAGINA, Math.ceil(total / ITENS_POR_PAGINA));
  const fecharDialogo = () => setDialogo({ tipo: "nenhum" });

  // Qualquer filtro novo volta para a primeira página.
  function filtrar(aplicarFiltro: () => void) {
    aplicarFiltro();
    setPagina(PRIMEIRA_PAGINA);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => filtrar(() => setBusca(evento.target.value))}
            placeholder="Código, descrição ou laboratório"
            aria-label="Buscar produto"
            className="pl-9"
          />
        </div>
        <Select
          value={situacao}
          onValueChange={(valor) => filtrar(() => setSituacao(valor as FiltroDeSituacao))}
        >
          <SelectTrigger className="w-36" aria-label="Situação">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="ATIVO">Ativos</SelectItem>
            <SelectItem value="INATIVO">Inativos</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Checkbox
            id="filtro-refrigerados"
            checked={apenasRefrigerados}
            onCheckedChange={(marcado) => filtrar(() => setApenasRefrigerados(marcado === true))}
          />
          <Label htmlFor="filtro-refrigerados">Refrigerados</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="filtro-sem-cmv"
            checked={apenasSemCmv}
            onCheckedChange={(marcado) => filtrar(() => setApenasSemCmv(marcado === true))}
          />
          <Label htmlFor="filtro-sem-cmv">Sem CMV</Label>
        </div>

        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => exportar.mutate()} disabled={exportar.isPending}>
            <Download aria-hidden="true" />
            Exportar
          </Button>
          <Button variant="outline" onClick={() => setDialogo({ tipo: "importacao" })}>
            <Upload aria-hidden="true" />
            Importar CSV
          </Button>
          <Button onClick={() => setDialogo({ tipo: "produto", produto: null })}>
            <Plus aria-hidden="true" />
            Novo produto
          </Button>
        </div>
      </div>

      {produtos.isPending ? (
        <EsqueletoDeTabela colunas={6} />
      ) : produtos.isError ? (
        <AvisoDeErro mensagem={obterMensagemDoErro(produtos.error)} />
      ) : produtos.data.produtos.length === 0 ? (
        <EstadoVazio
          icone={Package}
          titulo="Nenhum produto encontrado"
          descricao="Mude os filtros ou importe o CSV do ERP."
        />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Laboratório</TableHead>
                <TableHead>Comprador</TableHead>
                <TableHead className="w-32 text-right">CMV</TableHead>
                <TableHead className="w-28">Situação</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={produtos.isPlaceholderData ? "opacity-60" : undefined}>
              {produtos.data.produtos.map((produto) => (
                <TableRow key={produto.codigo}>
                  <TableCell className="font-mono">{produto.codigo}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      {produto.descricao}
                      {estaRefrigerado(produto) && (
                        <Snowflake
                          aria-label="Refrigerado"
                          className="size-3.5 shrink-0 text-status-enviado"
                        />
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {produto.laboratorio ?? TEXTO_PARA_VALOR_AUSENTE}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {produto.comprador ?? TEXTO_PARA_VALOR_AUSENTE}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {possuiCmv(produto) ? (
                      formatarMoeda(produto.cmv)
                    ) : (
                      <span className="text-status-pendencia">Sem CMV</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <SeloDeStatus
                      tom={produto.situacaoDoProduto === "ATIVO" ? "sucesso" : "inativo"}
                      rotulo={produto.situacaoDoProduto === "ATIVO" ? "Ativo" : "Inativo"}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDialogo({ tipo: "produto", produto })}
                      aria-label={`Editar produto ${produto.codigo}`}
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

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span className="tabular-nums">{formatarNumero(total)} produtos</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina((atual) => atual - 1)}
            disabled={pagina <= PRIMEIRA_PAGINA}
          >
            Anterior
          </Button>
          <span className="tabular-nums">
            Página {formatarNumero(pagina)} de {formatarNumero(quantidadeDePaginas)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina((atual) => atual + 1)}
            disabled={pagina >= quantidadeDePaginas}
          >
            Próxima
          </Button>
        </div>
      </div>

      <Dialog
        open={dialogo.tipo !== "nenhum"}
        onOpenChange={(estaAberto) => !estaAberto && fecharDialogo()}
      >
        <DialogContent className="sm:max-w-3xl">
          {dialogo.tipo === "produto" && (
            <FormularioDeProduto
              key={dialogo.produto?.codigo ?? "novo"}
              produto={dialogo.produto}
              aoConcluir={fecharDialogo}
            />
          )}
          {dialogo.tipo === "importacao" && <ImportadorDeProdutos aoFechar={fecharDialogo} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
