import { z } from "zod";

import { DESCRICAO_DO_EVENTO, formatarNomeDoCd, type EventoDeNotificacao } from "./administracao";
import { formatarNumero } from "./formatos";
import { nomearStatusDaLinha } from "./status";

/** Espelho do check de fila_email.evento. */
export const EVENTOS_DE_EMAIL = [
  "solicitacao_enviada",
  "solicitacao_inativada",
  "solicitacao_concluida",
  "linha_nao_realizada",
  "usuario_promovido_a_admin",
] as const satisfies readonly (EventoDeNotificacao | "usuario_promovido_a_admin")[];
export type EventoDeEmail = (typeof EVENTOS_DE_EMAIL)[number];

export const ROTULO_DO_EVENTO_DE_EMAIL: Record<EventoDeEmail, string> = {
  solicitacao_enviada: DESCRICAO_DO_EVENTO.solicitacao_enviada.titulo,
  solicitacao_inativada: DESCRICAO_DO_EVENTO.solicitacao_inativada.titulo,
  solicitacao_concluida: DESCRICAO_DO_EVENTO.solicitacao_concluida.titulo,
  linha_nao_realizada: DESCRICAO_DO_EVENTO.linha_nao_realizada.titulo,
  usuario_promovido_a_admin: "Usuário promovido a admin",
};

export function calcularEventoDeEmailConhecido(evento: string): evento is EventoDeEmail {
  return (EVENTOS_DE_EMAIL as readonly string[]).includes(evento);
}

/** Um e-mail da fila, como o servidor o recebe ao reservar. */
export interface EmailDaFila {
  id: string;
  evento: string;
  destinatarios: string[];
  payload: unknown;
}

/** O que vai para o provedor. */
export interface MensagemDeEmail {
  para: string[];
  assunto: string;
  html: string;
  texto: string;
}

/** E-mail com erro, como o admin o vê. */
export interface EmailComErro {
  id: string;
  evento: string;
  destinatarios: string[];
  tentativas: number;
  erro: string | null;
  criadoEm: string;
}

export const CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL = "EMAIL_CONTEUDO_INVALIDO";

export class ErroDoConteudoDoEmail extends Error {
  readonly codigo = CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL;

  constructor(mensagem: string) {
    super(`${CODIGO_DE_ERRO_DO_CONTEUDO_DO_EMAIL}: ${mensagem}`);
    this.name = "ErroDoConteudoDoEmail";
  }
}

// ----------------------------------------------------------- conteúdo (payload)

const esquemaDaLinhaDoEmail = z.object({
  linha: z.number(),
  produto_codigo: z.number(),
  produto_descricao: z.string().nullable(),
  origem_codigo: z.string(),
  origem_nome: z.string(),
  destino_codigo: z.string(),
  destino_nome: z.string(),
  quantidade_solicitada: z.number(),
  status: z.string().optional(),
  quantidade_executada: z.number().nullable().optional(),
  motivo: z.string().nullable().optional(),
});

/** calcular_dados_do_email_da_solicitacao (0007). E-mails anteriores à 0007 não têm linhas. */
const esquemaDoEmailDaSolicitacao = z.object({
  solicitacao_id: z.string(),
  numero: z.string().nullable(),
  titulo: z.string(),
  solicitante_nome: z.string(),
  motivo_inativacao: z.string().nullable().optional(),
  linhas: z.array(esquemaDaLinhaDoEmail).default([]),
});
type DadosDoEmailDaSolicitacao = z.infer<typeof esquemaDoEmailDaSolicitacao>;

/** enfileirar_email_de_promocao_a_admin (0003). */
const esquemaDoEmailDePromocao = z.object({
  usuario_nome: z.string(),
  usuario_email: z.string(),
  promovido_por_nome: z.string().nullable(),
});

