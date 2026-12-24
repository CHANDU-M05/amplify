import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  Contact,
  contactsApi,
  FOLLOW_UP_CATEGORIES,
  FollowUp,
  followUpsApi,
  PRIORITIES,
} from "../lib/api";

interface ScheduleFollowUpModalProps {
  open: boolean;
  defaultContactId?: string;
  onClose: () => void;
  onCreated: (followUp: FollowUp) => void;
}

export function ScheduleFollowUpModal({
  open,
  defaultContactId,
  onClose,
  onCreated,
}: ScheduleFollowUpModalProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactId, setContactId] = useState(defaultContactId ?? "");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("Initial contact");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<string>("Medium");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (defaultContactId) {
      setContactId(defaultContactId);
      return;
    }
    contactsApi
      .list({ archived: "active" })
      .then((res) => {
        setContacts(res.items);
        if (!contactId && res.items.length > 0) {
          setContactId(res.items[0].id);
        }
      })
      .catch(() => setContacts([]));
  }, [open, defaultContactId, contactId]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!contactId || !title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const created = await followUpsApi.create({
        contact_id: contactId,
        title,
        category,
        due_date: dueDate,
        priority,
        reason: reason || null,
      });
      setTitle("");
      setReason("");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule follow-up.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 backdrop-blur-[2px] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E4DD] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <h2 className="font-serif-display text-xl font-medium text-[#1A1918]">Schedule Follow-up</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6963] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!defaultContactId && (
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Contact *</label>
              <select
                required
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              >
                {contacts.length === 0 && <option value="">No active contacts</option>}
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.business_name ? `(${c.business_name})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Title *</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Check proposal feedback"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
            >
              {FOLLOW_UP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Reason / Context</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional context for this follow-up..."
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
            />
          </div>

          {error && (
            <div className="text-xs text-[#B43C2E] bg-[#FDF2F0] border border-[#F3D0CA] rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#5C5A55] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !contactId || !title.trim()}
              className="px-4 py-2 text-sm font-medium bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white rounded-xl cursor-pointer"
            >
              {saving ? "Scheduling..." : "Schedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
