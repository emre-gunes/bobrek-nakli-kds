import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type User = { id: string; name: string; email: string; passwordHash: string };

const DATA_DIR = path.join(process.cwd(), "data");
const DB = path.join(DATA_DIR, "users.json");
export const COOKIE = "session";
const WEEK = 60 * 60 * 24 * 7;

const DEV_SECRET = "dev-secret-change-me-in-env-local-32chars";
if (process.env.NODE_ENV === "production" && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET === DEV_SECRET)) {
  console.warn("[auth] AUTH_SECRET tanımlı değil, üretimde mutlaka değiştirin.");
}
const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET ?? DEV_SECRET);

function readUsers(): User[] {
  try { return JSON.parse(fs.readFileSync(DB, "utf8")); } catch { return []; }
}

// Önce geçici dosyaya yazılıp yeniden adlandırılır, yarım yazılmış dosya kalmaz
function writeUsers(users: User[]) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2));
  fs.renameSync(tmp, DB);
}

export async function createUser(name: string, email: string, password: string) {
  const users = readUsers();
  email = email.trim().toLowerCase();
  if (users.some((u) => u.email === email)) throw new Error("Bu e-posta zaten kayıtlı");
  const user: User = { id: crypto.randomUUID(), name: name.trim(), email, passwordHash: await bcrypt.hash(password, 10) };
  writeUsers([...users, user]);
  return user;
}

export async function verifyUser(email: string, password: string) {
  const u = readUsers().find((x) => x.email === email.trim().toLowerCase());
  // Kullanıcı yoksa da hash karşılaştırılır, yanıt süresinden e-posta kayıtlı mı anlaşılamaz
  const hash = u?.passwordHash ?? "$2b$10$" + "a".repeat(53);
  const ok = await bcrypt.compare(password, hash);
  return u && ok ? u : null;
}

export async function startSession(u: User) {
  const token = await new SignJWT({ name: u.name, email: u.email })
    .setProtectedHeader({ alg: "HS256" }).setSubject(u.id).setExpirationTime("7d").sign(SECRET);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: WEEK, secure: process.env.NODE_ENV === "production",
  });
}

export async function getSession() {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, SECRET);
    return { id: payload.sub as string, name: payload.name as string, email: payload.email as string };
  } catch { return null; }
}

// Basit bellek içi deneme sınırı: aynı e-posta için 10 dakikada en fazla 5 hatalı giriş
const attempts = new Map<string, { n: number; until: number }>();
const WINDOW = 10 * 60 * 1000;
const MAX_TRIES = 5;

export function isLocked(email: string) {
  const a = attempts.get(email.trim().toLowerCase());
  return !!a && a.until > Date.now() && a.n >= MAX_TRIES;
}
export function recordFailure(email: string) {
  const k = email.trim().toLowerCase();
  const a = attempts.get(k);
  attempts.set(k, a && a.until > Date.now() ? { n: a.n + 1, until: a.until } : { n: 1, until: Date.now() + WINDOW });
}
export const clearFailures = (email: string) => attempts.delete(email.trim().toLowerCase());
