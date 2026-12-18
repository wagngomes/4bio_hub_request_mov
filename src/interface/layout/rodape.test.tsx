import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Rodape } from "./rodape";

describe("Rodape", () => {
  it("mostra os quatro links oficiais, cada um com ícone, abrindo em nova aba", () => {
    render(<Rodape />);
    const links = screen.getAllByRole("link");

    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://www.4bio.com.br/",
      "https://www.instagram.com/4bio_medicamentos/",
      "https://www.linkedin.com/company/4bio-medicamentos-especiais/",
      "https://www.facebook.com/4BioMedicamentosEspeciais/",
    ]);
    for (const link of links) {
      expect(link.querySelector("svg")).not.toBeNull();
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("mostra o copyright com o ano atual", () => {
    render(<Rodape />);
    expect(
      screen.getByText(
        `© ${new Date().getFullYear()} 4BIO Medicamentos S.A. · Uma empresa do grupo Profarma`,
      ),
    ).toBeInTheDocument();
  });
});
