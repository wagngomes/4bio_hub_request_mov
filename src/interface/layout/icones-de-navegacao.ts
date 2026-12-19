import {
  Boxes,
  FileChartColumn,
  FilePlus2,
  House,
  Layers,
  LayoutDashboard,
  Settings,
  Truck,
  type LucideIcon,
} from "lucide-react";

import type { IconeDeNavegacao } from "@/dominio/navegacao";

export const ICONES_DE_NAVEGACAO: Record<IconeDeNavegacao, LucideIcon> = {
  painel: LayoutDashboard,
  inicio: House,
  "nova-solicitacao": FilePlus2,
  operacao: Truck,
  lake: Layers,
  lotes: Boxes,
  admin: Settings,
  relatorios: FileChartColumn,
};
