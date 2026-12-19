import { FilePlus2, Inbox, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSolicitacoes } from "@/aplicacao/hooks/use-solicitacoes";
import { useValorComAtraso } from "@/aplicacao/hooks/use-valor-com-atraso";
import { TEMPO_DE_ESPERA_DA_BUSCA_EM_MS } from "@/dominio/constantes";
import {
  ABAS_DO_INICIO,
  ROTULO_DA_ABA_DO_INICIO,
  type AbaDoInicio,
  type ResumoDaSolicitacao,
} from "@/dominio/solicitacao";
import { extrairPrimeiroNome, type UsuarioLiberado } from "@/dominio/usuario";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";
import { Paginacao, PRIMEIRA_PAGINA } from "@/interface/comum/paginacao";
import { DialogoDeNovaSolicitacao } from "./dialogo-de-nova-solicitacao";
import { PainelDaSolicitacao } from "./painel-da-solicitacao";
import { TabelaDeSolicitacoes } from "./tabela-de-solicitacoes";

interface PropriedadesDaPaginaDeInicio {
  usuario: UsuarioLiberado;
  abaAtiva: AbaDoInicio;
  aoTrocarDeAba: (aba: AbaDoInicio) => void;
  estaCriandoSolicitacao: boolean;
  aoAbrirNovaSolicitacao: () => void;
  aoFecharNovaSolicitacao: () => void;
}

export function PaginaDeInicio({
  usuario,
  abaAtiva,
  aoTrocarDeAba,
  estaCriandoSolicitacao,
  aoAbrirNovaSolicitacao,
  aoFecharNovaSolicitacao,
}: PropriedadesDaPaginaDeInicio) {
  const [busca, setBusca] = useState("");
  const [apenasAsMinhas, setApenasAsMinhas] = useState(false);
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA);
  const [solicitacaoAberta, setSolicitacaoAberta] = useState<ResumoDaSolicitacao | null>(null);

  // Comercial já só enxerga as próprias (RLS); para ele o filtro não faz sentido.
  const podeVerDeOutros = usuario.perfil !== "comercial";
  const buscaComAtraso = useValorComAtraso(busca, TEMPO_DE_ESPERA_DA_BUSCA_EM_MS);
  const solicitacoes = useSolicitacoes({
    aba: abaAtiva,
    busca: buscaComAtraso,
    idDoCriador: apenasAsMinhas ? usuario.id : null,
    pagina,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-marca-escura dark:text-foreground">
            Olá, {extrairPrimeiroNome(usuario.nome)}
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe suas solicitações de transferência entre CDs.
          </p>
        </div>
        <Button onClick={aoAbrirNovaSolicitacao}>
          <FilePlus2 aria-hidden="true" />
          Nova solicitação
        </Button>
      </div>

      {/* Os filtros começam em ~35% da altura da tela e a tabela logo abaixo, um
          pouco acima do meio. Em telas baixas o espaço extra some (max com 0). */}
      <div className="space-y-4 pt-[max(0rem,calc(35vh_-_10.5rem))]">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={abaAtiva}
            onValueChange={(aba) => {
              aoTrocarDeAba(aba as AbaDoInicio);
              setPagina(PRIMEIRA_PAGINA);
            }}
          >
            <TabsList className="h-auto flex-wrap">
              {ABAS_DO_INICIO.map((aba) => (
                <TabsTrigger key={aba} value={aba}>
                  {ROTULO_DA_ABA_DO_INICIO[aba]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative w-full max-w-xs">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={busca}
              onChange={(evento) => {
                setBusca(evento.target.value);
                setPagina(PRIMEIRA_PAGINA);
              }}
              placeholder="Número, título ou solicitante"
              aria-label="Buscar solicitação"
              className="pl-9"
            />
          </div>
          {podeVerDeOutros && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="filtro-apenas-as-minhas"
                checked={apenasAsMinhas}
                onCheckedChange={(marcado) => {
                  setApenasAsMinhas(marcado === true);
                  setPagina(PRIMEIRA_PAGINA);
                }}
              />
              <Label htmlFor="filtro-apenas-as-minhas">Só as minhas</Label>
            </div>
          )}
        </div>

        {solicitacoes.isPending ? (
          <EsqueletoDeTabela colunas={8} />
        ) : solicitacoes.isError ? (
          <AvisoDeErro mensagem={obterMensagemDoErro(solicitacoes.error)} />
        ) : solicitacoes.data.solicitacoes.length === 0 ? (
          <EstadoVazio
            icone={Inbox}
            titulo="Nenhuma solicitação aqui"
            descricao={
              busca.trim() !== ""
                ? "Nada encontrado para essa busca."
                : "Crie uma solicitação para pedir uma transferência entre CDs."
            }
            acao={
              <Button variant="outline" onClick={aoAbrirNovaSolicitacao}>
                Nova solicitação
              </Button>
            }
          />
        ) : (
          <TabelaDeSolicitacoes
            solicitacoes={solicitacoes.data.solicitacoes}
            estaAtualizando={solicitacoes.isPlaceholderData}
            aoAbrir={setSolicitacaoAberta}
          />
        )}

        <Paginacao
          pagina={pagina}
          total={solicitacoes.data?.total ?? 0}
          rotuloDoTotal="solicitações"
          aoMudarDePagina={setPagina}
        />
      </div>

      <DialogoDeNovaSolicitacao
        estaAberto={estaCriandoSolicitacao}
        aoFechar={aoFecharNovaSolicitacao}
      />

      <PainelDaSolicitacao
        solicitacao={solicitacaoAberta}
        aoFechar={() => setSolicitacaoAberta(null)}
      />
    </div>
  );
}
