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
      cd_notificacao: {
        Row: {
          cd_codigo: string
          created_at: string
          emails_como_destino: string[]
          emails_como_origem: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cd_codigo: string
          created_at?: string
          emails_como_destino?: string[]
          emails_como_origem?: string[]
          updated_at?: string
        }
        Update: {
          cd_codigo?: string
          created_at?: string
          emails_como_destino?: string[]
          emails_como_origem?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cd_notificacao_cd_codigo_fkey"
            columns: ["cd_codigo"]
            isOneToOne: true
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
        ]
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
          {
            foreignKeyName: "execucao_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote_resumo"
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
          processando_desde: string | null
          status: string
          tentativas: number
          ultima_tentativa_em: string | null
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
          processando_desde?: string | null
          status?: string
          tentativas?: number
          ultima_tentativa_em?: string | null
        }
        Update: {
          created_at?: string
          destinatarios?: string[]
          enviado_em?: string | null
          erro?: string | null
          evento?: string
          id?: string
          payload?: NonNullable<Json>
          processando_desde?: string | null
          status?: string
          tentativas?: number
          ultima_tentativa_em?: string | null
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
          validar_lote_pode_ser_cancelado: undefined | null
          validar_lote_pode_ser_fechado: undefined | null
        }
        ComputedFields:
          | "validar_lote_pode_ser_cancelado"
          | "validar_lote_pode_ser_fechado"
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
      relatorio: {
        Row: {
          blocos: string[]
          cds: string[]
          created_at: string
          criado_por: string | null
          destinatarios: string[]
          dias_da_semana: number[]
          esta_ativo: boolean
          horario: string
          id: string
          nome: string
          ultimo_envio_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocos: string[]
          cds?: string[]
          created_at?: string
          criado_por?: string | null
          destinatarios: string[]
          dias_da_semana: number[]
          esta_ativo?: boolean
          horario: string
          id?: string
          nome: string
          ultimo_envio_em?: string | null
          updated_at?: string
        }
        Update: {
          blocos?: string[]
          cds?: string[]
          created_at?: string
          criado_por?: string | null
          destinatarios?: string[]
          dias_da_semana?: number[]
          esta_ativo?: boolean
          horario?: string
          id?: string
          nome?: string
          ultimo_envio_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
        ]
      }
      rota: {
        Row: {
          created_at: string
          destino_cd: string
          esta_habilitada: boolean
          id: string
          origem_cd: string
          sla_em_dias_uteis: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destino_cd: string
          esta_habilitada: boolean
          id?: string
          origem_cd: string
          sla_em_dias_uteis?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          destino_cd?: string
          esta_habilitada?: boolean
          id?: string
          origem_cd?: string
          sla_em_dias_uteis?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rota_destino_cd_fkey"
            columns: ["destino_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "rota_origem_cd_fkey"
            columns: ["origem_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
        ]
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
          validar_solicitacao_aceita_alteracao: undefined | null
          validar_solicitacao_pode_ser_enviada: undefined | null
        }
        ComputedFields:
          | "validar_solicitacao_aceita_alteracao"
          | "validar_solicitacao_pode_ser_enviada"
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
          previsao_de_entrega: string | null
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
          previsao_de_entrega?: string | null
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
          previsao_de_entrega?: string | null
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
            foreignKeyName: "solicitacao_item_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "execucao_resumo"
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
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote_resumo"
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
      solicitacao_mensagem: {
        Row: {
          autor_id: string
          created_at: string
          id: string
          solicitacao_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          id?: string
          solicitacao_id: string
          texto: string
        }
        Update: {
          autor_id?: string
          created_at?: string
          id?: string
          solicitacao_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_mensagem_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacao_mensagem_leitura: {
        Row: {
          lida_ate: string
          solicitacao_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          lida_ate: string
          solicitacao_id: string
          usuario_id: string
        }
        Update: {
          lida_ate?: string
          solicitacao_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_mensagem_leitura_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_leitura_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_leitura_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuario"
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
      execucao_resumo: {
        Row: {
          arquivo_caminho: string | null
          arquivo_nome: string | null
          created_at: string | null
          criado_por: string | null
          criado_por_nome: string | null
          estornada_em: string | null
          fechada_em: string | null
          id: string | null
          lote_id: string | null
          lote_numero: string | null
          motivo_estorno: string | null
          numero: string | null
          origem: Database["public"]["Enums"]["origem_execucao"] | null
          pode_ser_desfeita: boolean | null
          quantidade_de_linhas: number | null
          resumo: Json | null
          status: Database["public"]["Enums"]["status_execucao"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "execucao_criado_por_fkey"
            columns: ["criado_por"]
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
          {
            foreignKeyName: "execucao_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote_resumo"
            referencedColumns: ["id"]
          },
        ]
      }
      indicadores_da_operacao: {
        Row: {
          linhas_pendentes: number | null
          lotes_abertos: number | null
          lotes_importados: number | null
          mais_antiga_dias_em_aberto: number | null
          mais_antiga_numero: string | null
          valor_pendente: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      linha_disponivel_da_operacao: {
        Row: {
          cmv_unitario: number | null
          destino_cd: string | null
          destino_nome: string | null
          id: string | null
          linha: number | null
          origem_cd: string | null
          origem_nome: string | null
          possui_cmv: boolean | null
          produto_codigo: number | null
          produto_comprador: string | null
          produto_descricao: string | null
          produto_laboratorio: string | null
          produto_tipo_de_conservacao: string | null
          produto_tributacao: string | null
          quantidade_solicitada: number | null
          solicitacao_enviada_em: string | null
          solicitacao_id: string | null
          solicitacao_numero: string | null
          solicitacao_titulo: string | null
          solicitante_nome: string | null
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
      linha_do_relatorio: {
        Row: {
          cmv_unitario: number | null
          destino_cd: string | null
          destino_nome: string | null
          execucao_fechada_em: string | null
          execucao_status: Database["public"]["Enums"]["status_execucao"] | null
          executado_em: string | null
          item_id: string | null
          lote_id: string | null
          lote_numero: string | null
          motivo: string | null
          numero_da_linha: number | null
          origem_cd: string | null
          origem_nome: string | null
          produto_codigo: number | null
          produto_descricao: string | null
          produto_laboratorio: string | null
          produto_tributacao: string | null
          quantidade_executada: number | null
          quantidade_solicitada: number | null
          solicitacao_enviada_em: string | null
          solicitacao_id: string | null
          solicitacao_numero: string | null
          solicitacao_status:
            | Database["public"]["Enums"]["status_solicitacao"]
            | null
          solicitacao_titulo: string | null
          solicitante_nome: string | null
          status: Database["public"]["Enums"]["status_item"] | null
          valor: number | null
          valor_executado: number | null
          calcular_json_da_linha_do_relatorio: Json | null
        }
        ComputedFields: "calcular_json_da_linha_do_relatorio"
        Relationships: [
          {
            foreignKeyName: "solicitacao_item_destino_cd_fkey"
            columns: ["destino_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote_resumo"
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
      lote_resumo: {
        Row: {
          cancelado_em: string | null
          created_at: string | null
          criado_por: string | null
          criado_por_nome: string | null
          destino_cd: string | null
          destino_nome: string | null
          fechado_em: string | null
          filtros: Json | null
          id: string | null
          numero: string | null
          origem_cd: string | null
          origem_nome: string | null
          pode_ser_cancelado: boolean | null
          pode_ser_fechado: boolean | null
          quantidade_de_linhas: number | null
          quantidade_de_linhas_com_resultado: number | null
          status: Database["public"]["Enums"]["status_lote"] | null
          teto_valor: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Relationships: [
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
      painel_processado_por_mes: {
        Row: {
          linhas_nao_realizadas: number | null
          linhas_processadas: number | null
          linhas_transferidas: number | null
          mes: string | null
          quantidade_transferida: number | null
          valor_transferido: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      painel_rotas_por_mes: {
        Row: {
          destino_cd: string | null
          destino_nome: string | null
          linhas_solicitadas: number | null
          mes: string | null
          origem_cd: string | null
          origem_nome: string | null
          quantidade_solicitada: number | null
          quantidade_transferida: number | null
          valor_solicitado: number | null
          valor_transferido: number | null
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
            foreignKeyName: "solicitacao_item_origem_cd_fkey"
            columns: ["origem_cd"]
            isOneToOne: false
            referencedRelation: "cd"
            referencedColumns: ["codigo"]
          },
        ]
      }
      painel_situacao_atual: {
        Row: {
          linhas_em_aberto: number | null
          linhas_em_conferencia: number | null
          linhas_em_lote: number | null
          linhas_na_fila: number | null
          solicitacoes_concluidas: number | null
          solicitacoes_em_aberto: number | null
          solicitacoes_em_rascunho: number | null
          valor_em_aberto: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      painel_tempo_das_etapas: {
        Row: {
          etapa: string | null
          mes: string | null
          quantidade: number | null
          soma_das_horas: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      resumo_das_mensagens_da_solicitacao: {
        Row: {
          quantidade_de_mensagens: number | null
          quantidade_nao_lida: number | null
          solicitacao_id: string | null
          ultima_mensagem_em: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
        ]
      }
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
          previsao_de_entrega: string | null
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
            foreignKeyName: "solicitacao_item_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "execucao_resumo"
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
            foreignKeyName: "solicitacao_item_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "lote_resumo"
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
      solicitacao_mensagem_detalhada: {
        Row: {
          autor_id: string | null
          autor_nome: string | null
          autor_perfil: Database["public"]["Enums"]["perfil_usuario"] | null
          created_at: string | null
          e_minha: boolean | null
          id: string | null
          solicitacao_id: string | null
          texto: string | null
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          autor_nome?: never
          autor_perfil?: never
          created_at?: string | null
          e_minha?: never
          id?: string | null
          solicitacao_id?: string | null
          texto?: string | null
        }
        Update: {
          autor_id?: string | null
          autor_nome?: never
          autor_perfil?: never
          created_at?: string | null
          e_minha?: never
          id?: string | null
          solicitacao_id?: string | null
          texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_mensagem_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "usuario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacao_mensagem_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacao_resumo"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacao_resumo: {
        Row: {
          aceita_alteracao: boolean | null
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
          pode_ser_inativada: boolean | null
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
      atualizar_solicitacao: {
        Args: { id_da_solicitacao: string; observacao?: string; titulo: string }
        Returns: undefined
      }
      calcular_bloco_de_linhas: {
        Args: {
          linhas: Database["public"]["Views"]["linha_do_relatorio"]["Row"][]
          tipo: string
        }
        Returns: Json
      }
      calcular_bloco_do_relatorio: {
        Args: { cds: string[]; fim: string; inicio: string; tipo: string }
        Returns: Json
      }
      calcular_bloco_enviadas_no_periodo: {
        Args: { cds: string[]; fim: string; inicio: string }
        Returns: Json
      }
      calcular_bloco_linhas_nao_realizadas: {
        Args: { cds: string[]; fim: string; inicio: string }
        Returns: Json
      }
      calcular_bloco_lotes_abertos: { Args: { cds: string[] }; Returns: Json }
      calcular_bloco_mais_antigas: { Args: { cds: string[] }; Returns: Json }
      calcular_bloco_resumo_em_numeros: {
        Args: { cds: string[]; fim: string; inicio: string }
        Returns: Json
      }
      calcular_codigo_do_cd: {
        Args: { codigo_ou_sigla: string }
        Returns: string
      }
      calcular_codigo_do_cd_cadastrado: {
        Args: { codigo_ou_sigla: string }
        Returns: string
      }
      calcular_colunas_alteradas: {
        Args: { antes: Json; depois: Json }
        Returns: string[]
      }
      calcular_contagem_das_rotas: { Args: { rotas: Json }; Returns: Json }
      calcular_dados_do_email_da_solicitacao: {
        Args: { id_da_solicitacao: string }
        Returns: Json
      }
      calcular_dados_do_relatorio: {
        Args: {
          blocos: string[]
          cds: string[]
          e_teste: boolean
          fim: string
          inicio: string
          nome: string
        }
        Returns: Json
      }
      calcular_data_de_hoje: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      calcular_data_somando_dias_uteis: {
        Args: { data_inicial: string; dias: number }
        Returns: string
      }
      calcular_destinatarios_configurados: {
        Args: { evento: string }
        Returns: string[]
      }
      calcular_destinatarios_do_evento: {
        Args: { evento: string; id_da_solicitacao: string }
        Returns: string[]
      }
      calcular_destinatarios_dos_cds: {
        Args: { id_da_solicitacao: string }
        Returns: string[]
      }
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
      calcular_email_e_valido: { Args: { email: string }; Returns: boolean }
      calcular_erro_da_rota: { Args: { rota: Json }; Returns: Json }
      calcular_erro_do_item: {
        Args: { id_da_solicitacao: string; item: Json }
        Returns: Json
      }
      calcular_erro_do_produto: { Args: { item: Json }; Returns: Json }
      calcular_erro_do_resultado: {
        Args: {
          id_do_lote: string
          item: Json
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: Json
      }
      calcular_erros_das_rotas: { Args: { rotas: Json }; Returns: Json }
      calcular_erros_dos_itens: {
        Args: { id_da_solicitacao: string; itens: Json }
        Returns: Json
      }
      calcular_erros_dos_resultados: {
        Args: {
          id_do_lote: string
          itens: Json
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: Json
      }
      calcular_execucao_e_a_ultima_do_lote: {
        Args: { id_da_execucao: string }
        Returns: boolean
      }
      calcular_execucao_fecha_ao_registrar: {
        Args: { origem: Database["public"]["Enums"]["origem_execucao"] }
        Returns: boolean
      }
      calcular_execucao_pode_ser_desfeita: {
        Args: {
          id_da_execucao: string
          status: Database["public"]["Enums"]["status_execucao"]
        }
        Returns: boolean
      }
      calcular_horas_entre: {
        Args: { fim: string; inicio: string }
        Returns: number
      }
      calcular_inicio_do_periodo_do_relatorio: {
        Args: { agora: string; ultimo_envio_em: string }
        Returns: string
      }
      calcular_json_da_linha_do_relatorio: {
        Args: {
          linha: Omit<
            Database["public"]["Views"]["linha_do_relatorio"]["Row"],
            Database["public"]["Views"]["linha_do_relatorio"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      calcular_json_das_linhas: {
        Args: {
          linhas: Database["public"]["Views"]["linha_do_relatorio"]["Row"][]
        }
        Returns: Json
      }
      calcular_json_das_solicitacoes: {
        Args: {
          linhas: Database["public"]["Views"]["linha_do_relatorio"]["Row"][]
        }
        Returns: Json
      }
      calcular_linha_entra_no_relatorio: {
        Args: { cds: string[]; destino_cd: string; origem_cd: string }
        Returns: boolean
      }
      calcular_linha_esta_disponivel_para_a_operacao: {
        Args: {
          lote_id: string
          status_da_linha: Database["public"]["Enums"]["status_item"]
          status_da_solicitacao: Database["public"]["Enums"]["status_solicitacao"]
        }
        Returns: boolean
      }
      calcular_linha_pode_ser_editada: {
        Args: {
          lote_id: string
          status: Database["public"]["Enums"]["status_item"]
        }
        Returns: boolean
      }
      calcular_linha_possui_cmv: {
        Args: { cmv_unitario: number }
        Returns: boolean
      }
      calcular_linhas_candidatas_aos_lotes: {
        Args: { destino: string; filtros: Json; origem: string }
        Returns: {
          cmv_unitario: number
          item_id: string
          linha: number
          produto_codigo: number
          produto_descricao: string
          quantidade_solicitada: number
          solicitacao_numero: string
          valor: number
        }[]
      }
      calcular_linhas_em_aberto: {
        Args: { cds: string[] }
        Returns: Database["public"]["Views"]["linha_do_relatorio"]["Row"][]
      }
      calcular_linhas_processadas: {
        Args: { cds: string[]; fim: string; inicio: string }
        Returns: Database["public"]["Views"]["linha_do_relatorio"]["Row"][]
      }
      calcular_lista_de_emails: {
        Args: { emails: string[] }
        Returns: string[]
      }
      calcular_lote_pode_ser_cancelado: {
        Args: {
          possui_linha_com_resultado: boolean
          status: Database["public"]["Enums"]["status_lote"]
        }
        Returns: boolean
      }
      calcular_lote_pode_ser_fechado: {
        Args: { status: Database["public"]["Enums"]["status_lote"] }
        Returns: boolean
      }
      calcular_lotes: {
        Args: { destino: string; filtros: Json; origem: string; teto: number }
        Returns: Json
      }
      calcular_mes_no_sistema: { Args: { momento: string }; Returns: string }
      calcular_nome_do_novo_usuario: {
        Args: { email: string; metadados: Json }
        Returns: string
      }
      calcular_nome_do_usuario: {
        Args: { id_do_usuario: string }
        Returns: string
      }
      calcular_perfil_do_usuario: {
        Args: { id_do_usuario: string }
        Returns: Database["public"]["Enums"]["perfil_usuario"]
      }
      calcular_perfil_pode_usar_pasta_de_importacao: {
        Args: {
          pasta: string
          perfil: Database["public"]["Enums"]["perfil_usuario"]
        }
        Returns: boolean
      }
      calcular_previa_do_relatorio: {
        Args: {
          blocos: string[]
          cds: string[]
          id_do_relatorio: string
          nome: string
        }
        Returns: Json
      }
      calcular_previa_dos_produtos: { Args: { itens: Json }; Returns: Json }
      calcular_previsao_de_entrega: {
        Args: {
          destino: string
          executado_em: string
          origem: string
          status: Database["public"]["Enums"]["status_item"]
        }
        Returns: string
      }
      calcular_proxima_linha_livre: {
        Args: { id_da_solicitacao: string }
        Returns: number
      }
      calcular_relatorio_esta_na_hora: {
        Args: {
          agora: string
          registro: Omit<
            Database["public"]["Tables"]["relatorio"]["Row"],
            Database["public"]["Tables"]["relatorio"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      calcular_resumo_dos_resultados: { Args: { itens: Json }; Returns: Json }
      calcular_rota_esta_habilitada: {
        Args: { destino: string; origem: string }
        Returns: boolean
      }
      calcular_solicitacao_aceita_alteracao_de_linhas: {
        Args: { status: Database["public"]["Enums"]["status_solicitacao"] }
        Returns: boolean
      }
      calcular_solicitacao_pode_ser_inativada: {
        Args: {
          quantidade_de_linhas_fora_de_pendente: number
          status: Database["public"]["Enums"]["status_solicitacao"]
        }
        Returns: boolean
      }
      calcular_status_do_resultado: {
        Args: { quantidade_executada: number; quantidade_solicitada: number }
        Returns: Database["public"]["Enums"]["status_item"]
      }
      calcular_status_e_final: {
        Args: { status: Database["public"]["Enums"]["status_item"] }
        Returns: boolean
      }
      calcular_status_pelas_linhas: {
        Args: { id_da_solicitacao: string }
        Returns: Database["public"]["Enums"]["status_solicitacao"]
      }
      calcular_tipos_de_bloco_do_relatorio: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      calcular_usuario_ve_solicitacao: {
        Args: {
          criado_por: string
          id_do_usuario: string
          perfil: Database["public"]["Enums"]["perfil_usuario"]
          status: Database["public"]["Enums"]["status_solicitacao"]
        }
        Returns: boolean
      }
      calcular_valor_da_linha: {
        Args: { cmv_unitario: number; quantidade: number }
        Returns: number
      }
      calcular_valor_passa_no_filtro: {
        Args: { valor: string; valores_permitidos: Json }
        Returns: boolean
      }
      cancelar_lote: { Args: { id_do_lote: string }; Returns: undefined }
      constantes_do_sistema: { Args: Record<PropertyKey, never>; Returns: Json }
      criar_lotes: {
        Args: { destino: string; filtros: Json; origem: string; teto: number }
        Returns: Json
      }
      criar_solicitacao: {
        Args: { observacao?: string; titulo: string }
        Returns: string
      }
      definir_ativo: {
        Args: { id_do_usuario: string; novo_esta_ativo: boolean }
        Returns: undefined
      }
      definir_perfil: {
        Args: {
          id_do_usuario: string
          novo_perfil: Database["public"]["Enums"]["perfil_usuario"]
        }
        Returns: undefined
      }
      desfazer_execucao: {
        Args: { id_da_execucao: string; motivo: string }
        Returns: undefined
      }
      enfileirar_email: {
        Args: { destinatarios: string[]; evento: string; payload: Json }
        Returns: string
      }
      enfileirar_email_da_solicitacao: {
        Args: { evento: string; id_da_solicitacao: string }
        Returns: string
      }
      enfileirar_email_de_promocao_a_admin: {
        Args: { id_do_usuario: string }
        Returns: string
      }
      enfileirar_email_de_solicitacao_enviada: {
        Args: { id_da_solicitacao: string }
        Returns: string
      }
      enfileirar_email_do_relatorio: {
        Args: {
          agora: string
          e_teste: boolean
          registro: Omit<
            Database["public"]["Tables"]["relatorio"]["Row"],
            Database["public"]["Tables"]["relatorio"]["ComputedFields"]
          >
        }
        Returns: string
      }
      enfileirar_emails_de_retorno: {
        Args: { ids_das_execucoes: string[] }
        Returns: string[]
      }
      enfileirar_relatorios_devidos: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      enviar_mensagem: {
        Args: { id_da_solicitacao: string; texto: string }
        Returns: string
      }
      enviar_relatorio_agora: {
        Args: { id_do_relatorio: string }
        Returns: Json
      }
      enviar_solicitacao: { Args: { id_da_solicitacao: string }; Returns: Json }
      excluir_relatorio: {
        Args: { id_do_relatorio: string }
        Returns: undefined
      }
      exigir_acesso_a_solicitacao: {
        Args: { id_da_solicitacao: string }
        Returns: {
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
        SetofOptions: {
          from: "*"
          to: "solicitacao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      exigir_execucao_existente: {
        Args: { id_da_execucao: string }
        Returns: {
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
        SetofOptions: {
          from: "*"
          to: "execucao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      exigir_lote_existente: {
        Args: { id_do_lote: string }
        Returns: {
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
        SetofOptions: {
          from: "*"
          to: "lote"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      exigir_perfil: {
        Args: {
          perfis_permitidos: Database["public"]["Enums"]["perfil_usuario"][]
        }
        Returns: Database["public"]["Enums"]["perfil_usuario"]
      }
      exigir_solicitacao_visivel: {
        Args: { id_da_solicitacao: string }
        Returns: {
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
        SetofOptions: {
          from: "*"
          to: "solicitacao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      exigir_usuario_existente: {
        Args: { id_do_usuario: string }
        Returns: {
          created_at: string
          email: string
          esta_ativo: boolean
          id: string
          nome: string
          perfil: Database["public"]["Enums"]["perfil_usuario"] | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuario"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fechar_execucoes_pendentes: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fechar_lote: { Args: { id_do_lote: string }; Returns: Json }
      gerar_proximo_numero: {
        Args: { prefixo_do_numero: string }
        Returns: string
      }
      gravar_itens_da_solicitacao: {
        Args: { id_da_solicitacao: string; itens: Json }
        Returns: Json
      }
      gravar_produtos: { Args: { itens: Json }; Returns: Json }
      gravar_rotas: { Args: { rotas: Json }; Returns: undefined }
      importar_rotas: { Args: { rotas: Json }; Returns: Json }
      inativar_solicitacao: {
        Args: { id_da_solicitacao: string; motivo: string }
        Returns: Json
      }
      lancar_erro_de_negocio: {
        Args: { codigo: string; mensagem: string }
        Returns: undefined
      }
      ligar_notificacao: {
        Args: { esta_ativo: boolean; evento: string }
        Returns: undefined
      }
      listar_dominios_permitidos: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      listar_historico_da_solicitacao: {
        Args: { id_da_solicitacao: string }
        Returns: {
          acao: string
          antes: Json
          created_at: string
          depois: Json
          id: number
          tabela: string
          usuario_id: string
          usuario_nome: string
        }[]
      }
      marcar_candidatas_da_rota_como_travadas: {
        Args: { destino: string; origem: string }
        Returns: undefined
      }
      marcar_email_com_erro: {
        Args: { erro: string; id_do_email: string }
        Returns: undefined
      }
      marcar_email_como_enviado: {
        Args: { id_do_email: string }
        Returns: undefined
      }
      marcar_email_para_reenvio: {
        Args: { id_do_email: string }
        Returns: undefined
      }
      marcar_execucao_como_estornada: {
        Args: {
          motivo: string
          registro: Omit<
            Database["public"]["Tables"]["execucao"]["Row"],
            Database["public"]["Tables"]["execucao"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      marcar_execucoes_como_fechadas: {
        Args: { fechada_por: string; ids_das_execucoes: string[] }
        Returns: string[]
      }
      marcar_linhas_no_lote: {
        Args: { id_do_lote: string; ids_dos_itens: string[] }
        Returns: undefined
      }
      marcar_lote_como_cancelado: {
        Args: { id_do_lote: string }
        Returns: undefined
      }
      marcar_lote_como_importado_se_completo: {
        Args: { id_do_lote: string }
        Returns: undefined
      }
      marcar_lotes_completos_como_fechados: {
        Args: { ids_dos_lotes: string[] }
        Returns: number
      }
      marcar_mensagens_como_lidas: {
        Args: { id_da_solicitacao: string }
        Returns: undefined
      }
      marcar_mensagens_lidas_ate: {
        Args: {
          id_da_solicitacao: string
          id_do_usuario: string
          instante: string
        }
        Returns: undefined
      }
      marcar_resultados_das_linhas: {
        Args: { id_da_execucao: string; itens: Json }
        Returns: undefined
      }
      marcar_solicitacao_como_enviada: {
        Args: { id_da_solicitacao: string }
        Returns: string
      }
      marcar_solicitacao_como_inativa: {
        Args: { id_da_solicitacao: string; motivo: string }
        Returns: undefined
      }
      montar_erro: { Args: { codigo: string; mensagem: string }; Returns: Json }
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
      reenviar_email: { Args: { id_do_email: string }; Returns: string }
      registrar_execucao: {
        Args: {
          arquivo_caminho: string
          arquivo_nome: string
          id_da_execucao?: string
          id_do_lote: string
          itens: Json
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: Json
      }
      remover_item: { Args: { id_do_item: string }; Returns: undefined }
      reservar_emails_para_envio: {
        Args: { ids_dos_emails?: string[] }
        Returns: {
          created_at: string
          destinatarios: string[]
          enviado_em: string | null
          erro: string | null
          evento: string
          id: string
          payload: NonNullable<Json>
          processando_desde: string | null
          status: string
          tentativas: number
          ultima_tentativa_em: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "fila_email"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      salvar_cd: {
        Args: {
          codigo: string
          e_novo: boolean
          esta_ativo: boolean
          nome: string
          sigla: string
          uf: string
        }
        Returns: string
      }
      salvar_config_app: {
        Args: { dominios_permitidos: string[]; emails_admin_iniciais: string[] }
        Returns: undefined
      }
      salvar_config_notificacao: {
        Args: { emails: string[]; esta_ativo: boolean; evento: string }
        Returns: undefined
      }
      salvar_itens: {
        Args: { id_da_solicitacao: string; itens: Json }
        Returns: Json
      }
      salvar_notificacao_do_cd: {
        Args: {
          cd_codigo: string
          emails_como_destino: string[]
          emails_como_origem: string[]
        }
        Returns: undefined
      }
      salvar_produto: {
        Args: { e_novo: boolean; produto: Json }
        Returns: number
      }
      salvar_relatorio: {
        Args: {
          blocos: string[]
          cds: string[]
          destinatarios: string[]
          dias_da_semana: number[]
          esta_ativo: boolean
          horario: string
          id_do_relatorio: string
          nome: string
        }
        Returns: string
      }
      salvar_rota: {
        Args: {
          destino: string
          esta_habilitada: boolean
          origem: string
          sla_em_dias_uteis: number
        }
        Returns: undefined
      }
      simular_execucao: {
        Args: {
          id_do_lote: string
          itens: Json
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: Json
      }
      simular_importacao_de_rotas: { Args: { rotas: Json }; Returns: Json }
      simular_importacao_produtos: { Args: { itens: Json }; Returns: Json }
      simular_itens: {
        Args: { id_da_solicitacao: string; itens: Json }
        Returns: Json
      }
      simular_lotes: {
        Args: { destino: string; filtros: Json; origem: string; teto: number }
        Returns: Json
      }
      upsert_produtos: { Args: { itens: Json }; Returns: Json }
      validar_arquivo_da_execucao: {
        Args: {
          arquivo_caminho: string
          arquivo_nome: string
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: undefined
      }
      validar_cd_existe: { Args: { codigo: string }; Returns: undefined }
      validar_email_pode_ser_reenviado: {
        Args: { id_do_email: string }
        Returns: undefined
      }
      validar_execucao_pode_ser_desfeita: {
        Args: {
          motivo: string
          registro: Omit<
            Database["public"]["Tables"]["execucao"]["Row"],
            Database["public"]["Tables"]["execucao"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_lista_de_emails: {
        Args: { emails: string[] }
        Returns: undefined
      }
      validar_lote_da_execucao: {
        Args: {
          id_do_lote: string
          origem: Database["public"]["Enums"]["origem_execucao"]
        }
        Returns: undefined
      }
      validar_lote_pode_ser_cancelado: {
        Args: {
          registro: Omit<
            Database["public"]["Tables"]["lote"]["Row"],
            Database["public"]["Tables"]["lote"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_lote_pode_ser_fechado: {
        Args: {
          registro: Omit<
            Database["public"]["Tables"]["lote"]["Row"],
            Database["public"]["Tables"]["lote"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_mensagem: {
        Args: {
          registro: Omit<
            Database["public"]["Tables"]["solicitacao"]["Row"],
            Database["public"]["Tables"]["solicitacao"]["ComputedFields"]
          >
          texto: string
        }
        Returns: undefined
      }
      validar_parametros_dos_lotes: {
        Args: { destino: string; filtros: Json; origem: string; teto: number }
        Returns: undefined
      }
      validar_previa_sem_erros: { Args: { previa: Json }; Returns: undefined }
      validar_relatorio: {
        Args: {
          blocos: string[]
          cds: string[]
          destinatarios: string[]
          dias_da_semana: number[]
          horario: string
          nome: string
        }
        Returns: undefined
      }
      validar_solicitacao_aceita_alteracao: {
        Args: {
          registro: Omit<
            Database["public"]["Tables"]["solicitacao"]["Row"],
            Database["public"]["Tables"]["solicitacao"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_solicitacao_pode_ser_enviada: {
        Args: {
          registro: Omit<
            Database["public"]["Tables"]["solicitacao"]["Row"],
            Database["public"]["Tables"]["solicitacao"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_solicitacao_pode_ser_inativada: {
        Args: {
          motivo: string
          registro: Omit<
            Database["public"]["Tables"]["solicitacao"]["Row"],
            Database["public"]["Tables"]["solicitacao"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      validar_tamanho_do_lote_de_importacao: {
        Args: { itens: Json }
        Returns: undefined
      }
      validar_texto_obrigatorio: {
        Args: { codigo: string; mensagem: string; valor: string }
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
