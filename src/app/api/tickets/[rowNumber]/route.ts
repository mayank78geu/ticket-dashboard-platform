import { NextRequest, NextResponse } from "next/server";
import { getPublicTeamUsers, getSessionUser } from "@/lib/auth";
import { sendAssignmentEmail } from "@/lib/email";
import {
  formatIstTimestamp,
  getTicketByRow,
  updateTicketAssignmentOrStatus,
} from "@/lib/sheets";
import type { TicketStatus } from "@/types/ticket";

const ALLOWED_STATUSES: TicketStatus[] = ["Open", "In Progress", "Resolved"];

function resolveAssigneeRecipient(assignedTo: string): {
  name: string;
  email: string;
} | null {
  const trimmed = assignedTo.trim();
  if (!trimmed) return null;

  const emailMatch = trimmed.match(
    /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
  );
  if (emailMatch) {
    const email = emailMatch[1].toLowerCase();
    const name = trimmed.replace(/\s*\([^)]*\)\s*$/, "").trim() || email;
    return { name, email };
  }

  const teammates = getPublicTeamUsers();
  const byName = teammates.find(
    (t) => t.name.toLowerCase() === trimmed.toLowerCase()
  );
  return byName ? { name: byName.name, email: byName.email } : null;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ rowNumber: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rowNumber: rawRow } = await context.params;
  const rowNumber = Number.parseInt(rawRow, 10);
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    return NextResponse.json({ error: "Invalid rowNumber." }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      assignedTo?: unknown;
      status?: unknown;
    };

    const existing = await getTicketByRow(rowNumber);
    if (!existing) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    const updates: {
      assignedTo?: string;
      status?: TicketStatus;
      resolvedBy?: string;
      resolvedAt?: string;
    } = {};

    let assigneeChanged = false;
    if (typeof body.assignedTo === "string") {
      const nextAssignedTo = body.assignedTo.trim();
      updates.assignedTo = nextAssignedTo;
      assigneeChanged =
        Boolean(nextAssignedTo) && nextAssignedTo !== existing.assignedTo;
    }

    if (typeof body.status === "string") {
      const candidate = body.status.trim() as TicketStatus;
      if (!ALLOWED_STATUSES.includes(candidate)) {
        return NextResponse.json(
          { error: "Invalid status value." },
          { status: 400 }
        );
      }
      updates.status = candidate;

      if (candidate === "Resolved" && !existing.resolvedBy) {
        updates.resolvedBy = `${user.name} (${user.email})`;
        updates.resolvedAt = formatIstTimestamp();
      }
    }

    if (updates.assignedTo === undefined && updates.status === undefined) {
      return NextResponse.json(
        { error: "No valid fields provided to update." },
        { status: 400 }
      );
    }

    const ticket = await updateTicketAssignmentOrStatus(rowNumber, updates);

    let assignmentEmailSent: boolean | null = null;
    let assignmentEmailStatus: string | null = null;

    if (assigneeChanged && updates.assignedTo) {
      const recipient = resolveAssigneeRecipient(updates.assignedTo);
      if (recipient) {
        const emailResult = await sendAssignmentEmail({
          ticket,
          assigneeName: recipient.name,
          assigneeEmail: recipient.email,
          assignedByName: user.name,
          assignedByEmail: user.email,
        });
        assignmentEmailSent = emailResult.ok;
        assignmentEmailStatus = emailResult.statusText;
      }
    }

    return NextResponse.json({
      ticket,
      assignmentEmailSent,
      assignmentEmailStatus,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update ticket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
