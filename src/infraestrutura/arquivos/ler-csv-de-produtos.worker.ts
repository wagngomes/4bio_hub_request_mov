/**
 * Web Worker: decodifica e normaliza o CSV de produtos fora da thread da tela
 * (arquivos com milhares de linhas, PRD B6).
 */
import { decodificarTextoDoArquivo } from "./formatos-brasileiros";
import { normalizarCsvDeProdutos } from "./normalizar-produto";

interface EscopoDoTrabalhador {
  onmessage: ((evento: MessageEvent<ArrayBuffer>) => void) | null;
  postMessage: (mensagem: unknown) => void;
}

const escopo = self as unknown as EscopoDoTrabalhador;

escopo.onmessage = (evento) => {
  try {
    const resultado = normalizarCsvDeProdutos(decodificarTextoDoArquivo(evento.data));
    escopo.postMessage({ deuCerto: true, resultado });
  } catch (erro) {
    escopo.postMessage({ deuCerto: false, mensagem: String(erro) });
  }
};
