import { useCallback, useEffect, useState } from "react";

export type Tema = "claro" | "escuro";

const CHAVE_DO_TEMA = "tema";
const CLASSE_DO_TEMA_ESCURO = "dark";

function lerTemaInicial(): Tema {
  if (typeof window === "undefined") return "claro";
  const temaSalvo = window.localStorage.getItem(CHAVE_DO_TEMA);
  if (temaSalvo === "claro" || temaSalvo === "escuro") return temaSalvo;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}

/** Tema claro/escuro: classe "dark" no <html>, salvo no navegador. */
export function useTema() {
  const [tema, setTema] = useState<Tema>("claro");

  useEffect(() => {
    setTema(lerTemaInicial());
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle(CLASSE_DO_TEMA_ESCURO, tema === "escuro");
  }, [tema]);

  const alternarTema = useCallback(() => {
    setTema((temaAtual) => {
      const proximoTema: Tema = temaAtual === "escuro" ? "claro" : "escuro";
      window.localStorage.setItem(CHAVE_DO_TEMA, proximoTema);
      return proximoTema;
    });
  }, []);

  return { tema, alternarTema };
}
