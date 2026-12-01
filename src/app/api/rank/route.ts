import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { DEFAULT_WEIGHTS, METHODS, compareMethods, compareSimulations, loadData, rank, simSummary, simulate, simulateCached, type Method } from "@/lib/engine";
import { addActivity } from "@/lib/workspace";

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json();
  const { c, d } = loadData();
  const opts = {
    weights: body.weights,
    strictTier: body.strictTier ?? true,
    method: (METHODS.includes(body.method) ? body.method : "weighted") as Method,
    donorOrder: body.donorOrder === "reverse" ? "reverse" as const : "data" as const,
  };
  if (body.mode === "simulate") {
    const log = simulateCached(opts);
    addActivity(user.id, "Simülasyon çalıştırıldı", { method: opts.method, donorOrder: opts.donorOrder, matched: log.length });
    return NextResponse.json({ log, summary: simSummary(log) });
  }
  if (body.mode === "simcompare") return NextResponse.json({ rows: compareSimulations(opts.strictTier) });
  if (body.mode === "ordercompare") {
    const dataOrder = simulate(d, c, { ...opts, donorOrder: "data" });
    const reverseOrder = simulate(d, c, { ...opts, donorOrder: "reverse" });
    addActivity(user.id, "Donör sırası karşılaştırıldı", { method: opts.method });
    return NextResponse.json({ data: simSummary(dataOrder), reverse: simSummary(reverseOrder), dataOrder, reverseOrder });
  }
  const donor = d.find((x) => x.ID === Number(body.donorId));
  if (!donor) return NextResponse.json({ error: "Donör bulunamadı" }, { status: 404 });
  if (body.mode === "compare") return NextResponse.json({ donor, ...compareMethods(donor, opts.strictTier) });
  if (body.mode === "weightscompare") {
    const current = rank(donor, c, opts).slice(0, 10);
    const baseline = rank(donor, c, { ...opts, weights: body.baselineWeights ?? DEFAULT_WEIGHTS }).slice(0, 10);
    addActivity(user.id, "Ağırlık senaryoları karşılaştırıldı", { donorId: donor.ID, method: opts.method });
    return NextResponse.json({ donor, current, baseline });
  }
  addActivity(user.id, "Aday sıralaması oluşturuldu", { donorId: donor.ID, method: opts.method, weights: JSON.stringify(opts.weights), strictTier: opts.strictTier });
  const all = rank(donor, c, opts);
  return NextResponse.json({ donor, total: all.length, ranking: all.slice(0, 20) });
}
