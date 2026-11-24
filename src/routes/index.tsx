import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CHUOKIKUU" },
      { name: "description", content: "CHUOKIKUU" },
      { property: "og:title", content: "CHUOKIKUU" },
      { property: "og:description", content: "CHUOKIKUU" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <h1 className="text-6xl font-black tracking-tight text-foreground md:text-9xl">CHUOKIKUU</h1>
    </main>
  );
}
