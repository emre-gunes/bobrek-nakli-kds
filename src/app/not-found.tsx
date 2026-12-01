import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-4xl font-semibold">404</h1>
      <p className="text-sm text-muted-foreground">Aradığınız sayfa bulunamadı.</p>
      <Link href="/dashboard" className={buttonVariants()}>Genel Bakışa dön</Link>
    </div>
  );
}
