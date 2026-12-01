import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function Stat({ title, value, note }: { title: string; value: React.ReactNode; note?: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardHeader className="pb-0"><CardDescription>{title}</CardDescription></CardHeader>
      <CardContent className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold">{value}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </CardContent>
    </Card>
  );
}

/** Bağımlılıksız yatay çubuk grafik (sunucuda render edilir, JS yüklemez). */
export function BarChart({ title, desc, data, max, suffix = "" }: {
  title: string; desc?: string; data: { label: string; value: number }[]; max?: number; suffix?: string;
}) {
  const m = max ?? Math.max(...data.map((d) => d.value), 1);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {desc && <CardDescription>{desc}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-2">
        {data.map((d) => (
          <div key={d.label} className="grid grid-cols-[72px_1fr_56px] items-center gap-2 text-sm">
            <span className="text-muted-foreground">{d.label}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(d.value / m) * 100}%` }} />
            </div>
            <span className="text-right tabular-nums">{d.value}{suffix}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
