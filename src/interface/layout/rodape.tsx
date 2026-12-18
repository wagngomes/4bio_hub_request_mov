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
    <footer className="flex flex-col items-center gap-2 border-t px-4 py-4 text-center text-xs text-muted-foreground md:px-6">
      <nav aria-label="Redes sociais da 4BIO">
        <ul className="flex items-center justify-center gap-1">
          {REDES_SOCIAIS_DA_4BIO.map(({ nome, endereco, icone: Icone }) => (
            <li key={endereco}>
              <a
                href={endereco}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={nome}
                title={nome}
                className="grid size-8 place-items-center rounded-full transition-colors hover:bg-marca/12 hover:text-marca focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icone aria-hidden="true" className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p>© {anoAtual} 4BIO Medicamentos S.A. · Uma empresa do grupo Profarma</p>
    </footer>
  );
}
