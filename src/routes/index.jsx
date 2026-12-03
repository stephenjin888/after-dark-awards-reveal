import { createFileRoute } from "@tanstack/react-router";
import RaceShow from "@/components/race/RaceShow";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Awards Reveal · After Dark Masquerade Ball" },
      { name: "description", content: "Host console for the After Dark Masquerade Ball awards reveal." },
    ],
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&display=swap" },
    ],
  }),
  component: RaceShow,
});
