import { Simulation } from "@/components/simulation";
import { DEFAULT_WEIGHTS, ahpDetail } from "@/lib/engine";

export default function Page() {
  return <Simulation defaults={DEFAULT_WEIGHTS} ahp={ahpDetail().weights} />;
}
