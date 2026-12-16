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
      execucao: {
        Row: {
          arquivo_caminho: string | null
          arquivo_nome: string | null
          created_at: string
          criado_por: string
          estornada_em: string | null
          estornada_por: string | null
          fechada_em: string | null
          fechada_por: string | null
          id: string
          lote_id: string | null
          motivo_estorno: string | null
          numero: string
          origem: Database["public"]["Enums"]["origem_execucao"]
          quantidade_de_linhas: number
          resumo: NonNullable<Json>
          status: Database["public"]["Enums"]["status_execucao"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_caminho?: string | null
          arquivo_nome?: string | null
          created_at?: string
          criado_por: string
          estornada_em?: string | null
          estornada_por?: string | null
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          lote_id?: string | null
          motivo_estorno?: string | null
          numero: string
          origem: Database["public"]["Enums"]["origem_execucao"]
          quantidade_de_linhas?: number
          resumo?: NonNullable<Json>
          status?: Database["public"]["Enums"]["status_execucao"]
          updated_at?: string
        }
        Update: {
          arquivo_caminho?: string | null
          arquivo_nome?: string | null
          created_at?: string
          criado_por?: string
          estornada_em?: string | null
          estornada_por?: string | null
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          lote_id?: string | null
          motivo_estorno?: string | null
          numero?: string
          origem?: Database["public"]["Enums"]["origem_execucao"]
          quantidade_de_linhas?: number
          resumo?: NonNullable<Json>
          status?: Database["public"]["Enums"]["status_execucao"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "execucao_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucao_estornada_por_fkey"
            columns: ["estornada_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucao_fechada_por_fkey"
            columns: ["fechada_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execucao_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote"
            referencedColumns: ["id"]
          },
        ]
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
      lote: {
        Row: {
          cancelado_em: string | null
          cancelado_por: string | null
          created_at: string
          criado_por: string
          destino_cd: string
          fechado_em: string | null
          filtros: NonNullable<Json>
          id: string
          numero: string
          origem_cd: string
          quantidade_de_linhas: number
          status: Database["public"]["Enums"]["status_lote"]
          teto_valor: number
          updated_at: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          created_at?: string
          criado_por: string
          destino_cd: string
          fechado_em?: string | null
          filtros?: NonNullable<Json>
          id?: string
          numero: string
          origem_cd: string
          quantidade_de_linhas?: number
          status?: Database["public"]["Enums"]["status_lote"]
          teto_valor: number
          updated_at?: string
          valor_total?: number
        }
        Update: {
          cancelado_em?: string | null
          cancelado_por?: string | null
          created_at?: string
          criado_por?: string
          destino_cd?: string
          fechado_em?: string | null
          filtros?: NonNullable<Json>
          id?: string
          numero?: string
          origem_cd?: string
          quantidade_de_linhas?: number
          status?: Database["public"]["Enums"]["status_lote"]
          teto_valor?: number
          updated_at?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "lote_cancelado_por_fkey"
            columns: ["cancelado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lote_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lote_destino_cd_fkey"
            columns: ["destino_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "lote_origem_cd_fkey"
            columns: ["origem_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
        ]
      }
      numeracao: {
        Row: {
          ano: number
          prefixo: string
          ultimo_numero: number
        }
        ComputedFields: never
        Insert: {
          ano: number
          prefixo: string
          ultimo_numero: number
        }
        Update: {
          ano?: number
          prefixo?: string
          ultimo_numero?: number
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
      solicitacao: {
        Row: {
          concluida_em: string | null
          created_at: string
          criado_por: string
          enviada_em: string | null
          id: string
          inativada_em: string | null
          inativada_por: string | null
          motivo_inativacao: string | null
          numero: string | null
          observacao: string | null
          status: Database["public"]["Enums"]["status_solicitacao"]
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concluida_em?: string | null
          created_at?: string
          criado_por: string
          enviada_em?: string | null
          id?: string
          inativada_em?: string | null
          inativada_por?: string | null
          motivo_inativacao?: string | null
          numero?: string | null
          observacao?: string | null
          status?: Database["public"]["Enums"]["status_solicitacao"]
          titulo: string
          updated_at?: string
        }
        Update: {
          concluida_em?: string | null
          created_at?: string
          criado_por?: string
          enviada_em?: string | null
          id?: string
          inativada_em?: string | null
          inativada_por?: string | null
          motivo_inativacao?: string | null
          numero?: string | null
          observacao?: string | null
          status?: Database["public"]["Enums"]["status_solicitacao"]
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_inativada_por_fkey"
            columns: ["inativada_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacao_item: {
        Row: {
          cmv_unitario: number | null
          created_at: string
          destino_cd: string
          execucao_id: string | null
          executado_em: string | null
          executado_por: string | null
          id: string
          linha: number
          lote_id: string | null
          motivo: string | null
          origem_cd: string
          produto_codigo: number
          quantidade_executada: number | null
          quantidade_solicitada: number
          solicitacao_id: string
          status: Database["public"]["Enums"]["status_item"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cmv_unitario?: number | null
          created_at?: string
          destino_cd: string
          execucao_id?: string | null
          executado_em?: string | null
          executado_por?: string | null
          id?: string
          linha: number
          lote_id?: string | null
          motivo?: string | null
          origem_cd: string
          produto_codigo: number
          quantidade_executada?: number | null
          quantidade_solicitada: number
          solicitacao_id: string
          status?: Database["public"]["Enums"]["status_item"]
          updated_at?: string
        }
        Update: {
          cmv_unitario?: number | null
          created_at?: string
          destino_cd?: string
          execucao_id?: string | null
          executado_em?: string | null
          executado_por?: string | null
          id?: string
          linha?: number
          lote_id?: string | null
          motivo?: string | null
          origem_cd?: string
          produto_codigo?: number
          quantidade_executada?: number | null
          quantidade_solicitada?: number
          solicitacao_id?: string
          status?: Database["public"]["Enums"]["status_item"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_item_destino_cd_fkey"
            columns: ["destino_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "execucao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_executado_por_fkey"
            columns: ["executado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_origem_cd_fkey"
            columns: ["origem_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_produto_codigo_fkey"
            columns: ["produto_codigo"]
            isOneToOne: false
            referencedRelation: "produto"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
        ]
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
      solicitacao_item_detalhado: {
        Row: {
          cmv_unitario: number | null
          created_at: string | null
          destino_cd: string | null
          esta_em_conferencia: boolean | null
          execucao_id: string | null
          execucao_numero: string | null
          executado_em: string | null
          executado_por: string | null
          id: string | null
          linha: number | null
          lote_id: string | null
          lote_numero: string | null
          motivo: string | null
          origem_cd: string | null
          pode_ser_editada: boolean | null
          produto_codigo: number | null
          produto_comprador: string | null
          produto_descricao: string | null
          produto_laboratorio: string | null
          produto_situacao: string | null
          produto_tipo_de_conservacao: string | null
          produto_tributacao: string | null
          quantidade_executada: number | null
          quantidade_solicitada: number | null
          solicitacao_id: string | null
          status: Database["public"]["Enums"]["status_item"] | null
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "solicitacao_item_destino_cd_fkey"
            columns: ["destino_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "execucao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_executado_por_fkey"
            columns: ["executado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_origem_cd_fkey"
            columns: ["origem_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_produto_codigo_fkey"
            columns: ["produto_codigo"]
            isOneToOne: false
            referencedRelation: "produto"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacao_resumo: {
        Row: {
          concluida_em: string | null
          created_at: string | null
          criado_por: string | null
          criado_por_nome: string | null
          dias_em_aberto: number | null
          enviada_em: string | null
          id: string | null
          inativada_em: string | null
          inativada_por: string | null
          motivo_inativacao: string | null
          numero: string | null
          observacao: string | null
          quantidade_de_linhas: number | null
          quantidade_de_linhas_finalizadas: number | null
          status: Database["public"]["Enums"]["status_solicitacao"] | null
          titulo: string | null
          updated_at: string | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "solicitacao_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_inativada_por_fkey"
            columns: ["inativada_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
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
      calcular_linha_pode_ser_editada: {
        Args: {
          lote_id: string
          status: Database["public"]["Enums"]["status_item"]
        }
        Returns: boolean
      }
      calcular_nome_do_novo_usuario: {
        Args: { email: string; metadados: Json }
        Returns: string
      }
      calcular_solicitacao_aceita_alteracao_de_linhas: {
        Args: { status: Database["public"]["Enums"]["status_solicitacao"] }
        Returns: boolean
      }
      calcular_status_e_final: {
        Args: { status: Database["public"]["Enums"]["status_item"] }
        Returns: boolean
      }
      calcular_status_pelas_linhas: {
        Args: { id_da_solicitacao: string }
        Returns: Database["public"]["Enums"]["status_solicitacao"]
      }
      constantes_do_sistema: { Args: Record<PropertyKey, never>; Returns: Json }
      gerar_proximo_numero: {
        Args: { prefixo_do_numero: string }
        Returns: string
      }
      lancar_erro_de_negocio: {
        Args: { codigo: string; mensagem: string }
        Returns: undefined
      }
      obter_constante_inteira: {
        Args: { nome_da_constante: string }
        Returns: number
      }
      obter_constante_texto: {
        Args: { nome_da_constante: string }
        Returns: string
      }
      perfil_atual: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["perfil_usuario"]
      }
      recalcular_status_da_solicitacao: {
        Args: { id_da_solicitacao: string }
        Returns: undefined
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
