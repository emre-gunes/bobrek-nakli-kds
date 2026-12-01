"use client";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <h2 className="text-lg font-semibold">Bir şeyler ters gitti</h2>
      <p className="text-sm text-muted-foreground">Sayfa yüklenirken bir hata oluştu.</p>
      <Button onClick={reset}>Tekrar dene</Button>
    </div>
  );
}
