import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/rm/")({ head: () => ({ meta: [
  { title: "Treasurer Dashboard | SDA Chuo Kikuu" },
  { name: "description", content: "Church offerings, collection totals and recent receipts." },
  { property: "og:title", content: "Treasurer Dashboard | SDA Chuo Kikuu" },
  { property: "og:description", content: "Church offerings, collection totals and recent receipts." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: () => null });

