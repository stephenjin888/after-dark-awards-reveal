import { createFileRoute } from "@tanstack/react-router";
import { getAwards, hostOpenRound, voteGetOpenRound } from "@/lib/server-fns";

export const Route = createFileRoute("/api/_selftest")({
  server: {
    handlers: {
      GET: async () => {
        const out = {};
        try {
          out.getAwards = await getAwards({ data: { pin: "000000" } });
        } catch (error) {
          out.getAwards = { threw: String(error?.message || error) };
        }
        try {
          out.openRound = await hostOpenRound({
            data: { session: "a".repeat(20), award: "X", candidates: ["A", "B"] },
          });
        } catch (error) {
          out.openRound = { threw: String(error?.message || error) };
        }
        try {
          out.openRoundPublic = await voteGetOpenRound();
        } catch (error) {
          out.openRoundPublic = { threw: String(error?.message || error) };
        }
        return Response.json(out);
      },
    },
  },
});