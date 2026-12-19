import {
  ClockAlert,
  Hash,
  Hourglass,
  Inbox,
  ListChecks,
  PackageX,
  Send,
  Boxes,
  type LucideIcon,
} from "lucide-react";

import type { IconeDoBloco } from "@/dominio/relatorio";

export const ICONES_DOS_BLOCOS: Record<IconeDoBloco, LucideIcon> = {
  numeros: Hash,
  abertas: Inbox,
  enviadas: Send,
  processadas: ListChecks,
  fila: Hourglass,
  lotes: Boxes,
  "nao-realizadas": PackageX,
  antigas: ClockAlert,
};
