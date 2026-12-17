import { Button } from "@/components/ui/button";
import { ITENS_POR_PAGINA } from "@/dominio/constantes";
import { formatarNumero } from "@/dominio/formatos";

export const PRIMEIRA_PAGINA = 1;

interface PropriedadesDaPaginacao {
  pagina: number;
  total: number;
  /** Ex.: "produtos", "solicitações". */
  rotuloDoTotal: string;
  aoMudarDePagina: (pagina: number) => void;
}

/** Rodapé das listas: total, "Página x de y", Anterior e Próxima. */
export function Paginacao({
  pagina,
  total,
  rotuloDoTotal,
  aoMudarDePagina,
}: PropriedadesDaPaginacao) {
  const quantidadeDePaginas = Math.max(PRIMEIRA_PAGINA, Math.ceil(total / ITENS_POR_PAGINA));
  return (
    <div className="flex items-center justify-between text-sm text-muted-foreground">
      <span className="tabular-nums">
        {formatarNumero(total)} {rotuloDoTotal}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => aoMudarDePagina(pagina - 1)}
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
          onClick={() => aoMudarDePagina(pagina + 1)}
          disabled={pagina >= quantidadeDePaginas}
        >
          Próxima
        </Button>
      </div>
    </div>
  );
}
