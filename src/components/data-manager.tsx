"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { selCls, Spinner } from "@/components/shared";

type Kind = "candidate" | "donor";
type RecordData = Record<string, number | string> & { ID: number };
type Field = { key: string; label: string; type?: "number"; min?: number; max?: number; options?: string[] };

const common: Field[] = [
  { key: "bg", label: "Kan grubu", options: ["O", "A", "B", "AB"] },
  ...["A1", "A2", "B1", "B2", "DR1", "DR2"].map((key) => ({ key, label: key, type: "number" as const, min: 0, max: 999 })),
  { key: "age", label: "Yaş", type: "number", min: 18, max: 100 },
];
const candidateFields: Field[] = [
  ...common,
  { key: "dialysis", label: "Diyaliz (ay)", type: "number", min: 0, max: 600 },
  { key: "cPRA", label: "cPRA", type: "number", min: 0, max: 100 },
  { key: "Tier", label: "Tier", options: ["A", "B"] },
  { key: "MS", label: "MS", type: "number", min: 0, max: 10 },
  { key: "RRI", label: "RRI", options: ["R1", "R2", "R3", "R4", "R5"] },
  { key: "urgent", label: "Acil", type: "number", min: 0, max: 1 },
];
const donorFields: Field[] = [...common, { key: "DRI", label: "DRI", options: ["D1", "D2", "D3", "D4", "D5"] }];

function emptyDraft(kind: Kind) {
  return Object.fromEntries((kind === "candidate" ? candidateFields : donorFields).map((f) => [f.key, f.options?.[0] ?? (f.key === "age" ? "30" : "0")]));
}

export function DataManager() {
  const [kind, setKind] = useState<Kind>("candidate");
  const [candidates, setCandidates] = useState<RecordData[]>([]);
  const [donors, setDonors] = useState<RecordData[]>([]);
  const [draft, setDraft] = useState<Record<string, string | number>>(emptyDraft("candidate"));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const fields = kind === "candidate" ? candidateFields : donorFields;
  const rows = kind === "candidate" ? candidates : donors;

  useEffect(() => {
    let active = true;
    fetch("/api/registry").then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Veriler alınamadı.");
      return body;
    }).then((body) => {
      if (active) { setCandidates(body.candidates); setDonors(body.donors); }
    }).catch((e) => { if (active) toast.error((e as Error).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => rows.filter((r) => !query || [r.ID, r.bg, r.age].some((v) => String(v).toLowerCase().includes(query.toLowerCase()))).slice(0, 80), [rows, query]);

  function startEdit(row: RecordData) {
    setEditingId(row.ID);
    setDraft(Object.fromEntries(fields.map((f) => [f.key, row[f.key] ?? ""])));
  }

  function resetForm() { setEditingId(null); setDraft(emptyDraft(kind)); }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true);
    const record = Object.fromEntries(fields.map((f) => [f.key, f.type === "number" ? Number(draft[f.key]) : String(draft[f.key] ?? "").trim()]));
    if (editingId !== null) record.ID = editingId;
    try {
      const response = await fetch("/api/registry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "upsert", kind, record }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Kayıt saklanamadı.");
      setCandidates(body.candidates); setDonors(body.donors); resetForm(); toast.success("Kayıt saklandı.");
    } catch (err) { toast.error((err as Error).message); }
    finally { setSaving(false); }
  }

  async function remove(id: number) {
    if (!window.confirm(`#${id} kaydını silmek istiyor musunuz?`)) return;
    const response = await fetch("/api/registry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", kind, id }) });
    const body = await response.json();
    if (!response.ok) { toast.error(body.error ?? "Kayıt silinemedi."); return; }
    setCandidates(body.candidates); setDonors(body.donors); if (editingId === id) resetForm(); toast.success("Kayıt silindi.");
  }

  function changeKind(next: Kind) { setKind(next); setEditingId(null); setDraft(emptyDraft(next)); setQuery(""); }

  return <>
    <div><h1 className="text-2xl font-semibold">Veri Yönetimi</h1><p className="text-sm text-muted-foreground">Aday ve donör kayıtlarını ekleyin, düzenleyin veya silin. Bu ana kayıtlar uygulamadaki tüm kullanıcılar için ortak tutulur.</p></div>
    <div className="flex gap-2"><Button variant={kind === "candidate" ? "default" : "outline"} onClick={() => changeKind("candidate")}>Adaylar ({candidates.length})</Button><Button variant={kind === "donor" ? "default" : "outline"} onClick={() => changeKind("donor")}>Donörler ({donors.length})</Button></div>
    <Card><CardHeader><CardTitle className="text-base">{editingId === null ? "Yeni kayıt" : `#${editingId} kaydını düzenle`}</CardTitle><CardDescription>Alanlar sunucuda kan grubu, aralık ve sınıf değerlerine göre doğrulanır.</CardDescription></CardHeader>
      <CardContent><form onSubmit={save} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5"><Label>ID</Label><input className={selCls + " w-full"} disabled value={editingId ?? "Otomatik atanır"} /></div>
        {fields.map((f) => <div className="space-y-1.5" key={f.key}><Label htmlFor={`field-${f.key}`}>{f.label}</Label>
          {f.options ? <select id={`field-${f.key}`} className={selCls + " w-full"} value={String(draft[f.key] ?? "")} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}>{f.options.map((v) => <option key={v}>{v}</option>)}</select>
            : <input id={`field-${f.key}`} className={selCls + " w-full"} type="number" min={f.min} max={f.max} step="1" required value={String(draft[f.key] ?? "")} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />}
        </div>)}
      </div><div className="flex gap-2"><Button type="submit" disabled={saving}>{saving ? <Spinner /> : editingId === null ? <Plus /> : <Pencil />}{editingId === null ? "Kayıt ekle" : "Değişiklikleri kaydet"}</Button>{editingId !== null && <Button type="button" variant="outline" onClick={resetForm}>Vazgeç</Button>}</div></form></CardContent>
    </Card>
    <Card><CardHeader><CardTitle className="text-base">{kind === "candidate" ? "Aday kayıtları" : "Donör kayıtları"}</CardTitle><CardDescription>{loading ? "Yükleniyor…" : `${rows.length} kayıt · ilk 80 eşleşme listelenir`}</CardDescription></CardHeader><CardContent className="space-y-3">
      <div className="relative max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input className={selCls + " w-full pl-9"} placeholder="ID, kan grubu veya yaş ara" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      {loading ? <Spinner /> : <div className="overflow-x-auto"><Table><TableHeader><TableRow>{(kind === "candidate" ? ["ID", "Kan", "Yaş", "Tier", "cPRA", "Diyaliz", "RRI", "İşlem"] : ["ID", "Kan", "Yaş", "DRI", "İşlem"]).map((x) => <TableHead key={x}>{x}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{visible.map((r) => <TableRow key={r.ID}><TableCell>#{r.ID}</TableCell><TableCell>{r.bg}</TableCell><TableCell>{r.age}</TableCell>{kind === "candidate" && <><TableCell>{r.Tier}</TableCell><TableCell>%{r.cPRA}</TableCell><TableCell>{r.dialysis} ay</TableCell><TableCell>{r.RRI}</TableCell></>}<TableCell><div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => startEdit(r)}>Düzenle</Button><Button size="icon" variant="ghost" aria-label={`#${r.ID} kaydını sil`} onClick={() => remove(r.ID)}><Trash2 /></Button></div></TableCell></TableRow>)}</TableBody></Table></div>}
    </CardContent></Card>
  </>;
}
