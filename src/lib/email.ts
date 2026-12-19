import type { Ticket } from "@/types/ticket";

const EMAIL_API_URL = "https://www.tbigeu.tech/api/email/external-send";
const HEADER_IMAGE_URL =
  "https://res.cloudinary.com/digsj1zos/image/upload/v1795331167/Email_Header_2x.png";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMultilineHtml(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, "<br />");
}

export function buildResolutionEmailHtml(params: {
  ticket: Ticket;
  resolutionMessage: string;
  resolvedByName: string;
}): string {
  const { ticket, resolutionMessage, resolvedByName } = params;
  const safeName = escapeHtml(ticket.fullName || "Intern");
  const safeTicketId = escapeHtml(ticket.ticketId || `ROW-${ticket.rowNumber}`);
  const safeCategory = escapeHtml(ticket.queryCategory || "General Query");
  const safeDomain = escapeHtml(ticket.domain || "Winter Internship");
  const safeInternId = escapeHtml(ticket.internId || "Not allotted");
  const safeQuery = formatMultilineHtml(ticket.queryText || "");
  const safeResolution = formatMultilineHtml(resolutionMessage);
  const safeResolver = escapeHtml(resolvedByName);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Re: [${safeTicketId}] ${safeCategory}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6fb;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#3A57A8;padding:0;text-align:center;">
              <img src="${HEADER_IMAGE_URL}" alt="TBI-GEU Winter Internship Program 2026" style="display:block;width:100%;max-width:620px;height:auto;" />
            </td>
          </tr>
          <tr>
            <td style="height:4px;background-color:#DDE02A;"></td>
          </tr>
          <tr>
            <td style="padding:28px 28px 20px 28px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">
                Hi <strong>${safeName}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#475569;">
                Thank you for reaching out to the <strong>TBI-GEU Winter Internship Program 2026</strong> support team. Here is the resolution for your query:
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:20px;">
                <tr>
                  <td style="padding:12px 16px;font-size:13px;line-height:1.6;color:#334155;">
                    <strong>Ticket ID:</strong> ${safeTicketId}<br />
                    <strong>Category:</strong> ${safeCategory}<br />
                    <strong>Domain:</strong> ${safeDomain} &nbsp;|&nbsp; <strong>Intern ID:</strong> ${safeInternId}
                  </td>
                </tr>
              </table>

              <div style="margin-bottom:20px;padding:16px 18px;background-color:#eff4ff;border-left:4px solid #3A57A8;border-radius:6px;">
                <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#3A57A8;margin-bottom:8px;">
                  Resolution from TBI-GEU Team (${safeResolver})
                </div>
                <div style="font-size:14px;line-height:1.65;color:#0f172a;">
                  ${safeResolution}
                </div>
              </div>

              <div style="margin-bottom:20px;padding:14px 16px;background-color:#f8fafc;border-left:3px solid #cbd5e1;border-radius:6px;">
                <div style="font-size:12px;font-weight:600;color:#64748b;margin-bottom:6px;">
                  Your Original Query
                </div>
                <div style="font-size:13px;line-height:1.6;color:#475569;">
                  ${safeQuery}
                </div>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                If you need further assistance, please reply to
                <a href="mailto:interntbi@geu.ac.in" style="color:#3A57A8;text-decoration:none;font-weight:600;">interntbi@geu.ac.in</a>
                with your Ticket ID (<strong>${safeTicketId}</strong>).
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;font-size:12px;color:#64748b;text-align:center;">
              Technology Business Incubator (TBI-GEU) &bull; Graphic Era (Deemed to be University)<br />
              Contact: <a href="mailto:interntbi@geu.ac.in" style="color:#3A57A8;text-decoration:none;">interntbi@geu.ac.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildAssignmentEmailHtml(params: {
  ticket: Ticket;
  assigneeName: string;
  assignedByName: string;
  assignedByEmail: string;
}): string {
  const { ticket, assigneeName, assignedByName, assignedByEmail } = params;
  const safeAssignee = escapeHtml(assigneeName || "Teammate");
  const safeAssignedBy = escapeHtml(
    assignedByEmail ? `${assignedByName} (${assignedByEmail})` : assignedByName
  );
  const safeTicketId = escapeHtml(ticket.ticketId || `ROW-${ticket.rowNumber}`);
  const safeInternName = escapeHtml(ticket.fullName || "Intern");
  const safeInternEmail = escapeHtml(ticket.email || "—");
  const safeRegisteredEmail = escapeHtml(ticket.registeredEmail || "");
  const safeInternId = escapeHtml(ticket.internId || "Not allotted");
  const safePhone = escapeHtml(ticket.phone || "—");
  const safeCategory = escapeHtml(ticket.queryCategory || "General Query");
  const safeDomain = escapeHtml(ticket.domain || "Winter Internship");
  const safeQuery = formatMultilineHtml(ticket.queryText || "");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>[${safeTicketId}] Ticket Assigned to You</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6fb;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fb;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#3A57A8;padding:0;text-align:center;">
              <img src="${HEADER_IMAGE_URL}" alt="TBI-GEU Winter Internship Program 2026" style="display:block;width:100%;max-width:620px;height:auto;" />
            </td>
          </tr>
          <tr>
            <td style="height:4px;background-color:#DDE02A;"></td>
          </tr>
          <tr>
            <td style="padding:28px 28px 20px 28px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">
                Hi <strong>${safeAssignee}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#475569;">
                A new intern query ticket has been assigned to you by <strong>${safeAssignedBy}</strong>.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#334155;">
                    <strong>Ticket ID:</strong> ${safeTicketId}<br />
                    <strong>Assigned By:</strong> ${safeAssignedBy}<br />
                    <strong>Intern:</strong> ${safeInternName} (${safeInternEmail})<br />
                    ${safeRegisteredEmail && safeRegisteredEmail !== safeInternEmail ? `<strong>Registered Email:</strong> ${safeRegisteredEmail}<br />` : ""}
                    <strong>Intern ID:</strong> ${safeInternId} &nbsp;|&nbsp; <strong>Phone:</strong> ${safePhone}<br />
                    <strong>Domain &amp; Category:</strong> ${safeDomain} &bull; ${safeCategory}
                  </td>
                </tr>
              </table>

              <div style="margin-bottom:20px;padding:14px 16px;background-color:#eff4ff;border-left:4px solid #3A57A8;border-radius:6px;">
                <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#3A57A8;margin-bottom:6px;">
                  Intern Query
                </div>
                <div style="font-size:13px;line-height:1.6;color:#0f172a;">
                  ${safeQuery}
                </div>
              </div>

              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                Please open the <strong>TBI-GEU Intern Query Portal</strong> to review and resolve this ticket.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;font-size:12px;color:#64748b;text-align:center;">
              Technology Business Incubator (TBI-GEU) &bull; Graphic Era (Deemed to be University)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendAssignmentEmail(params: {
  ticket: Ticket;
  assigneeName: string;
  assigneeEmail: string;
  assignedByName: string;
  assignedByEmail: string;
}): Promise<{ ok: boolean; statusText: string }> {
  const token = process.env.EMAIL_API_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      statusText: "Failed: EMAIL_API_TOKEN is not configured",
    };
  }

  const { ticket, assigneeName, assigneeEmail, assignedByName, assignedByEmail } =
    params;
  if (!assigneeEmail) {
    return {
      ok: false,
      statusText: "Failed: Teammate email address is missing",
    };
  }

  const ticketId = ticket.ticketId || `ROW-${ticket.rowNumber}`;
  const subject = `[${ticketId}] Ticket Assigned to You | TBI-GEU Intern Query Portal`;
  const content = buildAssignmentEmailHtml({
    ticket,
    assigneeName,
    assignedByName,
    assignedByEmail,
  });

  try {
    const response = await fetch(EMAIL_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: assigneeEmail,
        subject,
        content,
        content_type: "html",
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      const reason = errBody.slice(0, 140) || `HTTP ${response.status}`;
      return {
        ok: false,
        statusText: `Failed: ${reason}`,
      };
    }

    return { ok: true, statusText: "Sent" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return {
      ok: false,
      statusText: `Failed: ${msg.slice(0, 140)}`,
    };
  }
}

export async function sendResolutionEmail(params: {
  ticket: Ticket;
  resolutionMessage: string;
  resolvedByName: string;
}): Promise<{ ok: boolean; statusText: string }> {
  const token = process.env.EMAIL_API_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      statusText: "Failed: EMAIL_API_TOKEN is not configured",
    };
  }

  const { ticket, resolutionMessage, resolvedByName } = params;
  if (!ticket.email) {
    return {
      ok: false,
      statusText: "Failed: Intern email address is missing",
    };
  }

  const ticketId = ticket.ticketId || `ROW-${ticket.rowNumber}`;
  const category = ticket.queryCategory || "Intern Query";
  const subject = `Re: [${ticketId}] ${category} | TBI-GEU Winter Internship 2026`;
  const content = buildResolutionEmailHtml({
    ticket,
    resolutionMessage,
    resolvedByName,
  });

  try {
    const response = await fetch(EMAIL_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: ticket.email,
        subject,
        content,
        content_type: "html",
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      const reason = errBody.slice(0, 140) || `HTTP ${response.status}`;
      return {
        ok: false,
        statusText: `Failed: ${reason}`,
      };
    }

    return { ok: true, statusText: "Sent" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return {
      ok: false,
      statusText: `Failed: ${msg.slice(0, 140)}`,
    };
  }
}
