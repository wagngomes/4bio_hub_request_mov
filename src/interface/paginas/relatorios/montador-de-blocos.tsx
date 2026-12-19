import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  calcularBlocosDisponiveis,
  DESCRICAO_DO_BLOCO,
  incluirBloco,
  moverBloco,
  TIPOS_DE_BLOCO,
  type TipoDeBloco,
} from "@/dominio/relatorio";
import { cn } from "@/lib/utils";
import { ICONES_DOS_BLOCOS } from "./icones-dos-blocos";

/** Ids do dnd-kit: os da paleta têm prefixo para não colidir com os da lista. */
const PREFIXO_DA_PALETA = "paleta:";
const ID_DA_LISTA = "lista-do-relatorio";
/** Arrastar só começa depois de mover um pouco: o clique nos botões continua valendo. */
const DISTANCIA_PARA_ARRASTAR_EM_PIXELS = 6;

function lerTipoDoId(id: string | number): TipoDeBloco | null {
  const texto = String(id).replace(PREFIXO_DA_PALETA, "");
  return TIPOS_DE_BLOCO.find((tipo) => tipo === texto) ?? null;
}

interface PropriedadesDoMontador {
  blocos: TipoDeBloco[];
  aoMudar: (blocos: TipoDeBloco[]) => void;
}

/**
 * Monta o relatório: arraste os blocos da paleta para a lista e reordene a
 * lista arrastando. Sem mouse: "+" inclui, as setas movem e o X tira; na lista,
 * espaço pega o bloco e as setas do teclado o movem.
 */
export function MontadorDeBlocos({ blocos, aoMudar }: PropriedadesDoMontador) {
  const [blocoArrastado, setBlocoArrastado] = useState<TipoDeBloco | null>(null);
  const sensores = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DISTANCIA_PARA_ARRASTAR_EM_PIXELS },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const disponiveis = calcularBlocosDisponiveis(blocos);

  function aoComecar(evento: DragStartEvent) {
    setBlocoArrastado(lerTipoDoId(evento.active.id));
  }

  function aoSoltar({ active, over }: DragEndEvent) {
    setBlocoArrastado(null);
    const tipo = lerTipoDoId(active.id);
    if (!tipo || !over) return;
    const veioDaPaleta = String(active.id).startsWith(PREFIXO_DA_PALETA);
    const tipoDoAlvo = over.id === ID_DA_LISTA ? null : lerTipoDoId(over.id);
    const posicaoDoAlvo = tipoDoAlvo ? blocos.indexOf(tipoDoAlvo) : blocos.length;
    if (veioDaPaleta) {
      if (over.id === ID_DA_LISTA || tipoDoAlvo) aoMudar(incluirBloco(blocos, tipo, posicaoDoAlvo));
      return;
    }
    if (tipoDoAlvo && tipoDoAlvo !== tipo) {
      aoMudar(moverBloco(blocos, blocos.indexOf(tipo), posicaoDoAlvo));
    }
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={aoComecar}
      onDragEnd={aoSoltar}
      onDragCancel={() => setBlocoArrastado(null)}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-2">
          <p className="text-sm font-medium">Blocos disponíveis</p>
          {disponiveis.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              Todos os blocos já estão no relatório.
            </p>
          ) : (
            <ul className="space-y-2">
              {disponiveis.map((tipo) => (
                <BlocoDaPaleta
                  key={tipo}
                  tipo={tipo}
                  aoIncluir={() => aoMudar(incluirBloco(blocos, tipo))}
                />
              ))}
            </ul>
          )}
        </div>

        <ListaDoRelatorio
          blocos={blocos}
          aoMover={(de, para) => aoMudar(moverBloco(blocos, de, para))}
          aoRemover={(tipo) => aoMudar(blocos.filter((bloco) => bloco !== tipo))}
        />
      </div>

      <DragOverlay>
        {blocoArrastado && <CartaoDoBloco tipo={blocoArrastado} estaFlutuando />}
      </DragOverlay>
    </DndContext>
  );
}

