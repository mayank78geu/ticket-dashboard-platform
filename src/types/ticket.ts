export type TicketStatus = "Open" | "In Progress" | "Resolved";

export interface TeamUser {
  name: string;
  email: string;
}

export interface TeamUserWithPin extends TeamUser {
  pin: string;
}

export interface Ticket {
  rowNumber: number;
  timestamp: string;
  email: string;
  registeredEmail: string;
  fullName: string;
  internId: string;
  phone: string;
  domain: string;
  queryCategory: string;
  queryText: string;
  supportingLink: string;
  ticketId: string;
  assignedTo: string;
  status: TicketStatus;
  resolutionMessage: string;
  resolvedBy: string;
  resolvedAt: string;
  emailStatus: string;
}

export interface LeaderboardEntry {
  name: string;
  email: string;
  resolvedCount: number;
}

export interface TicketSummary {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  leaderboard: LeaderboardEntry[];
}

export interface TicketFacets {
  categories: string[];
  domains: string[];
  assignees: string[];
}

export interface TicketsResponse {
  tickets: Ticket[];
  summary: TicketSummary;
  facets: TicketFacets;
  teammates: TeamUser[];
}
