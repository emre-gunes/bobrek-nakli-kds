import { Activity, LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Nav } from "@/components/nav";
import { getSession } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-semibold">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Activity className="size-4" />
            </div>
            Böbrek Nakli KDS
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm leading-tight sm:block">
              <div className="font-medium">{user.name}</div>
              <div className="text-xs text-muted-foreground">{user.email}</div>
            </div>
            <Avatar className="size-8"><AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
            <form action={logout}>
              <Button variant="outline" size="sm" type="submit"><LogOut /> Çıkış</Button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 p-4 md:grid-cols-[200px_1fr]">
        <aside className="md:sticky md:top-20 md:self-start"><Nav /></aside>
        <main className="min-w-0 space-y-6">
          {children}
          <p className="border-t pt-4 text-xs text-muted-foreground">
            Bu uygulama bir karar destek aracıdır. Çıktılar öneridir, nihai organ tahsis kararı nakil ekibine aittir.
          </p>
        </main>
      </div>
    </div>
  );
}
