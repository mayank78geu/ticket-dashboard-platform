import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie, verifyTeammateCredentials } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: unknown;
      pin?: unknown;
    };

    const email = typeof body.email === "string" ? body.email : "";
    const pin = typeof body.pin === "string" ? body.pin : "";

    if (!email.trim() || !pin.trim()) {
      return NextResponse.json(
        { error: "Email and PIN are required." },
        { status: 400 }
      );
    }

    const user = verifyTeammateCredentials(email, pin);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid teammate email or PIN." },
        { status: 401 }
      );
    }

    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Authentication error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