function lerConteudo<Esquema extends z.ZodType>(esquema: Esquema, payload: unknown) {
  const resultado = esquema.safeParse(payload);
  if (!resultado.success) {
    throw new ErroDoConteudoDoEmail("O conteúdo do e-mail na fila está incompleto.");
  }
  return resultado.data as z.infer<Esquema>;
}

// ------------------------------------------------------------------ HTML

/**
 * Cores do e-mail. Cliente de e-mail não lê CSS externo nem variáveis, então
 * os tokens do style.md vão escritos aqui, uma vez só.
 */
const CORES_DO_EMAIL = {
  marca: "#386b3d",
  marcaEscura: "#24472a",
  texto: "#1d1d1b",
  textoSecundario: "#6b7280",
  borda: "#e5e7eb",
  fundo: "#fbfbfb",
  card: "#ffffff",
} as const;

/** Inter quando o cliente carrega fontes externas (Gmail, Apple Mail); senão Arial (Outlook). */
const ENDERECO_DA_FONTE_DO_EMAIL =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap";
const FONTE_DO_EMAIL = "Inter,Arial,Helvetica,sans-serif";

const NOME_DO_SISTEMA = "4BIO · Transferências entre CDs";

const ENTIDADES_DO_HTML: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (caractere) => ENTIDADES_DO_HTML[caractere] ?? caractere);
}

interface ConteudoDaMensagem {
  assunto: string;
  titulo: string;
  paragrafos: string[];
  detalhes: { rotulo: string; valor: string }[];
  linhas: DadosDoEmailDaSolicitacao["linhas"];
  /** E-mails de retorno: colunas Executada e Resultado (com o motivo). */
  mostrarResultado: boolean;
  link: { rotulo: string; endereco: string } | null;
}

function descreverResultado(linha: ConteudoDaMensagem["linhas"][number]): string {
  const rotulo = nomearStatusDaLinha(linha.status) ?? "";
  return linha.motivo ? `${rotulo} (${linha.motivo})` : rotulo;
}

