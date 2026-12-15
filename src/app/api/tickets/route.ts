import { NextRequest, NextResponse } from "next/server";
import { getPublicTeamUsers, getSessionUser } from "@/lib/auth";
import { syncAndListTickets } from "@/lib/sheets";
import type { LeaderboardEntry, Ticket } from "@/types/ticket";

function buildSummary(allTickets: Ticket[]) {
  let open = 0;
  let inProgress = 0;
  let resolved = 0;

  const resolverCounts = new Map<string, LeaderboardEntry>();
  for (const teammate of getPublicTeamUsers()) {
    resolverCounts.set(teammate.email.toLowerCase(), {
      name: teammate.name,
      email: teammate.email,
      resolvedCount: 0,
    });
  }

  for (const t of allTickets) {
    if (t.status === "Open") open += 1;
    else if (t.status === "In Progress") inProgress += 1;
    else if (t.status === "Resolved") {
      resolved += 1;
      if (t.resolvedBy) {
        const emailMatch = t.resolvedBy.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        const key = (emailMatch ? emailMatch[1] : t.resolvedBy).toLowerCase();
        const existing = resolverCounts.get(key);
        if (existing) {
          existing.resolvedCount += 1;
        } else {
          const displayName = t.resolvedBy.replace(/\s*\([^)]*\)\s*$/, "").trim() || key;
          resolverCounts.set(key, {
            name: displayName,
            email: emailMatch ? emailMatch[1] : key,
            resolvedCount: 1,
          });
        }
      }
    }
  }

  const leaderboard = Array.from(resolverCounts.values()).sort(
    (a, b) => b.resolvedCount - a.resolvedCount || a.name.localeCompare(b.name)
  );

  return {
    total: allTickets.length,
    open,
    inProgress,
    resolved,
    leaderboard,
  };
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.map((v) => v.trim()).filter(Boolean))).sort(
    (a, b) => a.localeCompare(b)
  );
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const allTickets = await syncAndListTickets();
    const summary = buildSummary(allTickets);
    const teammates = getPublicTeamUsers();

    const facets = {
      categories: uniqueSorted(allTickets.map((t) => t.queryCategory)),
      domains: uniqueSorted(allTickets.map((t) => t.domain)),
      assignees: uniqueSorted([
        ...teammates.map((t) => `${t.name} (${t.email})`),
        ...allTickets.map((t) => t.assignedTo),
      ]),
    };

    const sp = request.nextUrl.searchParams;
    const statusFilter = (sp.get("status") || "").trim();
    const categoryFilter = (sp.get("category") || "").trim();
    const domainFilter = (sp.get("domain") || "").trim();
    const assignedToFilter = (sp.get("assignedTo") || "").trim();
    const search = (sp.get("search") || "").trim().toLowerCase();

    const filtered = allTickets.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (categoryFilter && t.queryCategory !== categoryFilter) return false;
      if (domainFilter && t.domain !== domainFilter) return false;
      if (assignedToFilter) {
        if (assignedToFilter === "__unassigned__") {
          if (t.assignedTo) return false;
        } else if (
          t.assignedTo.toLowerCase() !== assignedToFilter.toLowerCase() &&
          !t.assignedTo.toLowerCase().includes(assignedToFilter.toLowerCase())
        ) {
          return false;
        }
      }
      if (search) {
        const haystack = [
          t.ticketId,
          t.internId,
          t.fullName,
          t.email,
          t.queryText,
          t.queryCategory,
          t.domain,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    // Show newest rows first by default
    filtered.sort((a, b) => b.rowNumber - a.rowNumber);

    return NextResponse.json({
      tickets: filtered,
      summary,
      facets,
      teammates,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch tickets.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
