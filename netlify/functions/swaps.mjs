import { getStore } from "@netlify/blobs";

export const config = { path: "/api/swaps" };

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });
const day = (d) => Number.isInteger(d) && d >= 0 && d < 426;

export default async (req) => {
  const store = getStore({ name: "swaps", consistency: "strong" });
  try {
    if (req.method === "GET") {
      const { blobs } = await store.list();
      const items = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
      return json(items.filter(Boolean));
    }
    if (req.method === "POST") {
      const x = await req.json();
      const id = String(x.id);
      const ts = Number(x.ts) || Date.now();
      if (/^s\d{10,15}$/.test(id)) {
        const okDays = Array.isArray(x.days) && x.days.length >= 1 && x.days.length <= 4 && x.days.every(day);
        if (!Number.isInteger(x.a) || !Number.isInteger(x.b) || x.a === x.b || !okDays || !["p", "ok", "r"].includes(x.st)) return json({ error: "invalid" }, 400);
        await store.setJSON(id, { id, a: x.a, b: x.b, days: x.days, st: x.st, ts });
        return json({ ok: true });
      }
      if (/^e\d{5}x\d{1,3}$/.test(id)) {
        if (!Number.isInteger(x.a) || !day(x.d) || !"TDAPVBM".includes(String(x.t)) || String(x.t).length !== 1) return json({ error: "invalid" }, 400);
        await store.setJSON(id, { id, a: x.a, d: x.d, t: x.t, ts });
        return json({ ok: true });
      }
      if (/^c\d{5}y(2026|2027)$/.test(id)) {
        const per = (p) => Array.isArray(p) && p.length >= 2 && day(p[0]) && day(p[1]);
        const okV = Array.isArray(x.v) && x.v.length <= 3 && x.v.every(per);
        if (!Number.isInteger(x.a) || !/^(G-[1-4]-[A-D]|[1-4]N?)$/.test(String(x.g)) || !okV || !(x.p === null || per(x.p)) || !(x.r === undefined || x.r === null || day(x.r))) return json({ error: "invalid" }, 400);
        await store.setJSON(id, { id, a: x.a, y: Number(id.slice(-4)), g: x.g, v: x.v.map((p) => [p[0], p[1]]), p: x.p === null ? null : [x.p[0], x.p[1]], r: x.r ?? null, ts });
        return json({ ok: true });
      }
      if (/^u\d{5}x\d{1,3}$/.test(id)) {
        if (!Number.isInteger(x.a) || !day(x.d) || !/^[A-Z]\d{4}$/.test(String(x.t)) || String(x.e || "").length > 20 || !/^(1[0-2]|[1-9]|R)$/.test(String(x.l)) || !["", "A", "B"].includes(String(x.s || "")) || String(x.st || "").length > 60) return json({ error: "invalid" }, 400);
        await store.setJSON(id, { id, a: x.a, d: x.d, t: x.t, e: String(x.e || ""), l: String(x.l), s: String(x.s || ""), st: String(x.st || ""), ts });
        return json({ ok: true });
      }
      if (/^t\d{10,15}$/.test(id)) {
        if (!Number.isInteger(x.a) || !Number.isInteger(x.b) || x.a === x.b || !day(x.d) || !["p", "ok", "r"].includes(x.st)) return json({ error: "invalid" }, 400);
        await store.setJSON(id, { id, a: x.a, b: x.b, d: x.d, st: x.st, ts });
        return json({ ok: true });
      }
      return json({ error: "invalid" }, 400);
    }
    if (req.method === "DELETE") {
      const id = new URL(req.url).searchParams.get("id") || "";
      if (!/^(s\d{10,15}|t\d{10,15}|e\d{5}x\d{1,3}|c\d{5}y(2026|2027)|u\d{5}x\d{1,3})$/.test(id)) return json({ error: "invalid" }, 400);
      await store.delete(id);
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  } catch (e) {
    return json({ error: "server" }, 500);
  }
};
