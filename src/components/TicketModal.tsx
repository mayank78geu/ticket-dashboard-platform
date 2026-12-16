"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import type { TeamUser, Ticket, TicketStatus } from "@/types/ticket";

interface TicketModalProps {
  ticket: Ticket | null;
  teammates: TeamUser[];
  currentUser: TeamUser;
  onClose: () => void;
  onTicketUpdated: (updated: Ticket) => void;
}

const STATUS_OPTIONS: TicketStatus[] = ["Open", "In Progress", "Resolved"];

export function TicketModal({
  ticket,
  teammates,
  currentUser,
  onClose,
  onTicketUpdated,
}: TicketModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [assignedTo, setAssignedTo] = useState<string>(
    ticket?.assignedTo ?? ""
  );
  const [status, setStatus] = useState<TicketStatus>(ticket?.status ?? "Open");
  const [resolutionMessage, setResolutionMessage] = useState<string>(
    ticket?.resolutionMessage ?? ""
  );
  const [confirmingSend, setConfirmingSend] = useState<boolean>(false);

  const [savingMeta, setSavingMeta] = useState<boolean>(false);
  const [resolving, setResolving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // Open/close native <dialog> via showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (ticket) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [ticket]);

  // Progressive enhancement fallback for light-dismiss when closedBy is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  async function handleMetaSave(
    nextAssignedTo: string,
    nextStatus: TicketStatus
  ) {
    if (!ticket) return;
    const previousTicket = ticket;
    const optimisticTicket: Ticket = {
      ...ticket,
      assignedTo: nextAssignedTo,
      status: nextStatus,
    };

    // Instant optimistic update in dashboard & modal
    onTicketUpdated(optimisticTicket);
    setSavingMeta(true);
    setFeedback({
      type: "success",
      text: "Saving changes...",
    });

    try {
      const res = await fetch(`/api/tickets/${ticket.rowNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignedTo: nextAssignedTo,
          status: nextStatus,
        }),
      });
      const data = (await res.json()) as {
        ticket?: Ticket;
        assignmentEmailSent?: boolean | null;
        assignmentEmailStatus?: string | null;
        error?: string;
      };
      if (!res.ok || !data.ticket) {
        onTicketUpdated(previousTicket);
        setAssignedTo(previousTicket.assignedTo);
        setStatus(previousTicket.status);
        setFeedback({
          type: "error",
          text: data.error || "Failed to update ticket.",
        });
        return;
      }
      onTicketUpdated(data.ticket);
      if (data.assignmentEmailSent === true) {
        setFeedback({
          type: "success",
          text: `Assigned to ${nextAssignedTo} and notification email sent.`,
        });
      } else if (data.assignmentEmailSent === false) {
        setFeedback({
          type: "warning",
          text: `Assignment saved, but notification email failed (${data.assignmentEmailStatus || "unknown error"}).`,
        });
      } else {
        setFeedback({
          type: "success",
          text: "Assignment / status updated in Google Sheet.",
        });
      }
    } catch {
      onTicketUpdated(previousTicket);
      setAssignedTo(previousTicket.assignedTo);
      setStatus(previousTicket.status);
      setFeedback({
        type: "error",
        text: "Network error while updating ticket.",
      });
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleResolveAndSend() {
    if (!ticket) return;
    const trimmed = resolutionMessage.trim();
    if (!trimmed) {
      setFeedback({
        type: "error",
        text: "Please enter a resolution message before sending.",
      });
      setConfirmingSend(false);
      return;
    }

    setResolving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tickets/${ticket.rowNumber}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolutionMessage: trimmed,
          markResolved: true,
        }),
      });

      const data = (await res.json()) as {
        ticket?: Ticket;
        emailSent?: boolean;
        emailStatus?: string;
        error?: string;
      };

      if (!res.ok || !data.ticket) {
        setFeedback({
          type: "error",
          text: data.error || "Failed to resolve ticket.",
        });
        return;
      }

      onTicketUpdated(data.ticket);
      setConfirmingSend(false);

      if (data.emailSent) {
        setFeedback({
          type: "success",
          text: `Email sent to ${ticket.email} and ticket marked Resolved.`,
        });
      } else {
        setFeedback({
          type: "warning",
          text: `Sheet updated, but email failed (${data.emailStatus}).`,
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while sending resolution email.",
      });
    } finally {
      setResolving(false);
    }
  }

  const whatsappDigits = ticket?.phone.replace(/\D/g, "") || "";
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits}`
    : null;

  const assigneeOptions = teammates.map((t) => `${t.name} (${t.email})`);
  if (assignedTo && !assigneeOptions.includes(assignedTo)) {
    assigneeOptions.unshift(assignedTo);
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      className="m-auto w-[min(96vw,760px)] max-h-[90dvh] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl overflow-hidden"
    >
      {ticket ? (
        <div className="flex flex-col max-h-[90dvh]">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-4 sm:px-6 py-4 bg-[#3A57A8] text-white shrink-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#DDE02A]">
                <span>{ticket.ticketId || `Row #${ticket.rowNumber}`}</span>
                <span aria-hidden="true">&bull;</span>
                <span className="truncate">{ticket.timestamp || "No timestamp"}</span>
              </div>
              <h1 id={titleId} className="text-lg font-bold mt-0.5 break-words">
                {ticket.fullName || "Unnamed Intern"}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close ticket details"
              className="min-w-11 min-h-11 shrink-0 flex items-center justify-center rounded-lg text-blue-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-1 bg-[#DDE02A] shrink-0" />

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6">
            {/* Intern metadata grid */}
            <section aria-label="Intern Details" className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Verified Email
                </span>
                <a
                  href={`mailto:${ticket.email}`}
                  className="text-[#3A57A8] font-medium hover:underline inline-flex items-center gap-1 break-all"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{ticket.email || "—"}</span>
                </a>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Registered Email
                </span>
                {ticket.registeredEmail ? (
                  <a
                    href={`mailto:${ticket.registeredEmail}`}
                    className="text-[#3A57A8] font-medium hover:underline inline-flex items-center gap-1 break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ticket.registeredEmail}</span>
                  </a>
                ) : (
                  <span className="text-slate-700">—</span>
                )}
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Full Name
                </span>
                <span className="font-medium text-slate-900">
                  {ticket.fullName || "—"}
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Intern ID
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {ticket.internId || "Not allotted"}
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  WhatsApp Phone
                </span>
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 font-medium hover:underline inline-flex items-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ticket.phone}</span>
                  </a>
                ) : (
                  <span className="text-slate-700">{ticket.phone || "—"}</span>
                )}
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Domain &amp; Category
                </span>
                <span className="text-slate-900 font-medium">
                  {ticket.domain || "—"} &bull; {ticket.queryCategory || "—"}
                </span>
              </div>
              {ticket.supportingLink ? (
                <div className="sm:col-span-2 pt-1 border-t border-slate-200">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                    Supporting Link / Screenshot
                  </span>
                  <a
                    href={ticket.supportingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#3A57A8] font-medium hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ticket.supportingLink}</span>
                  </a>
                </div>
              ) : null}
            </section>

            {/* Query Text */}
            <section aria-label="Intern Query">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Intern Query</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                {ticket.queryText || "No query description provided."}
              </div>
            </section>

            {/* Assignment & Status Controls */}
            <section aria-label="Triage Controls" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="modal-assign-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Assigned To
                </label>
                <div className="flex gap-2">
                  <select
                    id="modal-assign-select"
                    value={assignedTo}
                    disabled={savingMeta}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAssignedTo(next);
                      void handleMetaSave(next, status);
                    }}
                    className="flex-1 min-w-0 min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                  >
                    <option value="">Unassigned</option>
                    {assigneeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingMeta}
                    onClick={() => {
                      const me = `${currentUser.name} (${currentUser.email})`;
                      setAssignedTo(me);
                      void handleMetaSave(me, status);
                    }}
                    title="Assign to me"
                    className="min-h-11 px-3 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Me</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-status-select"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Ticket Status
                </label>
                <select
                  id="modal-status-select"
                  value={status}
                  disabled={savingMeta}
                  onChange={(e) => {
                    const next = e.target.value as TicketStatus;
                    setStatus(next);
                    void handleMetaSave(assignedTo, next);
                  }}
                  className="w-full min-h-11 px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Audit Trail if already resolved */}
            {ticket.resolvedBy || ticket.resolvedAt || ticket.emailStatus ? (
              <section
                aria-label="Resolution Audit Trail"
                className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-sm space-y-1.5"
              >
                <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Resolution Audit</span>
                </div>
                <div className="text-emerald-950">
                  <strong>Resolved By:</strong> {ticket.resolvedBy || "—"}
                </div>
                <div className="text-emerald-950">
                  <strong>Resolved At:</strong> {ticket.resolvedAt || "—"}
                </div>
                <div className="text-emerald-950">
                  <strong>Email Status:</strong>{" "}
                  <span
                    className={
                      ticket.emailStatus.startsWith("Failed")
                        ? "text-red-700 font-semibold"
                        : "text-emerald-800 font-semibold"
                    }
                  >
                    {ticket.emailStatus || "—"}
                  </span>
                </div>
              </section>
            ) : null}

            {/* Resolution Message & Send Email */}
            <section aria-label="Send Resolution">
              <label
                htmlFor="resolution-message"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Resolution Message (sent via TBI-GEU Email)
              </label>
              <textarea
                id="resolution-message"
                rows={5}
                value={resolutionMessage}
                onChange={(e) => {
                  setResolutionMessage(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Write a clear, helpful resolution for the intern..."
                className="w-full p-3.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8]"
              />

              {/* Live status feedback */}
              <div role="status" aria-live="polite" className="mt-3">
                {feedback ? (
                  <div
                    className={`flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm border ${
                      feedback.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : feedback.type === "warning"
                          ? "bg-amber-50 border-amber-200 text-amber-900"
                          : "bg-red-50 border-red-200 text-red-800"
                    }`}
                  >
                    {feedback.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                ) : null}
              </div>

              {/* Action bar with confirmation */}
              <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                {!confirmingSend ? (
                  <button
                    type="button"
                    disabled={resolving}
                    onClick={() => {
                      if (!resolutionMessage.trim()) {
                        setFeedback({
                          type: "error",
                          text: "Please write a resolution message first.",
                        });
                        return;
                      }
                      setConfirmingSend(true);
                    }}
                    className="min-h-12 px-5 py-2.5 bg-[#3A57A8] hover:bg-[#2f488d] disabled:opacity-60 text-white font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {ticket.status === "Resolved"
                        ? "Re-send Email & Update Resolution"
                        : "Send Email & Mark Resolved"}
                    </span>
                  </button>
                ) : (
                  <div className="w-full sm:w-auto flex flex-wrap items-center justify-end gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="w-full sm:w-auto text-xs font-medium text-slate-700 sm:mr-1 break-all">
                      Send email to <strong>{ticket.email}</strong>?
                    </span>
                    <button
                      type="button"
                      disabled={resolving}
                      onClick={() => setConfirmingSend(false)}
                      className="flex-1 sm:flex-initial min-h-10 px-3.5 py-1.5 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={resolving}
                      onClick={() => void handleResolveAndSend()}
                      className="flex-1 sm:flex-initial min-h-10 px-4 py-1.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{resolving ? "Sending..." : "Confirm & Send"}</span>
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
