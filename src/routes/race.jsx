import { createFileRoute } from "@tanstack/react-router";
import RaceShow from "@/components/race/RaceShow";

export const Route = createFileRoute("/race")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Pony race reveal · After Dark Masquerade Ball" },
      { name: "description", content: "Host-only pony race and wheel reveal for the After Dark Masquerade Ball awards." },
    ],
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&display=swap" },
    ],
  }),
  component: RaceShow,
});
