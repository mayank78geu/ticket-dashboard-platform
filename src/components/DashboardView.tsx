"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Inbox,
  LogOut,
  RefreshCw,
  Search,
  Sparkles,
  Ticket as TicketIcon,
  XCircle,
} from "lucide-react";
import { TicketModal } from "@/components/TicketModal";
import type {
  LeaderboardEntry,
  TeamUser,
  Ticket,
  TicketFacets,
  TicketStatus,
  TicketSummary,
} from "@/types/ticket";

interface DashboardViewProps {
  currentUser: TeamUser;
  teammates: TeamUser[];
  onLogout: () => void;
}

const STATUS_BADGE: Record<TicketStatus, string> = {
  Open: "bg-amber-50 text-amber-800 border-amber-200",
  "In Progress": "bg-blue-50 text-blue-800 border-blue-200",
  Resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

function computeSummary(
  allTickets: Ticket[],
  teammates: TeamUser[]
): TicketSummary {
  let open = 0;
  let inProgress = 0;
  let resolved = 0;

  const resolverCounts = new Map<string, LeaderboardEntry>();
  for (const teammate of teammates) {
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
        const emailMatch = t.resolvedBy.match(
          /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
        );
        const key = (emailMatch ? emailMatch[1] : t.resolvedBy).toLowerCase();
        const existing = resolverCounts.get(key);
        if (existing) {
          existing.resolvedCount += 1;
        } else {
          const displayName =
            t.resolvedBy.replace(/\s*\([^)]*\)\s*$/, "").trim() || key;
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

export function DashboardView({
  currentUser,
  teammates: initialTeammates,
  onLogout,
}: DashboardViewProps) {
  const tableCaptionId = useId();
  const [allTickets, setAllTickets] = useState<Ticket[]>([]);
  const [teammates, setTeammates] = useState<TeamUser[]>(initialTeammates);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [domainFilter, setDomainFilter] = useState<string>("");
  const [assignedToFilter, setAssignedToFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const fetchTickets = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await fetch("/api/tickets", {
          cache: "no-store",
        });

        if (res.status === 401) {
          onLogout();
          return;
        }

        const data = (await res.json()) as {
          tickets?: Ticket[];
          teammates?: TeamUser[];
          error?: string;
        };

        if (!res.ok) {
          setError(data.error || "Failed to load tickets from Google Sheets.");
          return;
        }

        setAllTickets(data.tickets ?? []);
        if (data.teammates) setTeammates(data.teammates);
        setLastSyncedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch {
        setError("Network error while connecting to the server.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onLogout]
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/tickets", {
          cache: "no-store",
        });

        if (cancelled) return;
        if (res.status === 401) {
          onLogout();
          return;
        }

        const data = (await res.json()) as {
          tickets?: Ticket[];
          teammates?: TeamUser[];
          error?: string;
        };

        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Failed to load tickets from Google Sheets.");
          return;
        }

        setError("");
        setAllTickets(data.tickets ?? []);
        if (data.teammates) setTeammates(data.teammates);
        setLastSyncedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch {
        if (!cancelled) {
          setError("Network error while connecting to the server.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [onLogout]);

  const summary = useMemo(
    () => computeSummary(allTickets, teammates),
    [allTickets, teammates]
  );

  const facets = useMemo<TicketFacets>(
    () => ({
      categories: uniqueSorted(allTickets.map((t) => t.queryCategory)),
      domains: uniqueSorted(allTickets.map((t) => t.domain)),
      assignees: uniqueSorted([
        ...teammates.map((t) => `${t.name} (${t.email})`),
        ...allTickets.map((t) => t.assignedTo),
      ]),
    }),
    [allTickets, teammates]
  );

  const tickets = useMemo(() => {
    const search = searchQuery.trim().toLowerCase();
    return allTickets.filter((t) => {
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
          t.registeredEmail,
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
  }, [
    allTickets,
    statusFilter,
    categoryFilter,
    domainFilter,
    assignedToFilter,
    searchQuery,
  ]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void fetchTickets(true);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, fetchTickets]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    onLogout();
  }

  function handleTicketUpdated(updated: Ticket) {
    setAllTickets((prev) =>
      prev.map((t) => (t.rowNumber === updated.rowNumber ? updated : t))
    );
    setSelectedTicket((prev) =>
      prev && prev.rowNumber === updated.rowNumber ? updated : prev
    );
  }

  const hasActiveFilters = Boolean(
    statusFilter ||
      categoryFilter ||
      domainFilter ||
      assignedToFilter ||
      searchQuery.trim()
  );

  function clearFilters() {
    setStatusFilter("");
    setCategoryFilter("");
    setDomainFilter("");
    setAssignedToFilter("");
    setSearchQuery("");
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-[#3A57A8] text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#DDE02A] text-[#1e293b] flex items-center justify-center font-extrabold text-sm shrink-0">
              TBI
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                TBI-GEU Intern Query Portal
              </h1>
              <p className="text-xs text-blue-100 hidden sm:block truncate">
                Winter Internship Program 2026 &bull; Google Sheets Live Sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <label className="hidden md:inline-flex items-center gap-2 text-xs text-blue-100 bg-white/10 px-3 py-1.5 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-[#DDE02A] w-4 h-4"
              />
              <span>Auto-refresh (30s)</span>
            </label>

            <button
              type="button"
              onClick={() => void fetchTickets(true)}
              disabled={refreshing}
              className="min-h-10 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <div className="hidden sm:flex flex-col items-end text-right leading-tight px-2">
              <span className="text-xs font-semibold text-white">
                {currentUser.name}
              </span>
              <span className="text-[11px] text-blue-200">
                {currentUser.email}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-10 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-red-500/80 text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
        <div className="h-1 bg-[#DDE02A]" />
        {/* Mobile sub-bar for signed-in user & auto-refresh */}
        <div className="md:hidden bg-[#314b94] border-t border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-100">
          <span className="truncate">
            Signed in as <strong className="text-white">{currentUser.name}</strong>
          </span>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-[#DDE02A] w-4 h-4"
            />
            <span>Auto-refresh (30s)</span>
          </label>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 sm:space-y-6">
        {/* Error Banner */}
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <XCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to sync with Google Sheets</p>
              <p className="mt-0.5 text-red-700">{error}</p>
            </div>
          </div>
        ) : null}

        {/* KPI Cards */}
        <section
          aria-label="Ticket Overview"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <button
            type="button"
            onClick={() => setStatusFilter("")}
            className={`text-left p-4 rounded-xl bg-white border transition-all cursor-pointer ${
              statusFilter === ""
                ? "border-[#3A57A8] ring-2 ring-[#3A57A8]/15"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Total Queries</span>
              <TicketIcon className="w-4 h-4 text-[#3A57A8]" aria-hidden="true" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
              {summary.total}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === "Open" ? "" : "Open"))
            }
            className={`text-left p-4 rounded-xl bg-white border transition-all cursor-pointer ${
              statusFilter === "Open"
                ? "border-amber-500 ring-2 ring-amber-500/15"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Open</span>
              <Inbox className="w-4 h-4 text-amber-600" aria-hidden="true" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-amber-700 mt-2">
              {summary.open}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "In Progress" ? "" : "In Progress"
              )
            }
            className={`text-left p-4 rounded-xl bg-white border transition-all cursor-pointer ${
              statusFilter === "In Progress"
                ? "border-blue-500 ring-2 ring-blue-500/15"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>In Progress</span>
              <Clock className="w-4 h-4 text-blue-600" aria-hidden="true" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-blue-700 mt-2">
              {summary.inProgress}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === "Resolved" ? "" : "Resolved"))
            }
            className={`text-left p-4 rounded-xl bg-white border transition-all cursor-pointer ${
              statusFilter === "Resolved"
                ? "border-emerald-500 ring-2 ring-emerald-500/15"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Resolved</span>
              <CheckCircle2
                className="w-4 h-4 text-emerald-600"
                aria-hidden="true"
              />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-2">
              {summary.resolved}
            </div>
          </button>
        </section>

        {/* Team Leaderboard / Audit Strip */}
        <section
          aria-label="Team Resolution Leaderboard"
          className="bg-white border border-slate-200 rounded-xl p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#3A57A8]" aria-hidden="true" />
              <span>Team Resolution Leaderboard</span>
            </h2>
            {lastSyncedAt ? (
              <span className="text-xs text-slate-400">
                Last synced at {lastSyncedAt}
              </span>
            ) : null}
          </div>
          {summary.leaderboard.length > 0 ? (
            <div className="flex flex-wrap gap-2.5">
              {summary.leaderboard.map((entry, idx) => (
                <div
                  key={entry.email}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                >
                  {idx === 0 && entry.resolvedCount > 0 ? (
                    <Sparkles
                      className="w-3.5 h-3.5 text-amber-500"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="font-medium text-slate-800">
                    {entry.name}
                  </span>
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#3A57A8]/10 text-[#3A57A8]">
                    {entry.resolvedCount}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No resolutions recorded yet.
            </p>
          )}
        </section>

        {/* Search & Filters */}
        <section aria-label="Filter Tickets">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="ticket-search"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Search (ID, Name, Email, Query)
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="ticket-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="TBI-Q-0001, intern name..."
                    className="w-full min-h-11 pl-9 pr-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="filter-status"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Status
                </label>
                <select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                >
                  <option value="">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Category
                </label>
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                >
                  <option value="">All Categories</option>
                  {facets.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-domain"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Domain
                </label>
                <select
                  id="filter-domain"
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                >
                  <option value="">All Domains</option>
                  {facets.domains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="filter-assigned"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Assigned To
                </label>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <select
                    id="filter-assigned"
                    value={assignedToFilter}
                    onChange={(e) => setAssignedToFilter(e.target.value)}
                    className="flex-1 min-w-0 min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                  >
                    <option value="">Anyone</option>
                    <option value="__unassigned__">Unassigned</option>
                    {facets.assignees.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="min-h-11 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>
            </form>
          </search>
        </section>

        {/* Tickets Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              Showing {tickets.length} {tickets.length === 1 ? "query" : "queries"}
            </span>
            {refreshing ? (
              <span className="text-xs text-[#3A57A8] font-medium">
                Syncing with Google Sheets...
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading intern queries from Google Sheets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {hasActiveFilters
                ? "No tickets match the selected filters."
                : "No intern queries found in the sheet yet."}
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={tableCaptionId}
              className="table-wrapper"
            >
              <table className="ticket-table lg:table-fixed text-sm text-left">
                <caption id={tableCaptionId} className="sr-only">
                  Intern Query Tickets
                </caption>
                <thead className="bg-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <tr>
                    <th scope="col" className="px-4 py-3 bg-slate-100 w-[130px]">
                      Ticket ID
                    </th>
                    <th scope="col" className="px-4 py-3 w-[200px]">
                      Intern
                    </th>
                    <th scope="col" className="px-4 py-3 w-[190px]">
                      Domain &amp; Category
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Query
                    </th>
                    <th scope="col" className="px-4 py-3 w-[130px]">
                      Assigned To
                    </th>
                    <th scope="col" className="px-4 py-3 w-[115px]">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right w-[95px]">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((ticket) => (
                    <tr
                      key={ticket.rowNumber}
                      onClick={() => setSelectedTicket(ticket)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <th
                        scope="row"
                        className="px-4 py-3.5 font-mono text-xs font-bold text-[#3A57A8] bg-white"
                      >
                        <div
                          className="truncate"
                          title={ticket.ticketId || `ROW-${ticket.rowNumber}`}
                        >
                          {ticket.ticketId || `ROW-${ticket.rowNumber}`}
                        </div>
                        <div className="font-sans font-normal text-[11px] text-slate-400 mt-0.5 truncate">
                          {ticket.internId || "No ID"}
                        </div>
                      </th>
                      <td data-label="Intern" className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 truncate" title={ticket.fullName}>
                          {ticket.fullName || "Unnamed"}
                        </div>
                        <div className="text-xs text-slate-500 break-all">
                          {ticket.email}
                        </div>
                      </td>
                      <td data-label="Domain & Category" className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">
                          {ticket.queryCategory || "General"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ticket.domain || "—"}
                        </div>
                      </td>
                      <td
                        data-label="Query"
                        className="px-4 py-3.5 text-slate-700"
                      >
                        <p className="line-clamp-2 break-words">
                          {ticket.queryText || "—"}
                        </p>
                      </td>
                      <td
                        data-label="Assigned To"
                        className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap"
                      >
                        {ticket.assignedTo ? (
                          ticket.assignedTo.replace(/\s*\([^)]*\)$/, "")
                        ) : (
                          <span className="text-slate-400 italic">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${STATUS_BADGE[ticket.status]}`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td
                        data-label="Action"
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTicket(ticket);
                          }}
                          className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#3A57A8] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                        >
                          {ticket.status === "Resolved" ? "View" : "Resolve"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <TicketModal
        key={selectedTicket?.rowNumber ?? "closed"}
        ticket={selectedTicket}
        teammates={teammates}
        currentUser={currentUser}
        onClose={() => setSelectedTicket(null)}
        onTicketUpdated={handleTicketUpdated}
      />
    </div>
  );
}
