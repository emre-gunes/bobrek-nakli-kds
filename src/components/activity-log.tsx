"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Spinner } from "@/components/shared";

type Activity = { id: string; action: string; details: Record<string, string | number | boolean | null>; createdAt: string };

export function ActivityLog() {
  const [rows, setRows] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/history").then(async (r) => { const body = await r.json(); if (!r.ok) throw new Error(body.error ?? "Geçmiş yüklenemedi."); setRows(body.activity); })
      .catch((e) => toast.error((e as Error).message)).finally(() => setLoading(false));
  }, []);
  return <>
    <div><h1 className="text-2xl font-semibold">İşlem Geçmişi</h1><p className="text-sm text-muted-foreground">Hesabınızla yapılan son 300 sıralama, simülasyon, senaryo ve veri işlemi.</p></div>
    <Card><CardHeader><CardTitle className="text-base">Son işlemler</CardTitle><CardDescription>Her kullanıcı yalnızca kendi geçmişini görür.</CardDescription></CardHeader><CardContent>
      {loading ? <Spinner /> : <div className="overflow-x-auto"><Table><TableHeader><TableRow>{["Tarih", "İşlem", "Ayrıntı"].map((x) => <TableHead key={x}>{x}</TableHead>)}</TableRow></TableHeader><TableBody>
        {rows.length ? rows.map((r) => <TableRow key={r.id}><TableCell className="whitespace-nowrap">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(r.createdAt))}</TableCell><TableCell className="font-medium">{r.action}</TableCell><TableCell className="whitespace-normal text-muted-foreground">{Object.entries(r.details).map(([k, v]) => `${k}: ${v}`).join(" · ") || "—"}</TableCell></TableRow>) : <TableRow><TableCell colSpan={3} className="text-muted-foreground">Henüz işlem kaydı yok.</TableCell></TableRow>}
      </TableBody></Table></div>}
    </CardContent></Card>
  </>;
}
