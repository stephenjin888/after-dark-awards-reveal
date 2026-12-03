import { createFileRoute } from "@tanstack/react-router";
import VoteScreen from "@/components/vote/VoteScreen";

export const Route = createFileRoute("/vote")({
  head: () => ({
    meta: [
      { title: "Tie-break vote · After Dark Masquerade Ball" },
      { name: "description", content: "Cast your live tie-break vote for the After Dark Masquerade Ball awards." },
    ],
  }),
  component: VoteScreen,
});