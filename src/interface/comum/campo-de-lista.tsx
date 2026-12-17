import { X } from "lucide-react";
import { useId, useState, type ClipboardEvent, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { acrescentarNaLista, separarItensDaLista } from "@/dominio/administracao";
import { cn } from "@/lib/utils";

interface PropriedadesDoCampoDeLista {
  valores: readonly string[];
  aoAlterar: (valores: string[]) => void;
  /** Regra de cada item (e-mail, domínio...). */
  validarItem: (item: string) => boolean;
  mensagemDeItemInvalido: string;
  placeholder: string;
  rotuloAcessivel: string;
  desabilitado?: boolean | undefined;
}

const TECLAS_QUE_ACRESCENTAM = new Set(["Enter", ",", ";", " ", "Tab"]);

/**
 * Lista em chips: digite e tecle Enter (ou vírgula), ou cole vários de uma
 * vez. Itens inválidos ficam no campo, com o aviso embaixo.
 */
export function CampoDeLista({
  valores,
  aoAlterar,
  validarItem,
  mensagemDeItemInvalido,
  placeholder,
  rotuloAcessivel,
  desabilitado,
}: PropriedadesDoCampoDeLista) {
  const [textoDigitado, setTextoDigitado] = useState("");
  const [itensInvalidos, setItensInvalidos] = useState<string[]>([]);
  const idDoAviso = useId();

  function acrescentar(texto: string): boolean {
    const itens = separarItensDaLista(texto);
    if (itens.length === 0) return false;
    const validos = itens.filter(validarItem);
    const invalidos = itens.filter((item) => !validarItem(item));
    if (validos.length > 0) aoAlterar(acrescentarNaLista(valores, validos));
    setItensInvalidos(invalidos);
    setTextoDigitado(invalidos.join(", "));
    return true;
  }

  function aoPressionarTecla(evento: KeyboardEvent<HTMLInputElement>) {
    if (TECLAS_QUE_ACRESCENTAM.has(evento.key) && textoDigitado.trim() !== "") {
      if (evento.key !== "Tab") evento.preventDefault();
      acrescentar(textoDigitado);
      return;
    }
    if (evento.key === "Backspace" && textoDigitado === "" && valores.length > 0) {
      aoAlterar(valores.slice(0, -1));
    }
  }

  function aoColar(evento: ClipboardEvent<HTMLInputElement>) {
    const textoColado = evento.clipboardData.getData("text");
    if (separarItensDaLista(textoColado).length > 1) {
      evento.preventDefault();
      acrescentar(`${textoDigitado} ${textoColado}`);
    }
  }

  return (
    <div className="space-y-1">
      <div
        className={cn(
          "flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring",
          desabilitado && "opacity-60",
        )}
      >
        {valores.map((valor) => (
          <span
            key={valor}
            className="inline-flex items-center gap-1 rounded-full bg-secondary py-0.5 pr-1 pl-2.5 text-xs text-secondary-foreground"
          >
            {valor}
            <button
              type="button"
              disabled={desabilitado}
              onClick={() => aoAlterar(valores.filter((item) => item !== valor))}
              aria-label={`Remover ${valor}`}
              className="grid size-4 place-items-center rounded-full hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X aria-hidden="true" className="size-3" />
            </button>
          </span>
        ))}
        <Input
          value={textoDigitado}
          onChange={(evento) => setTextoDigitado(evento.target.value)}
          onKeyDown={aoPressionarTecla}
          onPaste={aoColar}
          onBlur={() => acrescentar(textoDigitado)}
          placeholder={valores.length === 0 ? placeholder : ""}
          aria-label={rotuloAcessivel}
          aria-invalid={itensInvalidos.length > 0}
          aria-describedby={itensInvalidos.length > 0 ? idDoAviso : undefined}
          disabled={desabilitado}
          className="h-7 min-w-40 flex-1 border-0 px-1 shadow-none focus-visible:ring-0"
        />
      </div>
      {itensInvalidos.length > 0 && (
        <p id={idDoAviso} className="text-xs text-destructive">
          {mensagemDeItemInvalido}: {itensInvalidos.join(", ")}
        </p>
      )}
    </div>
  );
}
