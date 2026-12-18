import { History } from "lucide-react";

import { useHistoricoDaSolicitacao } from "@/aplicacao/hooks/use-edicao-da-solicitacao";
import { formatarNomeDoCd, type CentroDeDistribuicao } from "@/dominio/administracao";
import { formatarDataHora } from "@/dominio/formatos";
import { descreverEventoDoHistorico } from "@/dominio/historico";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";

const NOME_DE_QUEM_FEZ_DESCONHECIDO = "Sistema";

/** Quem fez o quê e quando (trigger de auditoria; nada é excluído). */
export function AbaDeHistorico({
  idDaSolicitacao,
  cds,
}: {
  idDaSolicitacao: string;
  cds: readonly CentroDeDistribuicao[];
}) {
  const historico = useHistoricoDaSolicitacao(idDaSolicitacao, true);
  const cdPorCodigo = new Map(cds.map((cd) => [cd.codigo, cd]));
  const nomearCd = (codigo: string) => {
    const cd = cdPorCodigo.get(codigo);
    return cd ? formatarNomeDoCd(cd) : codigo;
  };

  if (historico.isPending) return <EsqueletoDeTabela linhas={4} colunas={2} />;
  if (historico.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(historico.error)} />;
  if (historico.data.length === 0) {
    return <EstadoVazio icone={History} titulo="Nada registrado ainda" />;
  }

  return (
    <ol className="relative space-y-5 border-l pl-6">
      {historico.data.map((evento) => {
        const descricao = descreverEventoDoHistorico(evento, nomearCd);
        return (
          <li key={evento.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute top-1.5 -left-[1.82rem] size-2.5 rounded-full border-2 border-background bg-primary"
            />
            <p className="text-sm font-medium">{descricao.titulo}</p>
            <p className="text-xs text-muted-foreground">
              {evento.usuarioNome ?? NOME_DE_QUEM_FEZ_DESCONHECIDO} ·{" "}
              <span className="tabular-nums">{formatarDataHora(evento.criadoEm)}</span>
            </p>
            {descricao.detalhes.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {descricao.detalhes.map((detalhe) => (
                  <li key={detalhe}>{detalhe}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
