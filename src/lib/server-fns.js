import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getConfig,
  isRateLimited,
  issueSession,
  loadAwards,
  noteFailure,
  safeEqual,
  secretStatus,
  verifySession,
} from "@/lib/reveal.server";

const NETID_RE = /^[a-z]{2,4}[0-9]{1,5}$/;

function listOf(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  return result.items || [];
}

async function authorizeHost({ pin, session }) {
  const { hostPin } = getConfig();
  if (!hostPin) return { ok: false, error: "not_configured" };

  if (pin) {
    if (isRateLimited()) return { ok: false, error: "rate_limited" };
    if (!safeEqual(pin, hostPin)) {
      noteFailure();
      return { ok: false, error: "invalid_pin" };
    }
    return { ok: true, session: await issueSession(hostPin) };
  }

  if (session && (await verifySession(session, hostPin))) return { ok: true, session };
  return { ok: false, error: "unauthorized" };
}

function describeFeedError(error) {
  const raw = String(error?.message || "");
  if (raw === "feed_not_configured") return "The awards feed secrets are not set yet.";
  if (raw.startsWith("feed_http_")) return `The awards sheet answered with HTTP ${raw.slice(10)}.`;
  if (raw === "feed_bad_payload") return "The awards sheet did not return the expected awards JSON.";
  if (/timeout|abort/i.test(raw)) return "The awards sheet took too long to answer.";
  return "The awards sheet could not be reached.";
}

/* ------------------------------- host ------------------------------- */

export const getAwards = createServerFn({ method: "POST" })
  .validator(
    z.object({
      pin: z.string().max(64).optional(),
      session: z.string().max(2000).optional(),
      refresh: z.boolean().optional(),
    })
  )
  .handler(async ({ data }) => {
    const auth = await authorizeHost({ pin: data.pin, session: data.session });
    if (!auth.ok) return auth;

    try {
      const awards = await loadAwards({ force: Boolean(data.refresh) });
      return { ok: true, awards, session: auth.session, fetchedAt: Date.now() };
    } catch (error) {
      return {
        ok: false,
        error: "feed_error",
        session: auth.session,
        message: describeFeedError(error),
        secrets: secretStatus(),
      };
    }
  });

export const hostOpenRound = createServerFn({ method: "POST" })
  .validator(
    z.object({
      session: z.string().min(10).max(2000),
      award: z.string().min(1).max(160),
      candidates: z.array(z.string().min(1).max(120)).min(2).max(12),
    })
  )
  .handler(async ({ data, context }) => {
    const auth = await authorizeHost({ session: data.session });
    if (!auth.ok) return auth;

    const candidates = Array.from(new Set(data.candidates.map((c) => c.trim()).filter(Boolean)));
    if (candidates.length < 2) return { ok: false, error: "invalid_candidates" };

    const db = context.getBase44().asServiceRole.entities;

    const open = listOf(await db.TieRound.filter({ status: "open" }, { limit: 20 }));
    for (const round of open) {
      await db.TieRound.update(round.id, { status: "closed" });
    }

    const previous = listOf(
      await db.TieRound.filter({ award: data.award }, { sort: "-round_number", limit: 1 })
    );
    const roundNumber = Number(previous[0]?.round_number || 0) + 1;

    const created = await db.TieRound.create({
      award: data.award,
      candidates,
      status: "open",
      round_number: roundNumber,
    });

    return {
      ok: true,
      round: {
        id: created.id,
        award: created.award,
        candidates: created.candidates,
        round_number: created.round_number,
      },
    };
  });

