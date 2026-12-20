import { createFileRoute, redirect } from "@tanstack/react-router";

// O portal mudou para o endereço principal; links antigos para /portal vão para lá.
export const Route = createFileRoute("/portal")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
