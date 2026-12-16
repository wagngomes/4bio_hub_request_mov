import { createFileRoute } from "@tanstack/react-router";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Projeto em configuração" },
      { name: "description", content: "Projeto em configuração." },
      { property: "og:title", content: "Projeto em configuração" },
      { property: "og:description", content: "Projeto em configuração." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <h1 className="text-center text-2xl font-semibold text-foreground">Projeto em configuração</h1>
    </main>
  );
}
