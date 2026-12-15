import { NextResponse } from "next/server";
import { getPublicTeamUsers, getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    const teammates = getPublicTeamUsers();
    return NextResponse.json({ user, teammates });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load auth state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
