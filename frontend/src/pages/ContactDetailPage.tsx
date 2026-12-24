import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Mail,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";
import { CompleteFollowUpModal } from "../components/CompleteFollowUpModal";
import { ScheduleFollowUpModal } from "../components/ScheduleFollowUpModal";
import {
  ACTIVITY_TYPES,
  Contact,
  contactsApi,
  DuplicateMatch,
  FollowUp,
  followUpsApi,
  Interaction,
  interactionsApi,
  LEAD_STATUSES,
  settingsApi,
} from "../lib/api";

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [contact, setContact] = useState<Contact | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [catalogTags, setCatalogTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [enquirySource, setEnquirySource] = useState("");
  const [status, setStatus] = useState("New");
  const [serviceInterest, setServiceInterest] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [notes, setNotes] = useState("");
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [savingContact, setSavingContact] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [activityType, setActivityType] = useState<string>("Phone call");
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [savingInteraction, setSavingInteraction] = useState(false);

  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [completingFollowUp, setCompletingFollowUp] = useState<FollowUp | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [c, hist, settings, fuRes] = await Promise.all([
        contactsApi.get(id),
        interactionsApi.list({ contact_id: id }),
        settingsApi.get(),
        followUpsApi.list({ contact_id: id, status: "Pending" }),
      ]);
      setContact(c);
      setName(c.name);
      setPhone(c.phone ?? "");
      setEmail(c.email ?? "");
      setBusinessName(c.business_name ?? "");
      setBusinessCategory(c.business_category ?? "");
      setEnquirySource(c.enquiry_source ?? "");
      setStatus(c.status);
      setServiceInterest(c.service_interest);
      setNotes(c.notes ?? "");
      setInteractions(hist.items);
      setCatalogTags(settings.service_catalog.map((s) => s.name));
      setFollowUps(fuRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contact.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!id) return;
    const p = phone.trim();
    const em = email.trim();
    if (!p && !em) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(() => {
      contactsApi
        .checkDuplicates({ phone: p || undefined, email: em || undefined, exclude_id: id })
        .then(setDuplicates)
        .catch(() => setDuplicates([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [id, phone, email]);

  async function handleSaveContact(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSavingContact(true);
    setSaveMessage(null);
    setError(null);
    try {
      const updated = await contactsApi.update(id, {
        name,
        phone: phone || null,
        email: email || null,
        business_name: businessName || null,
        business_category: businessCategory || null,
        enquiry_source: enquirySource || null,
        status,
        service_interest: serviceInterest,
        notes: notes || null,
      });
      setContact(updated);
      setSaveMessage("Contact saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update contact.");
    } finally {
      setSavingContact(false);
    }
  }

  async function handleToggleArchive() {
    if (!contact) return;
    try {
      const updated = contact.is_archived
        ? await contactsApi.unarchive(contact.id)
        : await contactsApi.archive(contact.id);
      setContact(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update archive state.");
    }
  }

  async function handleAddInteraction(e: FormEvent) {
    e.preventDefault();
    if (!id || !summary.trim()) return;
    setSavingInteraction(true);
    try {
      await interactionsApi.create({
        contact_id: id,
        activity_type: activityType,
        summary,
        outcome: outcome || null,
        next_action: nextAction || null,
      });
      setSummary("");
      setOutcome("");
      setNextAction("");
      const hist = await interactionsApi.list({ contact_id: id });
      setInteractions(hist.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log interaction.");
    } finally {
      setSavingInteraction(false);
    }
  }

  async function handleDeleteInteraction(interactionId: string) {
    if (!id) return;
    try {
      await interactionsApi.remove(interactionId);
      setInteractions((prev) => prev.filter((item) => item.id !== interactionId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete interaction.");
    }
  }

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

  if (loading) {
    return <div className="text-sm text-[#6B6963] py-8">Loading contact...</div>;
  }

  if (!contact) {
    return (
      <div className="space-y-4">
        <Link to="/contacts" className="inline-flex items-center gap-1.5 text-sm text-[#D97757] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Contacts
        </Link>
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error || "Contact not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <Link to="/contacts" className="inline-flex items-center gap-1.5 text-xs text-[#6B6963] hover:text-[#1A1918] mb-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Contacts
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-serif-display text-3xl font-medium text-[#1A1918]">{contact.name}</h1>
            {contact.is_archived && (
              <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-[#F4F3EE] text-[#5C5A55]">
                Archived
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6963] mt-1.5">
            {contact.phone && (
              <a
                href={`tel:${contact.phone}`}
                className="inline-flex items-center gap-1 hover:text-[#D97757] transition-colors"
              >
                <Phone className="w-3.5 h-3.5" /> {contact.phone}
              </a>
            )}
            {contact.email && (
              <a
                href={`mailto:${contact.email}`}
                className="inline-flex items-center gap-1 hover:text-[#D97757] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" /> {contact.email}
              </a>
            )}
            <span>
              Last interaction:{" "}
              {contact.last_interaction_at
                ? new Date(contact.last_interaction_at).toLocaleDateString()
                : "None yet"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleArchive}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] text-[#1A1918] rounded-xl transition-colors cursor-pointer"
        >
          {contact.is_archived ? (
            <>
              <ArchiveRestore className="w-4 h-4" /> Restore Contact
            </>
          ) : (
            <>
              <Archive className="w-4 h-4" /> Archive Contact
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Contact Details Form */}
        <form
          onSubmit={handleSaveContact}
          className="lg:col-span-5 bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-4 h-fit shadow-[0_1px_2px_rgba(20,20,19,0.03)]"
        >
          <h2 className="text-sm font-semibold text-[#1A1918]">Contact Details</h2>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97757]/25"
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          {duplicates.length > 0 && (
            <div className="bg-[#FDF8EC] border border-[#EFE0B9] rounded-xl p-3 text-xs text-[#7C5B12] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-[#B68216] shrink-0" />
                <span>Matches another contact</span>
              </div>
              <ul className="pl-5 list-disc space-y-0.5">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link to={`/contacts/${d.id}`} className="underline font-medium">
                      {d.name}
                    </Link>{" "}
                    ({d.matched_on.join(", ")})
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Category</label>
              <input
                type="text"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                placeholder="e.g. Healthcare, Retail"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Enquiry Source</label>
            <input
              type="text"
              value={enquirySource}
              onChange={(e) => setEnquirySource(e.target.value)}
              placeholder="e.g. Referral, Website, LinkedIn"
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1.5">Service Interest</label>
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
                placeholder="Custom service tag..."
                className="flex-1 px-3 py-1.5 text-xs bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              />
              <button
                type="button"
                onClick={addCustomTag}
                className="px-2.5 py-1.5 text-xs border border-[#DFDDD4] rounded-xl hover:bg-[#F4F3EE] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          {saveMessage && <p className="text-xs text-[#2F6F4E] font-medium">{saveMessage}</p>}

          <button
            type="submit"
            disabled={savingContact}
            className="w-full py-2.5 px-4 bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
          >
            {savingContact ? "Saving..." : "Save Changes"}
          </button>
        </form>

        {/* Right: Pending Follow-ups + Log Interaction + Chronological History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-3 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1A1918]">
                Pending Follow-ups ({followUps.length})
              </h2>
              <button
                type="button"
                onClick={() => setScheduleOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F9ECE6] text-[#B85232] hover:bg-[#F3DFD6] rounded-xl transition-colors cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Schedule Follow-up
              </button>
            </div>
            {followUps.length === 0 ? (
              <p className="text-xs text-[#6B6963]">No pending follow-ups for this contact.</p>
            ) : (
              <div className="divide-y divide-[#EFECE6]">
                {followUps.map((fu) => (
                  <div key={fu.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#1A1918]">{fu.title}</div>
                      <div className="text-xs text-[#6B6963]">
                        Due {fu.due_date} · {fu.category} · {fu.priority}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCompletingFollowUp(fu)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] text-white rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddInteraction}
            className="bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-3 shadow-[0_1px_2px_rgba(20,20,19,0.03)]"
          >
            <h2 className="text-sm font-semibold text-[#1A1918]">Record Interaction</h2>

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
                  placeholder="e.g. Requested proposal"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Summary *</label>
              <textarea
                rows={3}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What was discussed or decided?"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A4843] mb-1">Next Action (optional)</label>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Send portfolio examples tomorrow"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingInteraction || !summary.trim()}
                className="px-4 py-2 bg-[#1A1918] hover:bg-[#32302E] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
              >
                {savingInteraction ? "Recording..." : "Log Interaction"}
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
            <h2 className="text-sm font-semibold text-[#1A1918]">
              Interaction History ({interactions.length})
            </h2>

            {interactions.length === 0 ? (
              <p className="text-sm text-[#6B6963]">No interactions recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {interactions.map((item) => (
                  <div key={item.id} className="border-l-2 border-[#E7C2B4] pl-4 py-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-[#F4F3EE] text-[#1A1918]">
                          {item.activity_type}
                        </span>
                        <span className="text-xs text-[#9B9890]">
                          {new Date(item.occurred_at).toLocaleString()}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteInteraction(item.id)}
                        className="p-1 text-[#9B9890] hover:text-[#B43C2E] cursor-pointer"
                        title="Delete interaction"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
        </div>
      </div>

      <ScheduleFollowUpModal
        open={scheduleOpen}
        defaultContactId={contact.id}
        onClose={() => setScheduleOpen(false)}
        onCreated={loadData}
      />

      <CompleteFollowUpModal
        followUp={completingFollowUp}
        onClose={() => setCompletingFollowUp(null)}
        onCompleted={() => {
          setCompletingFollowUp(null);
          loadData();
        }}
      />
    </div>
  );
}
