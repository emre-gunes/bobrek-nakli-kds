"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, Database, FlaskConical, GitCompare, LayoutDashboard, Scale } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/dashboard/eslestirme", label: "Eşleştirme", icon: GitCompare },
  { href: "/dashboard/simulasyon", label: "Simülasyon", icon: BarChart3 },
  { href: "/dashboard/secim", label: "Yöntem Seçimi", icon: Scale },
  { href: "/dashboard/yontem", label: "Yöntem & Teknoloji", icon: FlaskConical },
  { href: "/dashboard/veri", label: "Veri Yönetimi", icon: Database },
  { href: "/dashboard/gecmis", label: "İşlem Geçmişi", icon: Activity },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          prefetch
          className={cn(
            "flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent",
            path === href ? "bg-accent text-accent-foreground" : "text-muted-foreground",
          )}
        >
          <Icon className="size-4" /> {label}
        </Link>
      ))}
    </nav>
  );
}
