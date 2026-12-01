import type { Metadata } from "next";

import { Toaster } from "@/components/ui/sonner";
import "./globals.css";



export const metadata: Metadata = {
  title: "Nakil Karar Destek Sistemi",
  description: "BÃ¶brek nakli donÃ¶r-alÄ±cÄ± eÅŸleÅŸtirme ve sÄ±ralama",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`antialiased`}>
      <body className="min-h-screen bg-muted/30 font-sans">
        {children}
        <Toaster richColors />
      </body>
    </html>
  );
}
