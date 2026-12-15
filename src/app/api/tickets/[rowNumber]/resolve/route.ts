import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { sendResolutionEmail } from "@/lib/email";
import {
  formatIstTimestamp,
  getTicketByRow,
  recordTicketResolution,
} from "@/lib/sheets";

export async function POST(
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
      resolutionMessage?: unknown;
      markResolved?: unknown;
    };

    const resolutionMessage =
      typeof body.resolutionMessage === "string"
        ? body.resolutionMessage.trim()
        : "";
    if (!resolutionMessage) {
      return NextResponse.json(
        { error: "Resolution message is required." },
        { status: 400 }
      );
    }

    const markResolved = body.markResolved !== false;
    const ticket = await getTicketByRow(rowNumber);
    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    const emailResult = await sendResolutionEmail({
      ticket,
      resolutionMessage,
      resolvedByName: user.name,
    });

    const resolvedBy = `${user.name} (${user.email})`;
    const resolvedAt = formatIstTimestamp();

    const updatedTicket = await recordTicketResolution(rowNumber, {
      resolutionMessage,
      resolvedBy,
      resolvedAt,
      emailStatus: emailResult.statusText,
      markResolved,
    });

    return NextResponse.json({
      ticket: updatedTicket,
      emailSent: emailResult.ok,
      emailStatus: emailResult.statusText,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to resolve ticket.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
