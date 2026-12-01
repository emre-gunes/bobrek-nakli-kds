"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, register, type FormState } from "@/app/actions";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const [state, action, pending] = useActionState<FormState, FormData>(isLogin ? login : register, undefined);
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Activity className="size-5" />
          </div>
          <h1 className="text-xl font-semibold">Nakil Karar Destek Sistemi</h1>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{isLogin ? "Giriş yap" : "Hesap oluştur"}</CardTitle>
            <CardDescription>{isLogin ? "Devam etmek için hesabınıza girin." : "Birkaç saniyede kaydolun."}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={action} className="space-y-4">
              {!isLogin && (
                <div className="space-y-2">
                  <Label htmlFor="name">Ad Soyad</Label>
                  <Input id="name" name="name" required />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">E-posta</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Şifre</Label>
                <Input id="password" name="password" type="password" required minLength={isLogin ? undefined : 6} />
              </div>
              {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
              <Button type="submit" className="w-full" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />}
                {isLogin ? "Giriş yap" : "Kayıt ol"}
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              {isLogin ? "Hesabın yok mu? " : "Zaten hesabın var mı? "}
              <Link href={isLogin ? "/register" : "/login"} className="font-medium text-foreground underline underline-offset-4">
                {isLogin ? "Kayıt ol" : "Giriş yap"}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
