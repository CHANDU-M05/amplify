import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { ACTIVITY_TYPES, Interaction, interactionsApi } from "../lib/api";

export function ActivityPage() {
  const [items, setItems] = useState<Interaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activityType, setActivityType] = useState("");

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await interactionsApi.list({
        q: query.trim() || undefined,
        activity_type: activityType || undefined,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity.");
    } finally {
      setLoading(false);
    }
  }, [query, activityType]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadActivity();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadActivity]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
          Activity
        </h1>
        <p className="text-sm text-[#6B6963] mt-1">
          Chronological relationship history ({total} {total === 1 ? "entry" : "entries"}).
        </p>
      </div>

      <div className="bg-white border border-[#E6E4DD] rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9B9890] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, outcomes, or next actions..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
          />
        </div>
        <select
          value={activityType}
          onChange={(e) => setActivityType(e.target.value)}
          className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
        >
          <option value="">All activity types</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 text-sm text-[#6B6963]">
          Loading activity...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-10 text-center text-sm text-[#6B6963]">
          No interactions recorded yet. Open a contact to log your first interaction.
        </div>
      ) : (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl divide-y divide-[#EFECE6] shadow-[0_1px_2px_rgba(20,20,19,0.03)] overflow-hidden">
          {items.map((item) => (
            <div key={item.id} className="px-5 py-4 space-y-1.5 hover:bg-[#FAF9F5]/60 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    to={`/contacts/${item.contact_id}`}
                    className="font-medium text-sm text-[#1A1918] hover:text-[#D97757] transition-colors"
                  >
                    {item.contact_name}
                  </Link>
                  {item.contact_business_name && (
                    <span className="text-xs text-[#6B6963]">({item.contact_business_name})</span>
                  )}
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-[#F4F3EE] text-[#4A4843]">
                    {item.activity_type}
                  </span>
                </div>
                <span className="text-xs text-[#9B9890]">
                  {new Date(item.occurred_at).toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-[#1A1918] whitespace-pre-wrap leading-relaxed">{item.summary}</p>
              {item.outcome && (
                <p className="text-xs text-[#5C5A55]">
                  <span className="font-medium">Outcome:</span> {item.outcome}
                </p>
              )}
              {item.next_action && (
                <p className="text-xs text-[#B85232]">
                  <span className="font-medium">Next action:</span> {item.next_action}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
