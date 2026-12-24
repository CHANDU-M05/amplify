export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getCsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)amplify_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const csrfHeaders: Record<string, string> = {};
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) {
      csrfHeaders["X-CSRF-Token"] = csrf;
    }
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...csrfHeaders,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      if (body?.detail) {
        message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore JSON parse errors
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Requirement Gathering",
  "Interested",
  "Proposal / Discussion",
  "Converted",
  "Not Interested",
  "On Hold",
] as const;

export const ACTIVITY_TYPES = [
  "Phone call",
  "Meeting",
  "Email",
  "Message",
  "Requirement update",
  "Service discussion",
  "Follow-up",
  "Internal personal note",
] as const;

export const FOLLOW_UP_CATEGORIES = [
  "Initial contact",
  "Requirement clarification",
  "Service discussion",
  "Proposal follow-up",
  "Meeting confirmation",
  "Pending response",
  "Existing client check-in",
] as const;

export const PRIORITIES = ["Low", "Medium", "High"] as const;

export interface AuthStatus {
  authenticated: boolean;
  user: string;
}

export interface ServiceCatalogItem {
  name: string;
  description: string;
}

export interface AppSettings {
  timezone: string;
  service_catalog: ServiceCatalogItem[];
  preferences: Record<string, unknown>;
}

export interface DuplicateMatch {
  id: string;
  name: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  is_archived: boolean;
  matched_on: string[];
}

export interface Contact {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  phone_normalized: string | null;
  business_name: string | null;
  business_category: string | null;
  enquiry_source: string | null;
  service_interest: string[];
  status: string;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  last_interaction_at: string | null;
  duplicate_warnings: DuplicateMatch[];
}

export interface ContactCreatePayload {
  name: string;
  phone?: string | null;
  business_name?: string | null;
  email?: string | null;
  service_interest?: string[];
  status?: string;
  business_category?: string | null;
  enquiry_source?: string | null;
  notes?: string | null;
}

export interface ContactListResponse {
  items: Contact[];
  total: number;
}

export interface Interaction {
  id: string;
  contact_id: string;
  contact_name: string;
  contact_business_name: string | null;
  activity_type: string;
  summary: string;
  outcome: string | null;
  next_action: string | null;
  occurred_at: string;
  created_at: string;
}

export interface InteractionCreatePayload {
  contact_id: string;
  activity_type: string;
  summary: string;
  outcome?: string | null;
  next_action?: string | null;
  occurred_at?: string | null;
}

export interface InteractionListResponse {
  items: Interaction[];
  total: number;
}

export interface FollowUp {
  id: string;
  contact_id: string;
  contact_name: string;
  contact_business_name: string | null;
  contact_is_archived: boolean;
  title: string;
  category: string;
  reason: string | null;
  due_date: string;
  due_at: string | null;
  priority: string;
  status: string;
  outcome: string | null;
  completed_at: string | null;
  completed_interaction_id: string | null;
  due_bucket: "overdue" | "today" | "upcoming" | null;
  created_at: string;
  updated_at: string;
}

export interface FollowUpCreatePayload {
  contact_id: string;
  title: string;
  category?: string;
  reason?: string | null;
  due_date?: string | null;
  due_at?: string | null;
  priority?: string;
}

export interface FollowUpListResponse {
  items: FollowUp[];
  total: number;
}

