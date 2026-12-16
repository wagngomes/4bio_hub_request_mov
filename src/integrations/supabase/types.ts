export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      cd: {
        Row: {
          codigo: string
          created_at: string
          esta_ativo: boolean
          nome: string
          sigla: string | null
          uf: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          esta_ativo?: boolean
          nome: string
          sigla?: string | null
          uf: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          esta_ativo?: boolean
          nome?: string
          sigla?: string | null
          uf?: string
          updated_at?: string
        }
        Relationships: []
      }
      config_app: {
        Row: {
          created_at: string
          dominios_permitidos: string[]
          emails_admin_iniciais: string[]
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dominios_permitidos?: string[]
          emails_admin_iniciais?: string[]
          id?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          dominios_permitidos?: string[]
          emails_admin_iniciais?: string[]
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      config_notificacao: {
        Row: {
          created_at: string
          emails: string[]
          esta_ativo: boolean
          evento: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emails?: string[]
          esta_ativo?: boolean
          evento: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          emails?: string[]
          esta_ativo?: boolean
          evento?: string
          updated_at?: string
        }
        Relationships: []
      }
      fila_email: {
        Row: {
          created_at: string
          destinatarios: string[]
          enviado_em: string | null
          erro: string | null
          evento: string
          id: string
          payload: NonNullable<Json>
          status: string
          tentativas: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destinatarios: string[]
          enviado_em?: string | null
          erro?: string | null
          evento: string
          id?: string
          payload?: NonNullable<Json>
          status?: string
          tentativas?: number
        }
        Update: {
          created_at?: string
          destinatarios?: string[]
          enviado_em?: string | null
          erro?: string | null
          evento?: string
          id?: string
          payload?: NonNullable<Json>
          status?: string
          tentativas?: number
        }
        Relationships: []
      }
      historico: {
        Row: {
          acao: string
          antes: Json | null
          created_at: string
          depois: Json | null
          id: number
          registro_id: string
          tabela: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          created_at?: string
          depois?: Json | null
          id?: number
          registro_id: string
          tabela: string
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          antes?: Json | null
          created_at?: string
          depois?: Json | null
          id?: number
          registro_id?: string
          tabela?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      produto: {
        Row: {
          aplicacao: boolean | null
          cmv: number | null
          codigo: number
          codigo_tuss: string | null
          comprador: string | null
          convenio_icms: string | null
          created_at: string
          desconto_padrao: number | null
          descricao: string
          descricao_referencia_tributaria: string | null
          descricao_tipo_registro_anvisa: string | null
          ean: string | null
          grupo: string | null
          laboratorio: string | null
          ncm: string | null
          preco_fabrica: number | null
          preco_maximo: number | null
          preco_venda: number | null
          referencia_tributaria: string | null
          secao: string | null
          situacao_do_produto: string
          sub_grupo: string | null
          tipo_de_conservacao: string | null
          tipo_de_icms: string | null
          tipo_registro_anvisa: string | null
          tributacao: string | null
          uf: string | null
          updated_at: string
          via_de_administracao: string | null
        }
        ComputedFields: never
        Insert: {
          aplicacao?: boolean | null
          cmv?: number | null
          codigo: number
          codigo_tuss?: string | null
          comprador?: string | null
          convenio_icms?: string | null
          created_at?: string
          desconto_padrao?: number | null
          descricao: string
          descricao_referencia_tributaria?: string | null
          descricao_tipo_registro_anvisa?: string | null
          ean?: string | null
          grupo?: string | null
          laboratorio?: string | null
          ncm?: string | null
          preco_fabrica?: number | null
          preco_maximo?: number | null
          preco_venda?: number | null
          referencia_tributaria?: string | null
          secao?: string | null
          situacao_do_produto: string
          sub_grupo?: string | null
          tipo_de_conservacao?: string | null
          tipo_de_icms?: string | null
          tipo_registro_anvisa?: string | null
          tributacao?: string | null
          uf?: string | null
          updated_at?: string
          via_de_administracao?: string | null
        }
        Update: {
          aplicacao?: boolean | null
          cmv?: number | null
          codigo?: number
          codigo_tuss?: string | null
          comprador?: string | null
          convenio_icms?: string | null
          created_at?: string
          desconto_padrao?: number | null
          descricao?: string
          descricao_referencia_tributaria?: string | null
          descricao_tipo_registro_anvisa?: string | null
          ean?: string | null
          grupo?: string | null
          laboratorio?: string | null
          ncm?: string | null
          preco_fabrica?: number | null
          preco_maximo?: number | null
          preco_venda?: number | null
          referencia_tributaria?: string | null
          secao?: string | null
          situacao_do_produto?: string
          sub_grupo?: string | null
          tipo_de_conservacao?: string | null
          tipo_de_icms?: string | null
          tipo_registro_anvisa?: string | null
          tributacao?: string | null
          uf?: string | null
          updated_at?: string
          via_de_administracao?: string | null
        }
        Relationships: []
      }
      usuario: {
        Row: {
          created_at: string
          email: string
          esta_ativo: boolean
          id: string
          nome: string
          perfil: Database["public"]["Enums"]["perfil_usuario"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          esta_ativo?: boolean
          id: string
          nome: string
          perfil?: Database["public"]["Enums"]["perfil_usuario"] | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          esta_ativo?: boolean
          id?: string
          nome?: string
          perfil?: Database["public"]["Enums"]["perfil_usuario"] | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calcular_dominio_e_permitido: {
        Args: { email: string }
        Returns: boolean
      }
      calcular_e_admin_ativo: {
        Args: {
          esta_ativo: boolean
          perfil: Database["public"]["Enums"]["perfil_usuario"]
        }
        Returns: boolean
      }
      calcular_e_admin_inicial: { Args: { email: string }; Returns: boolean }
      calcular_nome_do_novo_usuario: {
        Args: { email: string; metadados: Json }
        Returns: string
      }
      constantes_do_sistema: { Args: Record<PropertyKey, never>; Returns: Json }
      lancar_erro_de_negocio: {
        Args: { codigo: string; mensagem: string }
        Returns: undefined
      }
      obter_constante_inteira: {
        Args: { nome_da_constante: string }
        Returns: number
      }
      perfil_atual: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["perfil_usuario"]
      }
    }
    Enums: {
      origem_execucao: "excel" | "tela"
      perfil_usuario: "planejamento" | "operacao" | "comercial" | "admin"
      status_execucao: "em_conferencia" | "fechada" | "estornada"
      status_item:
        | "pendente"
        | "em_processamento"
        | "transferido"
        | "transferido_parcial"
        | "nao_realizado"
      status_lote: "aberto" | "importado" | "fechado" | "cancelado"
      status_solicitacao:
        | "rascunho"
        | "enviada"
        | "em_execucao"
        | "concluida"
        | "concluida_com_pendencias"
        | "inativa"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      origem_execucao: ["excel", "tela"],
      perfil_usuario: ["planejamento", "operacao", "comercial", "admin"],
      status_execucao: ["em_conferencia", "fechada", "estornada"],
      status_item: [
        "pendente",
        "em_processamento",
        "transferido",
        "transferido_parcial",
        "nao_realizado",
      ],
      status_lote: ["aberto", "importado", "fechado", "cancelado"],
      status_solicitacao: [
        "rascunho",
        "enviada",
        "em_execucao",
        "concluida",
        "concluida_com_pendencias",
        "inativa",
      ],
    },
  },
} as const
