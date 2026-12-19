import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useSalvarRota } from "@/aplicacao/hooks/use-rotas";
import type { CentroDeDistribuicao } from "@/dominio/administracao";
import { SLA_MAXIMO_EM_DIAS_UTEIS } from "@/dominio/constantes";
import { esquemaDaRota, lerSla, type Rota } from "@/dominio/rota";
import { BotaoDeEnvio } from "@/interface/comum/botao-de-envio";
import { SeletorDeCd } from "@/interface/comum/seletor-de-cd";

interface Campos {
  origem: string;
  destino: string;
  estaHabilitada: boolean;
  /** Texto digitado; vira número na validação. */
  sla: string;
}

/** Cadastro (rota null) ou edição. Na edição, origem e destino ficam fixos (são a chave). */
export function DialogoDaRota({
  rota,
  cds,
  aoFechar,
}: {
  rota: Rota | null;
  cds: readonly CentroDeDistribuicao[];
  aoFechar: () => void;
}) {
  const salvar = useSalvarRota();
  const [campos, setCampos] = useState<Campos>({
    origem: rota?.origemCd ?? "",
    destino: rota?.destinoCd ?? "",
    estaHabilitada: rota?.estaHabilitada ?? true,
    sla: rota?.slaEmDiasUteis === null || rota === null ? "" : String(rota.slaEmDiasUteis),
  });
  const [erros, setErros] = useState<Partial<Record<keyof Campos, string>>>({});
  const ehEdicao = rota !== null;

  function alterar<Campo extends keyof Campos>(campo: Campo, valor: Campos[Campo]) {
    setCampos((atual) => ({ ...atual, [campo]: valor }));
    setErros((atual) => ({ ...atual, [campo]: undefined }));
  }

  function aoEnviar(evento: React.FormEvent) {
    evento.preventDefault();
    const sla = lerSla(campos.sla);
    if (sla === undefined) {
      setErros({ sla: `Informe um número inteiro de 0 a ${SLA_MAXIMO_EM_DIAS_UTEIS}.` });
      return;
    }
    const resultado = esquemaDaRota.safeParse({
      origem: campos.origem,
      destino: campos.destino,
      estaHabilitada: campos.estaHabilitada,
      slaEmDiasUteis: sla,
    });
    if (!resultado.success) {
      const novosErros: Partial<Record<keyof Campos, string>> = {};
      for (const problema of resultado.error.issues) {
        const campo =
          problema.path[0] === "slaEmDiasUteis" ? "sla" : (problema.path[0] as keyof Campos);
        novosErros[campo] ??= problema.message;
      }
      setErros(novosErros);
      return;
    }
    salvar.mutate(resultado.data, { onSuccess: aoFechar });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>{ehEdicao ? "Editar rota" : "Nova rota"}</DialogTitle>
        <DialogDescription>
          Rota habilitada aceita linhas novas. A previsão de entrega é a data de execução mais o SLA
          em dias úteis.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="rota-origem">Origem</Label>
          <SeletorDeCd
            id="rota-origem"
            cds={cds}
            valor={campos.origem || null}
            aoMudar={(codigo) => alterar("origem", codigo)}
            estaDesabilitado={ehEdicao}
            estaInvalido={Boolean(erros.origem)}
          />
          {erros.origem && <p className="text-sm text-destructive">{erros.origem}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="rota-destino">Destino</Label>
          <SeletorDeCd
            id="rota-destino"
            cds={cds}
            valor={campos.destino || null}
            aoMudar={(codigo) => alterar("destino", codigo)}
            estaDesabilitado={ehEdicao}
            estaInvalido={Boolean(erros.destino)}
          />
          {erros.destino && <p className="text-sm text-destructive">{erros.destino}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
        <div>
          <Label htmlFor="rota-habilitada">Habilitada</Label>
          <p className="text-xs text-muted-foreground">
            {campos.estaHabilitada
              ? "Aceita linhas novas."
              : "Linhas novas nesta rota são recusadas."}
          </p>
        </div>
        <Switch
          id="rota-habilitada"
          checked={campos.estaHabilitada}
          onCheckedChange={(estaHabilitada) => alterar("estaHabilitada", estaHabilitada)}
        />
      </div>

      <div className="max-w-48 space-y-2">
        <Label htmlFor="rota-sla">SLA (dias úteis)</Label>
        <Input
          id="rota-sla"
          inputMode="numeric"
          value={campos.sla}
          placeholder={campos.estaHabilitada ? "Ex.: 2" : "Opcional"}
          aria-invalid={Boolean(erros.sla)}
          className="tabular-nums"
          onChange={(evento) => alterar("sla", evento.target.value)}
        />
        {erros.sla && <p className="text-sm text-destructive">{erros.sla}</p>}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
        <BotaoDeEnvio estaEnviando={salvar.isPending} className="sm:w-auto">
          Salvar
        </BotaoDeEnvio>
      </DialogFooter>
    </form>
  );
}
