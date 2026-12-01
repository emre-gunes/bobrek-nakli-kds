import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getActivity } from "@/lib/workspace";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ activity: getActivity(user.id) });
}
