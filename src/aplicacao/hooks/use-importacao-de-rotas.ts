import { useState } from "react";

import { NOME_DO_MODELO_DO_CSV_DE_ROTAS } from "@/dominio/constantes";
import { TIPO_DE_CONTEUDO_DO_CSV } from "@/dominio/importacao";
import { baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import {
  gerarModeloDoCsvDeRotas,
  lerCsvDeRotas,
  type RotaDoCsv,
} from "@/infraestrutura/arquivos/csv-de-rotas";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import type { ResultadoDaImportacaoDeRotas } from "@/infraestrutura/repositorios/repositorio-de-rotas";
import { useImportarRotas, useSimularImportacaoDeRotas } from "./use-rotas";

export type EtapaDaImportacaoDeRotas =
  | { tipo: "escolhendo"; erro: string | null }
  | { tipo: "conferindo"; nomeDoArquivo: string }
  | {
      tipo: "previa";
      nomeDoArquivo: string;
      linhas: RotaDoCsv[];
      novas: number;
      alteradas: number;
    }
  | { tipo: "gravando" }
  | { tipo: "concluida"; novas: number; alteradas: number };

/**
 * Junta os erros do banco (indice 1..n das linhas enviadas, na ordem) aos erros
 * de formato do arquivo, para a prévia mostrar tudo por linha da planilha.
 */
export function juntarErrosDoBanco(
  linhas: readonly RotaDoCsv[],
  resultado: Pick<ResultadoDaImportacaoDeRotas, "erros">,
): RotaDoCsv[] {
  const enviadas = linhas.filter((linha) => linha.rota !== null);
  const errosPorLinha = new Map<RotaDoCsv, string[]>();
  for (const erro of resultado.erros) {
    const linha = erro.indice === null ? undefined : enviadas[erro.indice - 1];
    if (linha) errosPorLinha.set(linha, [...(errosPorLinha.get(linha) ?? []), erro.mensagem]);
  }
  return linhas.map((linha) => {
    const erros = errosPorLinha.get(linha);
    return erros ? { ...linha, erros: [...linha.erros, ...erros] } : linha;
  });
}

export function useImportacaoDeRotas() {
  const [etapa, setEtapa] = useState<EtapaDaImportacaoDeRotas>({ tipo: "escolhendo", erro: null });
  const simular = useSimularImportacaoDeRotas();
  const importar = useImportarRotas();

  async function escolherArquivo(arquivo: File) {
    setEtapa({ tipo: "conferindo", nomeDoArquivo: arquivo.name });
    try {
      const { colunasAusentes, linhas } = lerCsvDeRotas(await arquivo.text());
      if (colunasAusentes.length > 0) {
        setEtapa({ tipo: "escolhendo", erro: `Faltam as colunas: ${colunasAusentes.join(", ")}.` });
        return;
      }
      if (linhas.length === 0) {
        setEtapa({ tipo: "escolhendo", erro: "O arquivo não tem rotas." });
        return;
      }
      const rotas = linhas.flatMap((linha) => (linha.rota ? [linha.rota] : []));
      const resultado =
        rotas.length > 0
          ? await simular.mutateAsync(rotas)
          : { ok: false, erros: [], novas: 0, alteradas: 0 };
      setEtapa({
        tipo: "previa",
        nomeDoArquivo: arquivo.name,
        linhas: juntarErrosDoBanco(linhas, resultado),
        novas: resultado.novas,
        alteradas: resultado.alteradas,
      });
    } catch (erro) {
      setEtapa({ tipo: "escolhendo", erro: obterMensagemDoErro(erro) });
    }
  }

  async function confirmar() {
    if (etapa.tipo !== "previa") return;
    const rotas = etapa.linhas.flatMap((linha) => (linha.rota ? [linha.rota] : []));
    const linhasDaPrevia = etapa;
    setEtapa({ tipo: "gravando" });
    try {
      const resultado = await importar.mutateAsync(rotas);
      if (!resultado.ok) {
        // Algo mudou entre a prévia e a gravação: mostra os erros de novo.
        setEtapa({
          ...linhasDaPrevia,
          linhas: juntarErrosDoBanco(linhasDaPrevia.linhas, resultado),
        });
        return;
      }
      setEtapa({ tipo: "concluida", novas: resultado.novas, alteradas: resultado.alteradas });
    } catch {
      setEtapa(linhasDaPrevia);
    }
  }

  function descartar() {
    setEtapa({ tipo: "escolhendo", erro: null });
  }

  function baixarModelo() {
    baixarArquivo(
      gerarModeloDoCsvDeRotas(),
      NOME_DO_MODELO_DO_CSV_DE_ROTAS,
      `${TIPO_DE_CONTEUDO_DO_CSV};charset=utf-8`,
    );
  }

  return { etapa, escolherArquivo, confirmar, descartar, baixarModelo };
}
