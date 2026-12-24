import { FormEvent, useState } from "react";
import { X } from "lucide-react";
import { ACTIVITY_TYPES, FollowUp, followUpsApi } from "../lib/api";

interface CompleteFollowUpModalProps {
  followUp: FollowUp | null;
  onClose: () => void;
  onCompleted: (updated: FollowUp) => void;
}

export function CompleteFollowUpModal({ followUp, onClose, onCompleted }: CompleteFollowUpModalProps) {
  const [outcome, setOutcome] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [activityType, setActivityType] = useState("Follow-up");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!followUp) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!followUp) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await followUpsApi.complete(followUp.id, {
        outcome: outcome || null,
        next_action: nextAction || null,
        activity_type: activityType,
      });
      setOutcome("");
      setNextAction("");
      onCompleted(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete follow-up.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 backdrop-blur-[2px] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E4DD] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-serif-display text-xl font-medium text-[#1A1918]">Complete Follow-up</h2>
            <p className="text-xs text-[#6B6963]">
              {followUp.contact_name} — {followUp.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6963] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#5C5A55] bg-[#FAF9F5] border border-[#E6E4DD] rounded-xl px-3.5 py-2.5">
            Completing this follow-up will automatically log an interaction in {followUp.contact_name}&apos;s history.
          </p>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Activity Type</label>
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
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Outcome</label>
            <textarea
              rows={3}
              autoFocus
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="What was the result of this follow-up?"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Next Action (optional)</label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g. Send revised proposal on Monday"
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
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#1A1918] hover:bg-[#32302E] disabled:opacity-50 text-white rounded-xl cursor-pointer"
            >
              {saving ? "Completing..." : "Mark Completed"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
