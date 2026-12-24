import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, CheckCircle2, Plus, XCircle } from "lucide-react";
import { CompleteFollowUpModal } from "../components/CompleteFollowUpModal";
import { ScheduleFollowUpModal } from "../components/ScheduleFollowUpModal";
import { FollowUp, followUpsApi } from "../lib/api";

export function FollowUpsPage() {
  const [tab, setTab] = useState<"Pending" | "Completed" | "Cancelled">("Pending");
  const [items, setItems] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [completing, setCompleting] = useState<FollowUp | null>(null);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");

  const loadFollowUps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await followUpsApi.list({ status: tab });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load follow-ups.");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadFollowUps();
  }, [loadFollowUps]);

  async function handleReschedule(id: string) {
    if (!rescheduleDate) return;
    try {
      await followUpsApi.update(id, { due_date: rescheduleDate });
      setReschedulingId(null);
      setRescheduleDate("");
      loadFollowUps();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reschedule.");
    }
  }

  async function handleCancel(id: string) {
    try {
      await followUpsApi.cancel(id);
      loadFollowUps();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel follow-up.");
    }
  }

  const overdue = items.filter((i) => i.due_bucket === "overdue");
  const today = items.filter((i) => i.due_bucket === "today");
  const upcoming = items.filter((i) => i.due_bucket === "upcoming");

  function renderCard(item: FollowUp) {
    const isOverdue = item.due_bucket === "overdue";
    const isToday = item.due_bucket === "today";

    return (
      <div
        key={item.id}
        className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#FAF9F5]/70 transition-colors ${
          isOverdue ? "bg-[#FDF2F0]/40" : ""
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm text-[#1A1918]">{item.title}</span>
            <span
              className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${
                isOverdue
                  ? "bg-[#FCE8E4] text-[#B43C2E]"
                  : isToday
                    ? "bg-[#F9ECE6] text-[#B85232]"
                    : "bg-[#F4F3EE] text-[#5C5A55]"
              }`}
            >
              {item.due_date}
            </span>
            <span className="px-2 py-0.5 text-[11px] rounded-md bg-[#F4F3EE] text-[#5C5A55]">
              {item.category}
            </span>
            <span
              className={`px-2 py-0.5 text-[11px] font-medium rounded-md ${
                item.priority === "High"
                  ? "bg-[#FDF8EC] text-[#8E6610]"
                  : "bg-[#F4F3EE] text-[#5C5A55]"
              }`}
            >
              {item.priority}
            </span>
          </div>

          <div className="text-xs text-[#6B6963]">
            <Link to={`/contacts/${item.contact_id}`} className="font-medium text-[#1A1918] hover:text-[#D97757]">
              {item.contact_name}
            </Link>
            {item.contact_business_name ? ` (${item.contact_business_name})` : ""}
          </div>

          {item.reason && <p className="text-xs text-[#6B6963]">{item.reason}</p>}
          {item.outcome && (
            <p className="text-xs text-[#2F6F4E]">
              <span className="font-medium">Outcome:</span> {item.outcome}
            </p>
          )}

          {reschedulingId === item.id && (
            <div className="flex items-center gap-2 pt-2">
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-[#FAF9F5] border border-[#DFDDD4] rounded-lg"
              />
              <button
                type="button"
                onClick={() => handleReschedule(item.id)}
                className="px-2.5 py-1 text-xs font-medium bg-[#D97757] text-white rounded-lg cursor-pointer"
              >
                Save date
              </button>
              <button
                type="button"
                onClick={() => setReschedulingId(null)}
                className="px-2 py-1 text-xs text-[#6B6963] hover:underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {item.status === "Pending" && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompleting(item)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] text-white rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Complete
            </button>
            <button
              type="button"
              onClick={() => {
                setReschedulingId(item.id);
                setRescheduleDate(item.due_date);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] text-[#1A1918] rounded-lg cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" /> Reschedule
            </button>
            <button
              type="button"
              onClick={() => handleCancel(item.id)}
              className="p-1.5 text-[#9B9890] hover:text-[#B43C2E] cursor-pointer"
              title="Cancel follow-up"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
            Follow-ups
          </h1>
          <p className="text-sm text-[#6B6963] mt-1">
            Deterministic priority queue — overdue first, then today, then upcoming.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScheduleOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#D97757] hover:bg-[#C6613F] text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Schedule Follow-up
        </button>
      </div>

      <div className="flex gap-2 border-b border-[#E6E4DD]">
        {(["Pending", "Completed", "Cancelled"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === t
                ? "border-[#D97757] text-[#1A1918]"
                : "border-transparent text-[#6B6963] hover:text-[#1A1918]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 text-sm text-[#6B6963]">
          Loading follow-ups...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-10 text-center text-sm text-[#6B6963]">
          No {tab.toLowerCase()} follow-ups.
        </div>
      ) : tab === "Pending" ? (
        <div className="space-y-5">
          {overdue.length > 0 && (
            <section className="bg-white border border-[#F3D0CA] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="px-5 py-2.5 bg-[#FDF2F0] border-b border-[#F3D0CA] text-xs font-semibold text-[#B43C2E] uppercase tracking-wider">
                Overdue ({overdue.length})
              </div>
              <div className="divide-y divide-[#EFECE6]">{overdue.map(renderCard)}</div>
            </section>
          )}

          {today.length > 0 && (
            <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="px-5 py-2.5 bg-[#F9ECE6]/60 border-b border-[#E6E4DD] text-xs font-semibold text-[#B85232] uppercase tracking-wider">
                Today ({today.length})
              </div>
              <div className="divide-y divide-[#EFECE6]">{today.map(renderCard)}</div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="px-5 py-2.5 bg-[#FAF9F5] border-b border-[#E6E4DD] text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
                Upcoming ({upcoming.length})
              </div>
              <div className="divide-y divide-[#EFECE6]">{upcoming.map(renderCard)}</div>
            </section>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl divide-y divide-[#EFECE6] shadow-[0_1px_2px_rgba(20,20,19,0.03)] overflow-hidden">
          {items.map(renderCard)}
        </div>
      )}

      <ScheduleFollowUpModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onCreated={loadFollowUps}
      />

      <CompleteFollowUpModal
        followUp={completing}
        onClose={() => setCompleting(null)}
        onCompleted={() => {
          setCompleting(null);
          loadFollowUps();
        }}
      />
    </div>
  );
}
