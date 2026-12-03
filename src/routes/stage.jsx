import { createFileRoute } from "@tanstack/react-router";
import PuppetTheater from "@/components/stage/PuppetTheater";

export const Route = createFileRoute("/stage")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Puppet theater · After Dark Masquerade Ball" },
      { name: "description", content: "Curtain and award puppet theater for the After Dark Masquerade Ball awards." },
    ],
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&display=swap" },
    ],
  }),
  component: PuppetTheater,
});