function CartaoDoBloco({
  tipo,
  estaFlutuando,
  posicao,
  acoes,
  alca,
}: {
  tipo: TipoDeBloco;
  estaFlutuando?: boolean;
  posicao?: number;
  acoes?: React.ReactNode;
  alca?: React.ReactNode;
}) {
  const descricao = DESCRICAO_DO_BLOCO[tipo];
  const Icone = ICONES_DOS_BLOCOS[descricao.icone];
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card p-3",
        estaFlutuando && "border-primary shadow-lg ring-2 ring-primary/20",
      )}
    >
      {alca ?? (
        <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-marca/10 text-marca dark:bg-primary/15 dark:text-primary">
        <Icone aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {posicao !== undefined && (
            <span className="mr-1.5 text-muted-foreground tabular-nums">{posicao}.</span>
          )}
          {descricao.titulo}
        </p>
        <p className="text-xs text-muted-foreground">{descricao.descricao}</p>
      </div>
      {acoes}
    </div>
  );
}

function BlocoDaPaleta({ tipo, aoIncluir }: { tipo: TipoDeBloco; aoIncluir: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${PREFIXO_DA_PALETA}${tipo}`,
  });
  const titulo = DESCRICAO_DO_BLOCO[tipo].titulo;
  return (
    <li
      ref={setNodeRef}
      className={cn("cursor-grab touch-none", isDragging && "opacity-40")}
      {...listeners}
      {...attributes}
    >
      <CartaoDoBloco
        tipo={tipo}
        acoes={
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8 shrink-0"
            aria-label={`Incluir ${titulo}`}
            onPointerDown={(evento) => evento.stopPropagation()}
            onClick={aoIncluir}
          >
            <Plus aria-hidden="true" />
          </Button>
        }
      />
    </li>
  );
}

function ListaDoRelatorio({
  blocos,
  aoMover,
  aoRemover,
}: {
  blocos: TipoDeBloco[];
  aoMover: (de: number, para: number) => void;
  aoRemover: (tipo: TipoDeBloco) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: ID_DA_LISTA });
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">No relatório, nesta ordem</p>
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-32 rounded-xl border-2 border-dashed p-2 transition-colors",
          isOver ? "border-primary bg-primary/5" : "border-border",
        )}
      >
        {blocos.length === 0 ? (
          <p className="grid min-h-28 place-items-center text-center text-sm text-muted-foreground">
            Arraste os blocos para cá.
          </p>
        ) : (
          <SortableContext items={blocos} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2">
              {blocos.map((tipo, posicao) => (
                <BlocoDaLista
                  key={tipo}
                  tipo={tipo}
                  posicao={posicao}
                  ehOPrimeiro={posicao === 0}
                  ehOUltimo={posicao === blocos.length - 1}
                  aoMover={aoMover}
                  aoRemover={() => aoRemover(tipo)}
                />
              ))}
            </ol>
          </SortableContext>
        )}
      </div>
    </div>
  );
}

function BlocoDaLista({
  tipo,
  posicao,
  ehOPrimeiro,
  ehOUltimo,
  aoMover,
  aoRemover,
}: {
  tipo: TipoDeBloco;
  posicao: number;
  ehOPrimeiro: boolean;
  ehOUltimo: boolean;
  aoMover: (de: number, para: number) => void;
  aoRemover: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: tipo });
  const titulo = DESCRICAO_DO_BLOCO[tipo].titulo;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && "opacity-40")}
    >
      <CartaoDoBloco
        tipo={tipo}
        posicao={posicao + 1}
        alca={
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={`Arrastar ${titulo}`}
            {...listeners}
            {...attributes}
          >
            <GripVertical aria-hidden="true" className="size-4" />
          </button>
        }
        acoes={
          <div className="flex shrink-0 items-center">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={`Subir ${titulo}`}
              disabled={ehOPrimeiro}
              onClick={() => aoMover(posicao, posicao - 1)}
            >
              <ArrowUp aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={`Descer ${titulo}`}
              disabled={ehOUltimo}
              onClick={() => aoMover(posicao, posicao + 1)}
            >
              <ArrowDown aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={`Tirar ${titulo}`}
              onClick={aoRemover}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        }
      />
    </li>
  );
}
