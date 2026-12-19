import { google, type sheets_v4 } from "googleapis";
import type { Ticket, TicketStatus } from "@/types/ticket";

const SHEET_TAB = process.env.GOOGLE_SHEET_TAB?.trim() || "Form Responses 1";

const TICKET_HEADERS = [
  "Ticket ID",
  "Assigned To",
  "Status",
  "Resolution Message",
  "Resolved By",
  "Resolved At",
  "Email Status",
] as const;

function getSpreadsheetId(): string {
  const id = process.env.GOOGLE_SPREADSHEET_ID?.trim();
  if (!id) {
    throw new Error("GOOGLE_SPREADSHEET_ID environment variable is not set.");
  }
  return id;
}

function getPrivateKey(): string {
  const raw = process.env.GOOGLE_PRIVATE_KEY;
  if (!raw) {
    throw new Error("GOOGLE_PRIVATE_KEY environment variable is not set.");
  }
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  key = key.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  if (key.includes("YOUR_PRIVATE_KEY_HERE") || key.length < 200) {
    throw new Error(
      "GOOGLE_PRIVATE_KEY in .env.local appears to be a placeholder or truncated. Paste the full private_key value from your Service Account JSON file."
    );
  }
  return key;
}

function getSheetsClient(): sheets_v4.Sheets {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  if (!clientEmail) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_EMAIL environment variable is not set."
    );
  }

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: getPrivateKey(),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return google.sheets({ version: "v4", auth });
}

function sheetRange(a1Range: string): string {
  const escaped = SHEET_TAB.replace(/'/g, "''");
  return `'${escaped}'!${a1Range}`;
}

function normalizeStatus(raw: string | undefined): TicketStatus {
  const val = (raw || "").trim().toLowerCase();
  if (val === "in progress") return "In Progress";
  if (val === "resolved") return "Resolved";
  return "Open";
}

function parseTicketNumber(ticketId: string): number {
  const match = ticketId.match(/TBI-Q-(\d+)/i);
  return match ? parseInt(match[1], 10) : 0;
}

function formatTicketId(num: number): string {
  return `TBI-Q-${String(num).padStart(4, "0")}`;
}

interface ColumnMap {
  timestamp: number;
  email: number;
  fullName: number;
  registeredEmail: number;
  internId: number;
  phone: number;
  domain: number;
  queryCategory: number;
  queryText: number;
  supportingLink: number;
}

function buildColumnMap(headerRow: string[]): ColumnMap {
  const findIdx = (pattern: RegExp, fallback: number): number => {
    const idx = headerRow.findIndex((h) => pattern.test((h ?? "").trim()));
    return idx >= 0 && idx < 9 ? idx : fallback;
  };

  return {
    timestamp: findIdx(/^timestamp$/i, 0),
    email: findIdx(/^email\s*address$/i, 1),
    fullName: findIdx(/full\s*name/i, 2),
    registeredEmail: findIdx(/registered\s*email/i, -1),
    internId: findIdx(/intern\s*id/i, 4),
    phone: findIdx(/phone|whatsapp/i, 5),
    domain: findIdx(/^domain$/i, 6),
    queryCategory: findIdx(/category/i, 7),
    queryText: findIdx(/describe|open\s*question/i, 8),
    supportingLink: findIdx(/screenshot|supporting|document\s*link/i, -1),
  };
}

function isPlaceholderTicketId(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    !normalized ||
    normalized === "na" ||
    normalized === "n/a" ||
    normalized === "none" ||
    normalized === "nil" ||
    normalized === "-" ||
    normalized === "--"
  );
}

function rowToTicket(
  row: string[],
  rowNumber: number,
  colMap: ColumnMap
): Ticket {
  const cell = (idx: number) =>
    idx >= 0 ? (row[idx] ?? "").toString().trim() : "";

  const primaryEmail = cell(colMap.email);
  const regEmail = cell(colMap.registeredEmail);

  return {
    rowNumber,
    timestamp: cell(colMap.timestamp),
    email: primaryEmail || regEmail,
    registeredEmail: regEmail,
    fullName: cell(colMap.fullName),
    internId: cell(colMap.internId),
    phone: cell(colMap.phone),
    domain: cell(colMap.domain),
    queryCategory: cell(colMap.queryCategory),
    queryText: cell(colMap.queryText),
    supportingLink: cell(colMap.supportingLink),
    ticketId: cell(9),
    assignedTo: cell(10),
    status: normalizeStatus(cell(11)),
    resolutionMessage: cell(12),
    resolvedBy: cell(13),
    resolvedAt: cell(14),
    emailStatus: cell(15),
  };
}

