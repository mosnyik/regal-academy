/* Shared by the students page (server), its actions and the admin UI. */
export type StudentStatus = "active" | "invited" | "revoked";

export type CohortStudent = {
  /* users.id once they've signed in; null while their invite is pending. */
  userId: string | null;
  /* Their paid row on the marketing site, where their password lives. */
  applicationId: string | null;
  /* Stable key for lists. */
  key: string;
  name: string;
  email: string;
  status: StudentStatus;
  welcome?: "sent" | "failed" | "pending" | "sending";
  attended: number;
  devices: { id: string; label: string; lastSeen: string }[];
  captureAlerts: { id: string; what: string; when: string }[];
};

export type Limits = { maxDevices: number; classesHeld: number };

export type ActionResult = { ok: true; notice: string; releaseIds?: string[] } | { ok: false; error: string };

export type WelcomeControl = { enabled: boolean; available: boolean };
