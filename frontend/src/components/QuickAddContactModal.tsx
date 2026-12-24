import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Plus, X } from "lucide-react";
import { Contact, contactsApi, DuplicateMatch, settingsApi } from "../lib/api";

interface QuickAddContactModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (contact: Contact) => void;
}

export function QuickAddContactModal({ open, onClose, onCreated }: QuickAddContactModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [serviceInterest, setServiceInterest] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [catalogTags, setCatalogTags] = useState<string[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    settingsApi
      .get()
      .then((s) => setCatalogTags(s.service_catalog.map((item) => item.name)))
      .catch(() => setCatalogTags([]));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (!trimmedPhone && !trimmedEmail) {
      setDuplicates([]);
      return;
    }

    const timer = setTimeout(() => {
      contactsApi
        .checkDuplicates({
          phone: trimmedPhone || undefined,
          email: trimmedEmail || undefined,
        })
        .then(setDuplicates)
        .catch(() => setDuplicates([]));
    }, 300);

    return () => clearTimeout(timer);
  }, [open, phone, email]);

  if (!open) return null;

  function toggleTag(tag: string) {
    setServiceInterest((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function addCustomTag() {
    const cleaned = customTag.trim();
    if (!cleaned) return;
    if (!serviceInterest.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setServiceInterest((prev) => [...prev, cleaned]);
    }
    setCustomTag("");
  }

  function resetAndClose() {
    setName("");
    setPhone("");
    setBusinessName("");
    setEmail("");
    setServiceInterest([]);
    setCustomTag("");
    setDuplicates([]);
    setError(null);
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const created = await contactsApi.create({
        name,
        phone: phone || null,
        business_name: businessName || null,
        email: email || null,
        service_interest: serviceInterest,
      });
      resetAndClose();
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create contact.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 backdrop-blur-[2px] px-4">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E6E4DD] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-serif-display text-xl font-medium text-[#1A1918]">Quick-Add Lead</h2>
            <p className="text-xs text-[#6B6963]">Only name is required. Add details anytime.</p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-lg text-[#6B6963] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">
              Full Name <span className="text-[#B43C2E]">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Mehta"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Acme Digital"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@acmedigital.in"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          {duplicates.length > 0 && (
            <div className="bg-[#FDF8EC] border border-[#EFE0B9] rounded-xl p-3 text-xs text-[#7C5B12] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-[#B68216] shrink-0" />
                <span>Possible duplicate contact found</span>
              </div>
              <ul className="space-y-1 pl-5 list-disc">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link
                      to={`/contacts/${d.id}`}
                      onClick={resetAndClose}
                      className="font-medium underline"
                    >
                      {d.name}
                    </Link>
                    {d.business_name ? ` (${d.business_name})` : ""} — matched on{" "}
                    {d.matched_on.join(", ")}
                    {d.is_archived ? " [Archived]" : ""}
                  </li>
                ))}
              </ul>
              <p className="text-[11px]">
                You can still proceed if this is a separate person (e.g., shared office number).
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1.5">
              Service Interest
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {Array.from(new Set([...catalogTags, ...serviceInterest])).map((tag) => {
                const active = serviceInterest.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#F9ECE6] border-[#E7C2B4] text-[#B85232]"
                        : "bg-[#FAF9F5] border-[#E6E4DD] text-[#5C5A55] hover:bg-[#F4F3EE]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder="Add custom service tag..."
                className="flex-1 px-3 py-1.5 text-xs bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              />
              <button
                type="button"
                onClick={addCustomTag}
                className="px-3 py-1.5 text-xs font-medium border border-[#DFDDD4] rounded-xl hover:bg-[#F4F3EE] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs text-[#B43C2E] bg-[#FDF2F0] border border-[#F3D0CA] rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 text-sm font-medium text-[#5C5A55] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-4 py-2 text-sm font-medium bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white rounded-xl cursor-pointer"
            >
              {saving ? "Saving..." : duplicates.length > 0 ? "Proceed & Save Lead" : "Save Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