function montarTabelaDeLinhas(conteudo: ConteudoDaMensagem): string {
  const { linhas, mostrarResultado } = conteudo;
  if (linhas.length === 0) return "";
  const celula = `padding:8px;border-bottom:1px solid ${CORES_DO_EMAIL.borda};font-size:13px;vertical-align:top;`;
  const cabecalho = `${celula}text-align:left;color:${CORES_DO_EMAIL.textoSecundario};font-weight:600;`;
  const numero = `${celula}text-align:right;`;
  const corpo = linhas
    .map((linha) => {
      const colunasDoResultado = mostrarResultado
        ? `<td style="${numero}">${formatarNumero(linha.quantidade_executada)}</td>
<td style="${celula}">${escaparHtml(descreverResultado(linha))}</td>`
        : "";
      return `<tr>
<td style="${celula}">${linha.linha}</td>
<td style="${celula}">${linha.produto_codigo} · ${escaparHtml(linha.produto_descricao ?? "")}</td>
<td style="${celula}">${escaparHtml(formatarNomeDoCd({ codigo: linha.origem_codigo, nome: linha.origem_nome }))}</td>
<td style="${celula}">${escaparHtml(formatarNomeDoCd({ codigo: linha.destino_codigo, nome: linha.destino_nome }))}</td>
<td style="${numero}">${formatarNumero(linha.quantidade_solicitada)}</td>
${colunasDoResultado}</tr>`;
    })
    .join("");
  const cabecalhosDoResultado = mostrarResultado
    ? `<th style="${cabecalho}text-align:right;">Executada</th>
<th style="${cabecalho}">Resultado</th>`
    : "";
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:16px 0;">
<thead><tr>
<th style="${cabecalho}">#</th>
<th style="${cabecalho}">Produto</th>
<th style="${cabecalho}">Origem</th>
<th style="${cabecalho}">Destino</th>
<th style="${cabecalho}text-align:right;">${mostrarResultado ? "Solicitada" : "Quantidade"}</th>
${cabecalhosDoResultado}</tr></thead>
<tbody>${corpo}</tbody>
</table>`;
}

function montarHtml(conteudo: ConteudoDaMensagem): string {
  const paragrafos = conteudo.paragrafos
    .map(
      (paragrafo) =>
        `<p style="margin:0 0 12px;font-size:14px;line-height:1.5;">${escaparHtml(paragrafo)}</p>`,
    )
    .join("");
  const detalhes = conteudo.detalhes
    .map(
      (detalhe) =>
        `<p style="margin:0 0 4px;font-size:14px;"><span style="color:${CORES_DO_EMAIL.textoSecundario};">${escaparHtml(detalhe.rotulo)}:</span> ${escaparHtml(detalhe.valor)}</p>`,
    )
    .join("");
  const botao = conteudo.link
    ? `<p style="margin:20px 0 0;"><a href="${escaparHtml(conteudo.link.endereco)}" style="display:inline-block;background:${CORES_DO_EMAIL.marca};color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600;">${escaparHtml(conteudo.link.rotulo)}</a></p>`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${escaparHtml(conteudo.assunto)}</title><link href="${ENDERECO_DA_FONTE_DO_EMAIL}" rel="stylesheet"></head>
<body style="margin:0;padding:24px;background:${CORES_DO_EMAIL.fundo};font-family:${FONTE_DO_EMAIL};color:${CORES_DO_EMAIL.texto};">
<div style="max-width:640px;margin:0 auto;background:${CORES_DO_EMAIL.card};border:1px solid ${CORES_DO_EMAIL.borda};border-radius:12px;overflow:hidden;">
<div style="background:${CORES_DO_EMAIL.marcaEscura};color:#ffffff;padding:14px 24px;font-size:13px;font-weight:600;">${escaparHtml(NOME_DO_SISTEMA)}</div>
<div style="padding:24px;">
<h1 style="margin:0 0 16px;font-size:20px;color:${CORES_DO_EMAIL.texto};">${escaparHtml(conteudo.titulo)}</h1>
${paragrafos}${detalhes}${montarTabelaDeLinhas(conteudo)}${botao}
</div></div>
<p style="max-width:640px;margin:12px auto 0;font-size:12px;color:${CORES_DO_EMAIL.textoSecundario};">E-mail automático. Não responda.</p>
</body></html>`;
}

function montarTexto(conteudo: ConteudoDaMensagem): string {
  const partes = [conteudo.titulo, "", ...conteudo.paragrafos];
  if (conteudo.detalhes.length > 0) {
    partes.push("", ...conteudo.detalhes.map((detalhe) => `${detalhe.rotulo}: ${detalhe.valor}`));
  }
  if (conteudo.linhas.length > 0) {
    partes.push(
      "",
      ...conteudo.linhas.map(
        (linha) =>
          `${linha.linha}. ${linha.produto_codigo} ${linha.produto_descricao ?? ""} | ` +
          `${formatarNomeDoCd({ codigo: linha.origem_codigo, nome: linha.origem_nome })} → ` +
          `${formatarNomeDoCd({ codigo: linha.destino_codigo, nome: linha.destino_nome })} | ` +
          `${formatarNumero(linha.quantidade_solicitada)}` +
          (conteudo.mostrarResultado
            ? ` | Executou ${formatarNumero(linha.quantidade_executada)} · ${descreverResultado(linha)}`
            : ""),
      ),
    );
  }
  if (conteudo.link) partes.push("", `${conteudo.link.rotulo}: ${conteudo.link.endereco}`);
  partes.push("", "E-mail automático. Não responda.");
  return partes.join("\n");
}

// ------------------------------------------------------------------ eventos

/** "https://app.exemplo.com/" + "/solicitacoes/x" sem barra dupla. */
export function montarEnderecoNoAplicativo(urlDoAplicativo: string, caminho: string): string {
  return `${urlDoAplicativo.replace(/\/+$/, "")}${caminho}`;
}

