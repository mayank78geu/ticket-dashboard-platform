"use client";

import { useState } from "react";
import { DashboardView } from "@/components/DashboardView";
import { LoginView } from "@/components/LoginView";
import type { TeamUser } from "@/types/ticket";

interface PortalShellProps {
  initialUser: TeamUser | null;
  teammates: TeamUser[];
}

export function PortalShell({ initialUser, teammates }: PortalShellProps) {
  const [user, setUser] = useState<TeamUser | null>(initialUser);

  if (!user) {
    return (
      <LoginView
        teammates={teammates}
        onLoginSuccess={(loggedInUser) => setUser(loggedInUser)}
      />
    );
  }

  return (
    <DashboardView
      currentUser={user}
      teammates={teammates}
      onLogout={() => setUser(null)}
    />
  );
}