export async function syncAndListTickets(): Promise<Ticket[]> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: sheetRange("A1:P"),
  });

  const rows = (res.data.values as string[][] | undefined) ?? [];
  const headerRow = rows[0] ?? [];
  const colMap = buildColumnMap(headerRow);
  const pendingUpdates: sheets_v4.Schema$ValueRange[] = [];

  // Ensure J1:P1 headers exist
  const needsHeaders = TICKET_HEADERS.some(
    (expected, i) => (headerRow[9 + i] ?? "").trim() !== expected
  );
  if (needsHeaders) {
    pendingUpdates.push({
      range: sheetRange("J1:P1"),
      values: [[...TICKET_HEADERS]],
    });
  }

  // Determine highest existing sequential ticket number
  let maxTicketNum = 0;
  for (let i = 1; i < rows.length; i++) {
    const existingId = (rows[i]?.[9] ?? "").trim();
    if (existingId) {
      const n = parseTicketNumber(existingId);
      if (n > maxTicketNum) maxTicketNum = n;
    }
  }

  const tickets: Ticket[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const timestamp = (row[0] ?? "").trim();
    const email = (row[1] ?? "").trim();
    // Skip completely empty trailing rows
    if (!timestamp && !email) continue;

    const rowNumber = i + 1; // 1-indexed in Sheets
    let ticketId = (row[9] ?? "").trim();
    const rawStatus = (row[11] ?? "").trim();

    let rowChanged = false;
    if (isPlaceholderTicketId(ticketId)) {
      maxTicketNum += 1;
      ticketId = formatTicketId(maxTicketNum);
      row[9] = ticketId;
      rowChanged = true;
    }

    let status = rawStatus;
    if (!status) {
      status = "Open";
      row[11] = status;
      rowChanged = true;
    }

    if (rowChanged) {
      pendingUpdates.push({
        range: sheetRange(`J${rowNumber}`),
        values: [[ticketId]],
      });
      pendingUpdates.push({
        range: sheetRange(`L${rowNumber}`),
        values: [[status]],
      });
    }

    tickets.push(rowToTicket(row, rowNumber, colMap));
  }

  if (pendingUpdates.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: "USER_ENTERED",
        data: pendingUpdates,
      },
    });
  }

  return tickets;
}

export async function getTicketByRow(rowNumber: number): Promise<Ticket | null> {
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    return null;
  }
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: [sheetRange("A1:P1"), sheetRange(`A${rowNumber}:P${rowNumber}`)],
  });

  const valueRanges = res.data.valueRanges ?? [];
  const headerRow = (valueRanges[0]?.values?.[0] as string[] | undefined) ?? [];
  const row = (valueRanges[1]?.values?.[0] as string[] | undefined) ?? [];
  if (!row.length || (!(row[0] ?? "").trim() && !(row[1] ?? "").trim())) {
    return null;
  }

  return rowToTicket(row, rowNumber, buildColumnMap(headerRow));
}

export async function updateTicketAssignmentOrStatus(
  rowNumber: number,
  updates: {
    assignedTo?: string;
    status?: TicketStatus;
    resolvedBy?: string;
    resolvedAt?: string;
  }
): Promise<Ticket> {
  const existing = await getTicketByRow(rowNumber);
  if (!existing) {
    throw new Error(`Ticket row ${rowNumber} not found.`);
  }

  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const data: sheets_v4.Schema$ValueRange[] = [];

  if (updates.assignedTo !== undefined) {
    data.push({
      range: sheetRange(`K${rowNumber}`),
      values: [[updates.assignedTo]],
    });
  }

  if (updates.status !== undefined) {
    data.push({
      range: sheetRange(`L${rowNumber}`),
      values: [[updates.status]],
    });
  }

  if (updates.resolvedBy !== undefined) {
    data.push({
      range: sheetRange(`N${rowNumber}`),
      values: [[updates.resolvedBy]],
    });
  }

  if (updates.resolvedAt !== undefined) {
    data.push({
      range: sheetRange(`O${rowNumber}`),
      values: [[updates.resolvedAt]],
    });
  }

  if (data.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: "USER_ENTERED",
        data,
      },
    });
  }

  return {
    ...existing,
    ...(updates.assignedTo !== undefined
      ? { assignedTo: updates.assignedTo }
      : {}),
    ...(updates.status !== undefined ? { status: updates.status } : {}),
    ...(updates.resolvedBy !== undefined
      ? { resolvedBy: updates.resolvedBy }
      : {}),
    ...(updates.resolvedAt !== undefined
      ? { resolvedAt: updates.resolvedAt }
      : {}),
  };
}

export async function recordTicketResolution(
  rowNumber: number,
  payload: {
    resolutionMessage: string;
    resolvedBy: string;
    resolvedAt: string;
    emailStatus: string;
    markResolved: boolean;
  }
): Promise<Ticket> {
  const existing = await getTicketByRow(rowNumber);
  if (!existing) {
    throw new Error(`Ticket row ${rowNumber} not found.`);
  }

  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const data: sheets_v4.Schema$ValueRange[] = [
    {
      range: sheetRange(`M${rowNumber}:P${rowNumber}`),
      values: [
        [
          payload.resolutionMessage,
          payload.resolvedBy,
          payload.resolvedAt,
          payload.emailStatus,
        ],
      ],
    },
  ];

  if (payload.markResolved) {
    data.push({
      range: sheetRange(`L${rowNumber}`),
      values: [["Resolved"]],
    });
  }

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data,
    },
  });

  return {
    ...existing,
    resolutionMessage: payload.resolutionMessage,
    resolvedBy: payload.resolvedBy,
    resolvedAt: payload.resolvedAt,
    emailStatus: payload.emailStatus,
    status: payload.markResolved ? "Resolved" : existing.status,
  };
}

export function formatIstTimestamp(date = new Date()): string {
  const ist = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
  return `${ist} IST (${date.toISOString()})`;
}