export const hostRoundResults = createServerFn({ method: "POST" })
  .validator(z.object({ session: z.string().min(10).max(2000), roundId: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const auth = await authorizeHost({ session: data.session });
    if (!auth.ok) return auth;

    const db = context.getBase44().asServiceRole.entities;
    let round;
    try {
      round = await db.TieRound.get(data.roundId);
    } catch {
      return { ok: false, error: "round_missing" };
    }

    const votes = listOf(await db.TieVote.filter({ round_id: round.id }, { limit: 2000 }));
    const counts = (round.candidates || []).map((candidate) => ({
      candidate,
      votes: votes.filter((vote) => vote.candidate === candidate).length,
    }));
    const total = votes.length;

    return {
      ok: true,
      status: round.status,
      award: round.award,
      candidates: round.candidates || [],
      counts,
      total,
      leaders: leadersOf(counts, total),
    };
  });

export const hostCloseRound = createServerFn({ method: "POST" })
  .validator(z.object({ session: z.string().min(10).max(2000), roundId: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const auth = await authorizeHost({ session: data.session });
    if (!auth.ok) return auth;

    const db = context.getBase44().asServiceRole.entities;
    let round;
    try {
      round = await db.TieRound.get(data.roundId);
    } catch {
      return { ok: false, error: "round_missing" };
    }

    if (round.status === "open") {
      await db.TieRound.update(round.id, { status: "closed" });
    }

    const votes = listOf(await db.TieVote.filter({ round_id: round.id }, { limit: 2000 }));
    const counts = (round.candidates || []).map((candidate) => ({
      candidate,
      votes: votes.filter((vote) => vote.candidate === candidate).length,
    }));
    const total = votes.length;

    return {
      ok: true,
      status: "closed",
      award: round.award,
      candidates: round.candidates || [],
      counts,
      total,
      leaders: leadersOf(counts, total),
    };
  });

export const hostCancelRound = createServerFn({ method: "POST" })
  .validator(z.object({ session: z.string().min(10).max(2000), roundId: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const auth = await authorizeHost({ session: data.session });
    if (!auth.ok) return auth;

    const db = context.getBase44().asServiceRole.entities;
    await db.TieVote.deleteMany({ round_id: data.roundId });
    try {
      await db.TieRound.delete(data.roundId);
    } catch {
      return { ok: false, error: "round_missing" };
    }
    return { ok: true };
  });

function leadersOf(counts, total) {
  if (!total) return [];
  const max = Math.max(...counts.map((entry) => entry.votes));
  if (max <= 0) return [];
  return counts.filter((entry) => entry.votes === max).map((entry) => entry.candidate);
}

/* ------------------------------- public ------------------------------- */

export const voteGetOpenRound = createServerFn({ method: "POST" }).handler(async ({ context }) => {
  const db = context.getBase44().asServiceRole.entities;
  const open = listOf(await db.TieRound.filter({ status: "open" }, { sort: "-created_date", limit: 1 }));
  const round = open[0];
  if (!round) return { ok: true, round: null };
  return {
    ok: true,
    round: {
      id: round.id,
      award: round.award,
      candidates: round.candidates || [],
      round_number: round.round_number || 1,
    },
  };
});

export const voteSubmit = createServerFn({ method: "POST" })
  .validator(
    z.object({
      roundId: z.string().min(1).max(120),
      name: z.string().min(1).max(80),
      netid: z.string().min(2).max(20),
      candidate: z.string().min(1).max(120),
    })
  )
  .handler(async ({ data, context }) => {
    const netid = data.netid.trim().toLowerCase();
    if (!NETID_RE.test(netid)) return { ok: false, status: "invalid_netid" };

    const db = context.getBase44().asServiceRole.entities;

    let round;
    try {
      round = await db.TieRound.get(data.roundId);
    } catch {
      return { ok: false, status: "closed" };
    }

    if (!round || round.status !== "open") return { ok: false, status: "closed" };
    if (!(round.candidates || []).includes(data.candidate)) {
      return { ok: false, status: "invalid_candidate" };
    }

    const existing = listOf(await db.TieVote.filter({ round_id: round.id, netid }, { limit: 1 }));
    if (existing.length) return { ok: false, status: "already" };

    await db.TieVote.create({ round_id: round.id, netid, candidate: data.candidate });
    return { ok: true, status: "counted" };
  });