import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function LinkParaOLogin() {
  return (
    <Link
      to="/login"
      className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Voltar para o login
    </Link>
  );
}
