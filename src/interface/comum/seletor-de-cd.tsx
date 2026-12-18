import { Check, ChevronsUpDown } from "lucide-react";
import { useState, type Ref } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatarNomeDoCd, type CentroDeDistribuicao } from "@/dominio/administracao";
import { cn } from "@/lib/utils";

interface PropriedadesDoSeletorDeCd {
  id?: string;
  cds: readonly CentroDeDistribuicao[];
  /** Código do CD escolhido (null = nenhum). */
  valor: string | null;
  aoMudar: (codigo: string) => void;
  textoVazio?: string;
  estaDesabilitado?: boolean;
  estaInvalido?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** Combobox com busca por código, sigla ou nome do CD (só os ativos). */
export function SeletorDeCd({
  id,
  cds,
  valor,
  aoMudar,
  textoVazio = "Escolha o CD",
  estaDesabilitado,
  estaInvalido,
  ref,
}: PropriedadesDoSeletorDeCd) {
  const [estaAberto, setEstaAberto] = useState(false);
  const cdsAtivos = cds.filter((cd) => cd.estaAtivo);
  const escolhido = cds.find((cd) => cd.codigo === valor);

  return (
    <Popover open={estaAberto} onOpenChange={setEstaAberto}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={estaAberto}
          aria-invalid={estaInvalido}
          disabled={estaDesabilitado}
          className={cn(
            "w-full justify-between font-normal",
            !escolhido && "text-muted-foreground",
          )}
        >
          <span className="truncate">
            {escolhido ? formatarNomeDoCd(escolhido) : textoVazio}
            {escolhido?.sigla && (
              <span className="ml-1.5 text-xs text-muted-foreground">{escolhido.sigla}</span>
            )}
          </span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Código, sigla ou nome" />
          <CommandList>
            <CommandEmpty>Nenhum CD encontrado.</CommandEmpty>
            <CommandGroup>
              {cdsAtivos.map((cd) => (
                <CommandItem
                  key={cd.codigo}
                  value={cd.codigo}
                  keywords={[cd.sigla ?? "", cd.nome, cd.uf]}
                  onSelect={() => {
                    aoMudar(cd.codigo);
                    setEstaAberto(false);
                  }}
                >
                  <Check
                    aria-hidden="true"
                    className={cn(cd.codigo === valor ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">{formatarNomeDoCd(cd)}</span>
                  {cd.sigla && (
                    <span className="ml-auto text-xs text-muted-foreground">{cd.sigla}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
