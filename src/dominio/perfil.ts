/** Espelho do enum perfil_usuario do banco. */
export const PERFIS = ["planejamento", "comercial", "operacao", "admin"] as const;
export type Perfil = (typeof PERFIS)[number];

export const ROTULO_DO_PERFIL: Record<Perfil, string> = {
  planejamento: "Planejamento",
  comercial: "Comercial",
  operacao: "Operação",
  admin: "Administrador",
};

export const PERFIS_SOLICITANTES: readonly Perfil[] = ["planejamento", "comercial", "admin"];
export const PERFIS_DA_OPERACAO: readonly Perfil[] = ["operacao", "admin"];
export const PERFIS_DE_ADMINISTRACAO: readonly Perfil[] = ["admin"];
