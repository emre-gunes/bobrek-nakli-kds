import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { DEFAULT_WEIGHTS, METHODS, simSummary, simulateCached, type DonorOrder, type Method, type Weights } from "@/lib/engine";
import { addActivity, getScenarios, putScenario, removeScenario, type Scenario } from "@/lib/workspace";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ scenarios: getScenarios(user.id) });
}

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json();
  if (body.action === "delete") {
    if (typeof body.id !== "string") return NextResponse.json({ error: "Senaryo kimliği gerekli." }, { status: 400 });
    removeScenario(user.id, body.id);
    addActivity(user.id, "Senaryo silindi", { id: body.id });
    return NextResponse.json({ scenarios: getScenarios(user.id) });
  }
  if (body.action !== "save") return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  if (name.length < 2) return NextResponse.json({ error: "Senaryo adı en az 2 karakter olmalı." }, { status: 400 });
  const method = METHODS.includes(body.method) ? body.method as Method : "ahptopsis";
  const weights = { ...DEFAULT_WEIGHTS } as Weights;
  for (const key of Object.keys(weights) as (keyof Weights)[]) {
    const value = Number(body.weights?.[key]);
    if (!Number.isFinite(value) || value < 0 || value > 50) return NextResponse.json({ error: "Ağırlıklar 0–50 aralığında olmalı." }, { status: 400 });
    weights[key] = value;
  }
  if (Object.values(weights).reduce((a, b) => a + b, 0) <= 0) return NextResponse.json({ error: "En az bir ağırlık sıfırdan büyük olmalı." }, { status: 400 });
  const strictTier = body.strictTier !== false;
  const donorOrder: DonorOrder = body.donorOrder === "reverse" ? "reverse" : "data";
  const settings = { method, weights, strictTier, donorOrder };
  const summary = simSummary(simulateCached(settings));
  const now = new Date().toISOString();
  const id = typeof body.id === "string" ? body.id : crypto.randomUUID();
  const existing = getScenarios(user.id).find((x) => x.id === id);
  const scenario: Scenario = { id, userId: user.id, name, ...settings, summary, createdAt: existing?.createdAt ?? now, updatedAt: now };
  putScenario(scenario);
  addActivity(user.id, "Senaryo kaydedildi", { name, method, donorOrder });
  return NextResponse.json({ scenario, scenarios: getScenarios(user.id) });
}
