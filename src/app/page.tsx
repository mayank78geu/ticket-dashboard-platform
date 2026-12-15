import { Suspense } from "react";
import { connection } from "next/server";
import { PortalShell } from "@/components/PortalShell";
import { getPublicTeamUsers, getSessionUser } from "@/lib/auth";

async function PortalLoader() {
  await connection();
  let user = null;
  let teammates: { name: string; email: string }[] = [];

  try {
    user = await getSessionUser();
    teammates = getPublicTeamUsers();
  } catch {
    // Allow rendering login screen even if env vars are not configured yet
  }

  return <PortalShell initialUser={user} teammates={teammates} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading TBI-GEU Portal...
        </div>
      }
    >
      <PortalLoader />
    </Suspense>
  );
}
