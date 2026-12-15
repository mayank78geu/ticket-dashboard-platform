import crypto from "crypto";
import { cookies } from "next/headers";
import type { TeamUser, TeamUserWithPin } from "@/types/ticket";

const SESSION_COOKIE_NAME = "tbi_geu_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface SessionPayload {
  name: string;
  email: string;
  exp: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "AUTH_SECRET environment variable is missing or shorter than 16 characters."
    );
  }
  return secret;
}

export function getTeamUsersWithPins(): TeamUserWithPin[] {
  const raw = process.env.TEAM_USERS_JSON;
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (u): u is TeamUserWithPin =>
          typeof u === "object" &&
          u !== null &&
          typeof u.name === "string" &&
          typeof u.email === "string" &&
          typeof u.pin === "string"
      )
      .map((u) => ({
        name: u.name.trim(),
        email: u.email.trim().toLowerCase(),
        pin: u.pin.trim(),
      }));
  } catch {
    throw new Error("TEAM_USERS_JSON is not valid JSON.");
  }
}

export function getPublicTeamUsers(): TeamUser[] {
  return getTeamUsersWithPins().map(({ name, email }) => ({ name, email }));
}

export function verifyTeammateCredentials(
  email: string,
  pin: string
): TeamUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPin = pin.trim();
  const users = getTeamUsersWithPins();
  const match = users.find((u) => u.email === normalizedEmail);
  if (!match) return null;

  const expected = Buffer.from(match.pin, "utf8");
  const actual = Buffer.from(normalizedPin, "utf8");
  if (expected.length !== actual.length) return null;
  if (!crypto.timingSafeEqual(expected, actual)) return null;

  return { name: match.name, email: match.email };
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(user: TeamUser): string {
  const payload: SessionPayload = {
    name: user.name,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): TeamUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  let expectedSig: string;
  try {
    expectedSig = signPayload(payloadB64);
  } catch {
    return null;
  }

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.name !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { name: parsed.name, email: parsed.email };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<TeamUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setSessionCookie(user: TeamUser): Promise<void> {
  const token = createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
