import type { GeradorDeAnexos } from "@/aplicacao/email/processar-fila-de-email";
import {
  converterEmBase64,
  gerarExcelDoRelatorio,
} from "@/infraestrutura/arquivos/excel-do-relatorio";

/** Adaptador: gera no servidor os anexos que a mensagem pede. */
export const geradorDeAnexosDoServidor: GeradorDeAnexos = {
  async gerar(pedido) {
    switch (pedido.tipo) {
      case "excel_do_relatorio":
        return {
          nomeDoArquivo: pedido.nomeDoArquivo,
          conteudoEmBase64: converterEmBase64(await gerarExcelDoRelatorio(pedido.dados)),
        };
    }
  },
};
