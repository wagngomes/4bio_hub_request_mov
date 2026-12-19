import { Download, FileUp, Pencil, Plus, Route, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useCds } from "@/aplicacao/hooks/use-administracao";
import { useRotas } from "@/aplicacao/hooks/use-rotas";
import { formatarNomeDoCd } from "@/dominio/administracao";
import { NOME_DO_CSV_DE_ROTAS } from "@/dominio/constantes";
import { formatarNumero } from "@/dominio/formatos";
import { TIPO_DE_CONTEUDO_DO_CSV } from "@/dominio/importacao";
import {
  descreverHabilitacao,
  descreverSla,
  filtrarRotas,
  ROTULO_DO_FILTRO_DE_ROTAS,
  type FiltroDeRotas,
  type Rota,
} from "@/dominio/rota";
import { baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import { gerarCsvDeRotas } from "@/infraestrutura/arquivos/csv-de-rotas";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { SeloDeStatus } from "@/interface/comum/selo-de-status";
import { DialogoDaRota } from "./dialogo-da-rota";
import { ImportadorDeRotas } from "./importador-de-rotas";

/** null = fechado; "nova" = cadastro; uma rota = edição; "importar" = upload. */
type DialogoAberto = Rota | "nova" | "importar" | null;

const FILTROS: readonly FiltroDeRotas[] = ["todas", "habilitadas", "desabilitadas"];

export function AbaDeRotas() {
  const rotas = useRotas();
  const cds = useCds();
  const [filtro, setFiltro] = useState<FiltroDeRotas>("todas");
  const [busca, setBusca] = useState("");
  const [dialogo, setDialogo] = useState<DialogoAberto>(null);

  if (rotas.isPending || cds.isPending) return <EsqueletoDeTabela colunas={5} />;
  if (rotas.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(rotas.error)} />;
  if (cds.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(cds.error)} />;

  const cdPorCodigo = new Map(cds.data.map((cd) => [cd.codigo, cd]));
  const nomearCd = (codigo: string) => {
    const cd = cdPorCodigo.get(codigo);
    return cd ? formatarNomeDoCd(cd) : codigo;
  };
  const visiveis = filtrarRotas(rotas.data, filtro, busca, nomearCd);
  const quantidadeHabilitada = rotas.data.filter((rota) => rota.estaHabilitada).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Só rotas cadastradas como habilitadas aceitam linhas novas nas solicitações. O SLA, em dias
        úteis, define a previsão de entrega das linhas processadas.{" "}
        <span className="tabular-nums">
          {formatarNumero(quantidadeHabilitada)} de {formatarNumero(rotas.data.length)} habilitadas.
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder="Buscar por CD de origem ou destino"
            aria-label="Buscar rota"
            className="pl-8"
          />
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          value={filtro}
          onValueChange={(valor) => valor && setFiltro(valor as FiltroDeRotas)}
          aria-label="Filtrar rotas"
        >
          {FILTROS.map((item) => (
            <ToggleGroupItem key={item} value={item} className="px-3">
              {ROTULO_DO_FILTRO_DE_ROTAS[item]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={rotas.data.length === 0}
            onClick={() =>
              baixarArquivo(
                gerarCsvDeRotas(rotas.data),
                NOME_DO_CSV_DE_ROTAS,
                `${TIPO_DE_CONTEUDO_DO_CSV};charset=utf-8`,
              )
            }
          >
            <Download aria-hidden="true" />
            Baixar CSV
          </Button>
          <Button variant="outline" onClick={() => setDialogo("importar")}>
            <FileUp aria-hidden="true" />
            Importar CSV
          </Button>
          <Button onClick={() => setDialogo("nova")}>
            <Plus aria-hidden="true" />
            Nova rota
          </Button>
        </div>
      </div>

      {rotas.data.length === 0 ? (
        <EstadoVazio
          icone={Route}
          titulo="Nenhuma rota cadastrada"
          descricao="Enquanto não houver rotas habilitadas, nenhuma linha nova é aceita. Importe o CSV com origem, destino, habilitado e SLA."
          acao={
            <Button onClick={() => setDialogo("importar")}>
              <FileUp aria-hidden="true" />
              Importar CSV
            </Button>
          }
        />
      ) : visiveis.length === 0 ? (
        <EstadoVazio
          icone={Search}
          titulo="Nenhuma rota encontrada"
          descricao="Mude a busca ou o filtro."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Origem</TableHead>
                <TableHead>Destino</TableHead>
                <TableHead className="w-32">Habilitada</TableHead>
                <TableHead className="w-36">SLA</TableHead>
                <TableHead className="w-16">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((rota) => (
                <TableRow key={rota.id}>
                  <TableCell className="font-medium">{nomearCd(rota.origemCd)}</TableCell>
                  <TableCell className="font-medium">{nomearCd(rota.destinoCd)}</TableCell>
                  <TableCell>
                    <SeloDeStatus
                      tom={rota.estaHabilitada ? "sucesso" : "inativo"}
                      rotulo={descreverHabilitacao(rota.estaHabilitada)}
                    />
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {descreverSla(rota.slaEmDiasUteis)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label={`Editar a rota ${nomearCd(rota.origemCd)} → ${nomearCd(rota.destinoCd)}`}
                      onClick={() => setDialogo(rota)}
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

      <Dialog open={dialogo !== null} onOpenChange={(aberto) => !aberto && setDialogo(null)}>
        <DialogContent className={dialogo === "importar" ? "sm:max-w-3xl" : "sm:max-w-md"}>
          {dialogo === "importar" && (
            <ImportadorDeRotas nomearCd={nomearCd} aoFechar={() => setDialogo(null)} />
          )}
          {dialogo !== null && dialogo !== "importar" && (
            <DialogoDaRota
              rota={dialogo === "nova" ? null : dialogo}
              cds={cds.data.filter((cd) => cd.estaAtivo)}
              aoFechar={() => setDialogo(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
