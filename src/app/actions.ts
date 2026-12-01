"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, clearFailures, createUser, isLocked, recordFailure, startSession, verifyUser } from "@/lib/auth";

export type FormState = { error?: string } | undefined;

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "");
  if (isLocked(email)) return { error: "Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin." };
  const u = await verifyUser(email, String(fd.get("password") ?? ""));
  if (!u) {
    recordFailure(email);
    return { error: "E-posta veya şifre hatalı" };
  }
  clearFailures(email);
  await startSession(u);
  redirect("/dashboard");
}

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const name = String(fd.get("name") ?? ""), email = String(fd.get("email") ?? ""), password = String(fd.get("password") ?? "");
  if (name.trim().length < 2) return { error: "Ad en az 2 karakter olmalı" };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Geçerli bir e-posta girin" };
  if (password.length < 6) return { error: "Şifre en az 6 karakter olmalı" };
  try {
    await startSession(await createUser(name, email, password));
  } catch (e) {
    return { error: (e as Error).message };
  }
  redirect("/dashboard");
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
