import { Facebook, Globe, Instagram, Linkedin, type LucideIcon } from "lucide-react";

interface RedeSocial {
  nome: string;
  endereco: string;
  icone: LucideIcon;
}

/** Perfis oficiais, conforme o rodapé de www.4bio.com.br. */
const REDES_SOCIAIS_DA_4BIO: readonly RedeSocial[] = [
  { nome: "Site da 4BIO", endereco: "https://www.4bio.com.br/", icone: Globe },
  {
    nome: "4BIO no Instagram",
    endereco: "https://www.instagram.com/4bio_medicamentos/",
    icone: Instagram,
  },
  {
    nome: "4BIO no LinkedIn",
    endereco: "https://www.linkedin.com/company/4bio-medicamentos-especiais/",
    icone: Linkedin,
  },
  {
    nome: "4BIO no Facebook",
    endereco: "https://www.facebook.com/4BioMedicamentosEspeciais/",
    icone: Facebook,
  },
];

export function Rodape() {
  const anoAtual = new Date().getFullYear();

  return (
    <footer className="relative flex flex-col items-center gap-1.5 border-t bg-card px-4 py-2.5 text-center text-xs text-muted-foreground md:px-6">
      <div aria-hidden="true" className="faixa-da-marca absolute inset-x-0 top-0 h-0.5" />
      <nav aria-label="Redes sociais da 4BIO">
        <ul className="flex items-center justify-center gap-1.5">
          {REDES_SOCIAIS_DA_4BIO.map(({ nome, endereco, icone: Icone }) => (
            <li key={endereco}>
              <a
                href={endereco}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={nome}
                title={nome}
                className="grid size-7 place-items-center rounded-full bg-marca/10 text-marca transition-colors hover:bg-marca hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:bg-primary/15 dark:text-primary dark:hover:bg-primary dark:hover:text-primary-foreground"
              >
                <Icone aria-hidden="true" className="size-3.5" />
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p>© {anoAtual} 4BIO Medicamentos S.A. · Uma empresa do grupo Profarma</p>
    </footer>
  );
}
