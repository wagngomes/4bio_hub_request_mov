/**
 * Constantes do sistema. Nenhum número mágico fora deste arquivo.
 * As que também valem no banco são espelhadas em `constantes_do_sistema()`.
 */

export const LIMITE_DE_LINHAS_POR_SOLICITACAO = 30;
export const TAMANHO_DO_LOTE_DE_IMPORTACAO = 500;
export const ITENS_POR_PAGINA = 25;
export const TEMPO_DE_ESPERA_DA_BUSCA_EM_MS = 300;
export const TEMPO_DE_VALIDADE_DO_PRODUTO_EM_CACHE_EM_MS = 60 * 1000;
export const TEMPO_DO_AVISO_DE_COPIADO_EM_MS = 2000;

export const DIAS_PARA_ALERTA_AMBAR = 3;
export const DIAS_PARA_ALERTA_VERMELHO = 7;

export const TAMANHO_MAXIMO_DO_ARQUIVO_EM_BYTES = 10 * 1024 * 1024;
export const LINHAS_PARA_USAR_WEB_WORKER = 1000;
export const SEPARADOR_DO_CSV = ";";

export const FUSO_HORARIO_DO_SISTEMA = "America/Sao_Paulo";
export const MAXIMO_DE_TENTATIVAS_DE_EMAIL = 3;
/** Igual a emails_por_rodada_de_envio no banco: teto de um pedido de envio na hora. */
export const EMAILS_POR_RODADA_DE_ENVIO = 20;
/** Pausa entre dois envios (o Resend aceita poucas requisições por segundo). */
export const INTERVALO_ENTRE_ENVIOS_DE_EMAIL_EM_MS = 600;

// Autenticação. Os domínios de e-mail aceitos ficam só no banco
// (config_app.dominios_permitidos); o front os lê por listar_dominios_permitidos().
export const TAMANHO_MINIMO_DA_SENHA = 8;
export const TEMPO_DE_VALIDADE_DO_USUARIO_EM_CACHE_EM_MS = 60 * 1000;

export const BUCKET_DE_ARQUIVOS_DE_IMPORTACAO = "arquivos-importacao";
export const PASTA_DOS_ARQUIVOS_DE_EXECUCAO = "execucoes";
export const TIPO_DO_EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const EXTENSAO_DO_EXCEL = ".xlsx";

// Dashboard (/painel).
export const MESES_DOS_PERIODOS_DO_PAINEL = [3, 6, 12] as const;
export const MESES_DO_PERIODO_PADRAO_DO_PAINEL = 6;
export const QUANTIDADE_DE_ROTAS_NO_PAINEL = 5;
export const MINUTOS_POR_HORA = 60;
export const HORAS_POR_DIA = 24;
export const MESES_POR_ANO = 12;

// Relatórios (0013).
/** Linhas de cada bloco no corpo do e-mail; o resto fica no Excel anexo. */
export const LINHAS_POR_BLOCO_NO_EMAIL = 15;
/** Igual a solicitacoes_mais_antigas_no_relatorio no banco (só para o texto da tela). */
export const SOLICITACOES_MAIS_ANTIGAS_NO_RELATORIO = 10;

// Chat da solicitação (0014).
/** Igual a tamanho_maximo_da_mensagem no banco. */
export const TAMANHO_MAXIMO_DA_MENSAGEM = 2000;
/** O chat aberto busca mensagens novas neste intervalo (chat assíncrono, sem tempo real). */
export const INTERVALO_DE_ATUALIZACAO_DO_CHAT_EM_MS = 20 * 1000;
/** Os selos de não lidas nas listas se atualizam neste intervalo. */
export const INTERVALO_DE_ATUALIZACAO_DAS_NAO_LIDAS_EM_MS = 60 * 1000;
/** Abaixo disso o contador de caracteres fica escondido. */
export const CARACTERES_RESTANTES_PARA_AVISAR = 200;

// Rotas entre CDs (0015).
/** Igual a sla_maximo_em_dias_uteis no banco. */
export const SLA_MAXIMO_EM_DIAS_UTEIS = 90;
export const NOME_DO_MODELO_DO_CSV_DE_ROTAS = "modelo-rotas-entre-cds.csv";
export const NOME_DO_CSV_DE_ROTAS = "rotas-entre-cds.csv";
