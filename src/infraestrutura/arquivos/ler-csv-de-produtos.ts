import { decodificarTextoDoArquivo } from "./formatos-brasileiros";
import { normalizarCsvDeProdutos, type ResultadoDoCsvDeProdutos } from "./normalizar-produto";

type RespostaDoTrabalhador =
  { deuCerto: true; resultado: ResultadoDoCsvDeProdutos } | { deuCerto: false; mensagem: string };

/** Lê o CSV de produtos num Web Worker (ou direto, onde não há Worker, como nos testes). */
export async function lerCsvDeProdutos(arquivo: Blob): Promise<ResultadoDoCsvDeProdutos> {
  const bytes = await arquivo.arrayBuffer();
  if (typeof Worker === "undefined") {
    return normalizarCsvDeProdutos(decodificarTextoDoArquivo(bytes));
  }

  return new Promise((resolver, rejeitar) => {
    const trabalhador = new Worker(new URL("./ler-csv-de-produtos.worker.ts", import.meta.url), {
      type: "module",
    });
    trabalhador.onmessage = (evento: MessageEvent<RespostaDoTrabalhador>) => {
      trabalhador.terminate();
      if (evento.data.deuCerto) resolver(evento.data.resultado);
      else rejeitar(new Error(evento.data.mensagem));
    };
    trabalhador.onerror = (evento) => {
      trabalhador.terminate();
      rejeitar(new Error(evento.message));
    };
    trabalhador.postMessage(bytes, [bytes]);
  });
}