export interface TaskItem {
  id: string;
  contact_id: string | null;
  contact_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  due_at: string | null;
  priority: string;
  status: string;
  due_bucket: "overdue" | "today" | "upcoming" | "none" | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCreatePayload {
  contact_id?: string | null;
  title: string;
  description?: string | null;
  due_date?: string | null;
  due_at?: string | null;
  priority?: string;
}

export interface TaskListResponse {
  items: TaskItem[];
  total: number;
}

export interface RecentContactSummary {
  id: string;
  name: string;
  business_name: string | null;
  status: string;
  last_interaction_at: string;
}

export interface TodayDashboard {
  timezone: string;
  today_date: string;
  overdue_follow_ups: FollowUp[];
  today_follow_ups: FollowUp[];
  upcoming_follow_ups: FollowUp[];
  overdue_tasks: TaskItem[];
  today_tasks: TaskItem[];
  other_pending_tasks: TaskItem[];
  recent_contacts: RecentContactSummary[];
  counts: {
    overdue_follow_ups: number;
    today_follow_ups: number;
    upcoming_follow_ups: number;
    overdue_tasks: number;
    today_tasks: number;
    pending_tasks_total: number;
  };
}

export interface SuggestedTaskItem {
  title: string;
  description?: string | null;
  priority: "Low" | "Medium" | "High";
}

export interface AIRecord {
  id: string;
  contact_id: string | null;
  record_type: string;
  input_notes: string;
  generated_content: string | null;
  structured_metadata: Record<string, unknown>;
  approval_status: "pending" | "approved" | "edited" | "rejected";
  created_at: string;
  updated_at: string;
}

function toQueryString(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const authApi = {
  me: () => apiFetch<AuthStatus>("/auth/me"),
  login: (password: string) =>
    apiFetch<AuthStatus>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () => apiFetch<{ authenticated: boolean }>("/auth/logout", { method: "POST" }),
};

export const settingsApi = {
  get: () => apiFetch<AppSettings>("/settings"),
  update: (payload: AppSettings) =>
    apiFetch<AppSettings>("/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};

export const contactsApi = {
  list: (params: { q?: string; status?: string; archived?: "active" | "archived" | "all"; service_interest?: string } = {}) =>
    apiFetch<ContactListResponse>(`/contacts${toQueryString(params)}`),
  get: (id: string) => apiFetch<Contact>(`/contacts/${id}`),
  create: (payload: ContactCreatePayload) =>
    apiFetch<Contact>("/contacts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<ContactCreatePayload>) =>
    apiFetch<Contact>(`/contacts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  archive: (id: string) => apiFetch<Contact>(`/contacts/${id}/archive`, { method: "POST" }),
  unarchive: (id: string) => apiFetch<Contact>(`/contacts/${id}/unarchive`, { method: "POST" }),
  checkDuplicates: (params: { phone?: string; email?: string; exclude_id?: string }) =>
    apiFetch<DuplicateMatch[]>(`/contacts/duplicates${toQueryString(params)}`),
};

export const interactionsApi = {
  list: (params: { contact_id?: string; activity_type?: string; q?: string } = {}) =>
    apiFetch<InteractionListResponse>(`/interactions${toQueryString(params)}`),
  create: (payload: InteractionCreatePayload) =>
    apiFetch<Interaction>("/interactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<Omit<InteractionCreatePayload, "contact_id">>) =>
    apiFetch<Interaction>(`/interactions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) => apiFetch<void>(`/interactions/${id}`, { method: "DELETE" }),
};

export const followUpsApi = {
  list: (params: { contact_id?: string; status?: string; bucket?: string } = {}) =>
    apiFetch<FollowUpListResponse>(`/follow-ups${toQueryString(params)}`),
  create: (payload: FollowUpCreatePayload) =>
    apiFetch<FollowUp>("/follow-ups", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<Omit<FollowUpCreatePayload, "contact_id">>) =>
    apiFetch<FollowUp>(`/follow-ups/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  complete: (id: string, payload: { outcome?: string | null; next_action?: string | null; activity_type?: string }) =>
    apiFetch<FollowUp>(`/follow-ups/${id}/complete`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancel: (id: string) => apiFetch<FollowUp>(`/follow-ups/${id}/cancel`, { method: "POST" }),
};

export const tasksApi = {
  list: (params: { contact_id?: string; status?: string } = {}) =>
    apiFetch<TaskListResponse>(`/tasks${toQueryString(params)}`),
  create: (payload: TaskCreatePayload) =>
    apiFetch<TaskItem>("/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  complete: (id: string) => apiFetch<TaskItem>(`/tasks/${id}/complete`, { method: "POST" }),
  reopen: (id: string) => apiFetch<TaskItem>(`/tasks/${id}/reopen`, { method: "POST" }),
  remove: (id: string) => apiFetch<void>(`/tasks/${id}`, { method: "DELETE" }),
};

export const dashboardApi = {
  today: () => apiFetch<TodayDashboard>("/dashboard/today"),
};

export const aiApi = {
  extractRequirements: (notes: string, contact_id?: string | null) =>
    apiFetch<AIRecord>("/ai/extract-requirements", {
      method: "POST",
      body: JSON.stringify({ notes, contact_id: contact_id || null }),
    }),
  summarize: (notes: string, contact_id?: string | null) =>
    apiFetch<AIRecord>("/ai/summarize", {
      method: "POST",
      body: JSON.stringify({ notes, contact_id: contact_id || null }),
    }),
  draft: (payload: {
    notes: string;
    contact_id?: string | null;
    channel: "email" | "whatsapp";
    draft_type: string;
  }) =>
    apiFetch<AIRecord>("/ai/draft", {
      method: "POST",
      body: JSON.stringify({ ...payload, contact_id: payload.contact_id || null }),
    }),
  recommend: (contact_id: string, notes = "") =>
    apiFetch<AIRecord>("/ai/recommend", {
      method: "POST",
      body: JSON.stringify({ contact_id, notes }),
    }),
  extractTasks: (notes: string, contact_id?: string | null) =>
    apiFetch<AIRecord>("/ai/extract-tasks", {
      method: "POST",
      body: JSON.stringify({ notes, contact_id: contact_id || null }),
    }),
  records: (params: { contact_id?: string; record_type?: string } = {}) =>
    apiFetch<AIRecord[]>(`/ai/records${toQueryString(params)}`),
  updateRecord: (
    id: string,
    payload: { generated_content?: string; approval_status?: "pending" | "approved" | "edited" | "rejected" }
  ) =>
    apiFetch<AIRecord>(`/ai/records/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  approveTasks: (id: string, tasks: SuggestedTaskItem[], contact_id?: string | null) =>
    apiFetch<TaskItem[]>(`/ai/records/${id}/approve-tasks`, {
      method: "POST",
      body: JSON.stringify({ tasks, contact_id: contact_id || null }),
    }),
  saveToContact: (id: string, contact_id: string, content?: string) =>
    apiFetch<AIRecord>(`/ai/records/${id}/save-to-contact`, {
      method: "POST",
      body: JSON.stringify({ contact_id, content }),
    }),
};

export interface BackupItem {
  filename: string;
  size_bytes: number;
  created_at: string;
}

export const backupApi = {
  list: () => apiFetch<{ backups: BackupItem[] }>("/backup"),
  create: () => apiFetch<BackupItem>("/backup", { method: "POST" }),
};

export async function downloadExportFile(path: string, fallbackFilename: string): Promise<void> {
  const res = await fetch(`/api${path}`, { credentials: "include" });
  if (!res.ok) {
    throw new ApiError(res.status, `Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition");
  const match = disposition?.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
