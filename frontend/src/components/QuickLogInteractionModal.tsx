import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";
import { ACTIVITY_TYPES, Contact, contactsApi, interactionsApi } from "../lib/api";

interface QuickLogInteractionModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function QuickLogInteractionModal({
  open,
  onClose,
  onCreated,
}: QuickLogInteractionModalProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactId, setContactId] = useState("");
  const [activityType, setActivityType] = useState<string>("Phone call");
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    contactsApi
      .list({ archived: "active" })
      .then((res) => {
        setContacts(res.items);
        if (!contactId && res.items.length > 0) {
          setContactId(res.items[0].id);
        }
      })
      .catch(() => setContacts([]));
  }, [open, contactId]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!contactId || !summary.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await interactionsApi.create({
        contact_id: contactId,
        activity_type: activityType,
        summary,
        outcome: outcome || null,
        next_action: nextAction || null,
      });
      setSummary("");
      setOutcome("");
      setNextAction("");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log interaction.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 backdrop-blur-[2px] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E4DD] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <h2 className="font-serif-display text-xl font-medium text-[#1A1918]">Log Interaction</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6963] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Type</label>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Outcome (optional)</label>
              <input
                type="text"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                placeholder="e.g. Sent deck"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Summary *</label>
            <textarea
              rows={3}
              required
              autoFocus
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="What happened during the call or meeting?"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Next Action (optional)</label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Follow up on Thursday"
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
              disabled={saving || !contactId || !summary.trim()}
              className="px-4 py-2 text-sm font-medium bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white rounded-xl cursor-pointer"
            >
              {saving ? "Saving..." : "Log Interaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

