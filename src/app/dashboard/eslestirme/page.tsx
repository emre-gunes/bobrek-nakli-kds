import { Matching } from "@/components/matching";
import { DEFAULT_WEIGHTS, ahpDetail, loadData } from "@/lib/engine";

export default function Page() {
  const donors = loadData().d.map((x) => ({ ID: x.ID, bg: x.bg, age: x.age, DRI: x.DRI }));
  return <Matching donors={donors} defaults={DEFAULT_WEIGHTS} ahp={ahpDetail().weights} />;
}
