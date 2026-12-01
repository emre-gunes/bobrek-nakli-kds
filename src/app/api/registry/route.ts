import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { loadData, saveRegistry, type Candidate, type Donor } from "@/lib/engine";
import { addActivity } from "@/lib/workspace";

const BLOOD = new Set(["O", "A", "B", "AB"]);
const alleles = ["A1", "A2", "B1", "B2", "DR1", "DR2"] as const;

function intIn(v: unknown, min: number, max: number) {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max;
}

function validBase(r: Record<string, unknown>) {
  return intIn(r.ID, 1, 1_000_000) && BLOOD.has(String(r.bg)) && alleles.every((k) => intIn(r[k], 0, 999));
}

function validCandidate(r: Record<string, unknown>) {
  return validBase(r) && intIn(r.age, 18, 100) && intIn(r.dialysis, 0, 600) && intIn(r.cPRA, 0, 100)
    && ["A", "B"].includes(String(r.Tier)) && intIn(r.MS, 0, 10) && /^R[1-5]$/.test(String(r.RRI)) && [0, 1].includes(Number(r.urgent));
}

function validDonor(r: Record<string, unknown>) {
  return validBase(r) && intIn(r.age, 18, 100) && /^D[1-5]$/.test(String(r.DRI));
}

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { c, d } = loadData();
  return NextResponse.json({ candidates: c, donors: d });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json();
  if (body.kind !== "candidate" && body.kind !== "donor") return NextResponse.json({ error: "Kayıt türü geçersiz." }, { status: 400 });
  const { c, d } = loadData();
  const rows = body.kind === "candidate" ? [...c] : [...d];
  if (body.action === "delete") {
    const id = Number(body.id);
    const index = rows.findIndex((x) => x.ID === id);
    if (index < 0) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
    if (body.kind === "candidate") c.splice(c.findIndex((x) => x.ID === id), 1); else d.splice(d.findIndex((x) => x.ID === id), 1);
    saveRegistry(c, d);
    addActivity(user.id, "Veri kaydı silindi", { kind: body.kind, id });
    return NextResponse.json({ candidates: c, donors: d });
  }
  if (body.action !== "upsert" || !body.record || typeof body.record !== "object") return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  const record = body.record as Record<string, unknown>;
  const maxId = Math.max(0, ...rows.map((x) => x.ID));
  if (!Number.isInteger(Number(record.ID)) || Number(record.ID) <= 0) record.ID = maxId + 1;
  if (!(body.kind === "candidate" ? validCandidate(record) : validDonor(record))) return NextResponse.json({ error: "Kayıt alanlarını ve aralıklarını kontrol edin." }, { status: 400 });
  const id = Number(record.ID);
  const index = rows.findIndex((x) => x.ID === id);
  if (index < 0) rows.push(record as unknown as Candidate & Donor); else rows[index] = record as unknown as Candidate & Donor;
  if (body.kind === "candidate") saveRegistry(rows as Candidate[], d); else saveRegistry(c, rows as Donor[]);
  addActivity(user.id, index < 0 ? "Veri kaydı eklendi" : "Veri kaydı güncellendi", { kind: body.kind, id });
  return NextResponse.json({ candidates: body.kind === "candidate" ? rows : c, donors: body.kind === "donor" ? rows : d });
}
