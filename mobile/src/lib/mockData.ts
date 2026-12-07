import type { AppNotification, LeadRecord, TeamMember } from "@/types";

export const demoLeads: LeadRecord[] = [
  { id: "lead-1", name: "Müller Immobilien", status: "new", type: "Anfrage", createdAt: "2026-12-04T09:15:00.000Z" },
  { id: "lead-2", name: "Hafner GmbH", status: "contacted", type: "Ausschreibung", createdAt: "2026-12-03T10:00:00.000Z" },
  { id: "lead-3", name: "Schneider & Partner", status: "successful", type: "Verkauf", createdAt: "2026-12-02T14:20:00.000Z" },
  { id: "lead-4", name: "Koch Beratung", status: "unsuccessful", type: "Rückfrage", createdAt: "2026-12-01T12:40:00.000Z" },
];

export const demoNotifications: AppNotification[] = [
  { id: "note-1", title: "Neue Anfrage", message: "Müller Immobilien hat eine neue Anfrage im Kanal eingebracht.", type: "info", createdAt: "2026-12-04T08:30:00.000Z", isRead: false },
  { id: "note-2", title: "Follow-up geplant", message: "Bitte den nächsten Kontakt für Hafner GmbH bestätigen.", type: "warning", createdAt: "2026-12-03T16:25:00.000Z" },
  { id: "note-3", title: "Erfolg gemeldet", message: "Schneider & Partner hat die Umsetzung bestätigt.", type: "success", createdAt: "2026-12-02T11:00:00.000Z" },
];

export const demoTeamMembers: TeamMember[] = [
  { id: "member-1", name: "Lena Fischer", role: "Owner", status: "Aktiv" },
  { id: "member-2", name: "Daniel Meier", role: "Admin", status: "Aktiv" },
  { id: "member-3", name: "Sara Keller", role: "Member", status: "Ausstehend" },
];
