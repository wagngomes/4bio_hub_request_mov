import { Construction } from "lucide-react";

import { EstadoVazio } from "@/interface/comum/estado-vazio";

/** Marcador das telas que chegam nas próximas tasks. */
export function PaginaEmConstrucao({ tarefa }: { tarefa: string }) {
  return (
    <EstadoVazio
      icone={Construction}
      titulo="Em construção"
      descricao={`Esta tela chega na ${tarefa}.`}
    />
  );
}