function montarConteudoDaSolicitacao(
  evento: Exclude<EventoDeEmail, "usuario_promovido_a_admin">,
  dados: DadosDoEmailDaSolicitacao,
  urlDoAplicativo: string,
): ConteudoDaMensagem {
  const identificacao = dados.numero ?? "Solicitação";
  const textosDoEvento = {
    solicitacao_enviada: {
      acao: "enviada",
      paragrafo: `${dados.solicitante_nome} enviou a solicitação ${identificacao} para a operação.`,
    },
    solicitacao_inativada: {
      acao: "inativada",
      paragrafo: `A solicitação ${identificacao} foi inativada e não será processada.`,
    },
    solicitacao_concluida: {
      acao: "concluída",
      paragrafo: `Todas as linhas da solicitação ${identificacao} têm resultado.`,
    },
    linha_nao_realizada: {
      acao: "com linha não realizada",
      paragrafo: `A operação marcou uma ou mais linhas da solicitação ${identificacao} como não realizadas.`,
    },
  }[evento];

  const detalhes = [
    { rotulo: "Título", valor: dados.titulo },
    { rotulo: "Solicitante", valor: dados.solicitante_nome },
  ];
  if (evento === "solicitacao_inativada" && dados.motivo_inativacao) {
    detalhes.push({ rotulo: "Motivo", valor: dados.motivo_inativacao });
  }

  return {
    assunto: `${identificacao} ${textosDoEvento.acao}: ${dados.titulo}`,
    titulo: `${identificacao} ${textosDoEvento.acao}`,
    paragrafos: [textosDoEvento.paragrafo],
    detalhes,
    // "Linha não realizada" mostra só as linhas não realizadas.
    linhas:
      evento === "linha_nao_realizada"
        ? dados.linhas.filter((linha) => linha.status === "nao_realizado")
        : dados.linhas,
    mostrarResultado: evento === "solicitacao_concluida" || evento === "linha_nao_realizada",
    link: {
      rotulo: "Abrir solicitação",
      endereco: montarEnderecoNoAplicativo(
        urlDoAplicativo,
        `/solicitacoes/${dados.solicitacao_id}`,
      ),
    },
  };
}

/**
 * Monta assunto, HTML e texto de um e-mail da fila. Lança
 * ErroDoConteudoDoEmail se o evento não for conhecido ou o conteúdo estiver
 * incompleto (o e-mail vai para a lista de erros, não some).
 */
export function montarMensagemDoEmail(
  email: EmailDaFila,
  urlDoAplicativo: string,
): MensagemDeEmail {
  if (!calcularEventoDeEmailConhecido(email.evento)) {
    throw new ErroDoConteudoDoEmail(`Evento de e-mail desconhecido: ${email.evento}.`);
  }

  let conteudo: ConteudoDaMensagem;
  if (email.evento === "usuario_promovido_a_admin") {
    const dados = lerConteudo(esquemaDoEmailDePromocao, email.payload);
    const autor = dados.promovido_por_nome ? ` por ${dados.promovido_por_nome}` : "";
    conteudo = {
      assunto: `${dados.usuario_nome} agora é admin`,
      titulo: "Novo admin no sistema",
      paragrafos: [
        `${dados.usuario_nome} (${dados.usuario_email}) foi promovido(a) a admin${autor}.`,
        "Se você não reconhece esta mudança, revise os perfis na administração.",
      ],
      detalhes: [],
      linhas: [],
      mostrarResultado: false,
      link: {
        rotulo: "Abrir administração",
        endereco: montarEnderecoNoAplicativo(urlDoAplicativo, "/admin"),
      },
    };
  } else {
    conteudo = montarConteudoDaSolicitacao(
      email.evento,
      lerConteudo(esquemaDoEmailDaSolicitacao, email.payload),
      urlDoAplicativo,
    );
  }

  return {
    para: email.destinatarios,
    assunto: conteudo.assunto,
    html: montarHtml(conteudo),
    texto: montarTexto(conteudo),
  };
}
