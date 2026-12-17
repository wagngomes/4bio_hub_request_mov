/** Faz o navegador baixar um conteúdo gerado na tela. */
export function baixarArquivo(conteudo: string, nomeDoArquivo: string, tipoDeConteudo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipoDeConteudo }));
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nomeDoArquivo;
  link.click();
  URL.revokeObjectURL(endereco);
}
