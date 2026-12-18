import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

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
import { formatarNumero } from "@/dominio/formatos";
import { cn } from "@/lib/utils";

interface PropriedadesDoSeletorMultiplo {
  id?: string;
  opcoes: readonly string[];
  valores: readonly string[];
  aoMudar: (valores: string[]) => void;
  textoVazio?: string;
  estaDesabilitado?: boolean;
}

/** Combobox com busca que aceita vários valores (filtros). Vazio = todos. */
export function SeletorMultiplo({
  id,
  opcoes,
  valores,
  aoMudar,
  textoVazio = "Todos",
  estaDesabilitado,
}: PropriedadesDoSeletorMultiplo) {
  const [estaAberto, setEstaAberto] = useState(false);
  const escolhidos = new Set(valores);

  function alternar(opcao: string) {
    aoMudar(
      escolhidos.has(opcao) ? valores.filter((valor) => valor !== opcao) : [...valores, opcao],
    );
  }

  let texto = textoVazio;
  if (valores.length === 1) texto = valores[0] ?? textoVazio;
  else if (valores.length > 1) texto = `${formatarNumero(valores.length)} escolhidos`;

  return (
    <Popover open={estaAberto} onOpenChange={setEstaAberto}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={estaAberto}
          disabled={estaDesabilitado || opcoes.length === 0}
          className={cn(
            "w-full justify-between font-normal",
            valores.length === 0 && "text-muted-foreground",
          )}
        >
          <span className="truncate">{texto}</span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar" />
          <CommandList>
            <CommandEmpty>Nada encontrado.</CommandEmpty>
            <CommandGroup>
              {opcoes.map((opcao) => (
                <CommandItem key={opcao} value={opcao} onSelect={() => alternar(opcao)}>
                  <Check
                    aria-hidden="true"
                    className={cn(escolhidos.has(opcao) ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">{opcao}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {valores.length > 0 && (
          <div className="border-t p-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => aoMudar([])}
            >
              Limpar
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
