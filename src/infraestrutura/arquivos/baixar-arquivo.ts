/** Faz o navegador baixar um conteúdo gerado na tela (texto ou binário). */
export function baixarArquivo(conteudo: BlobPart, nomeDoArquivo: string, tipoDeConteudo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipoDeConteudo }));
  abrirEnderecoDeDownload(endereco, nomeDoArquivo);
  URL.revokeObjectURL(endereco);
}

/** Baixa o arquivo de um endereço (ex.: link temporário do Storage). */
export function abrirEnderecoDeDownload(endereco: string, nomeDoArquivo = "") {
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nomeDoArquivo;
  link.click();
}
