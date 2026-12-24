import { FormEvent, useCallback, useEffect, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import {
  aiApi,
  AIRecord,
  Contact,
  contactsApi,
  SuggestedTaskItem,
} from "../lib/api";

type AIMode = "extract" | "summarize" | "draft" | "recommend" | "tasks";

const DRAFT_TYPES = [
  "Initial introduction",
  "Follow-up message",
  "Meeting confirmation",
  "Requirement clarification",
  "Proposal follow-up",
  "Thank-you message",
  "Client update",
];

export function AIAssistantPage() {
  const [mode, setMode] = useState<AIMode>("extract");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactId, setContactId] = useState("");
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState<"email" | "whatsapp">("email");
  const [draftType, setDraftType] = useState("Follow-up message");

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<AIRecord | null>(null);
  const [editedContent, setEditedContent] = useState("");
  const [taskDrafts, setTaskDrafts] = useState<Array<SuggestedTaskItem & { selected: boolean }>>([]);
  const [records, setRecords] = useState<AIRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    try {
      const list = await aiApi.records();
      setRecords(list);
    } catch {
      // ignore initial load error
    }
  }, []);

  useEffect(() => {
    contactsApi
      .list({ archived: "active" })
      .then((res) => setContacts(res.items))
      .catch(() => setContacts([]));
    loadRecords();
  }, [loadRecords]);

  function selectRecord(rec: AIRecord) {
    setActiveRecord(rec);
    setEditedContent(rec.generated_content ?? "");
    setActionMessage(null);
    const data = rec.structured_metadata?.data as
      | { suggested_tasks?: SuggestedTaskItem[] }
      | undefined;
    if (rec.record_type === "task_extraction" && data?.suggested_tasks) {
      setTaskDrafts(data.suggested_tasks.map((t) => ({ ...t, selected: true })));
    } else {
      setTaskDrafts([]);
    }
  }

  async function handleRun(e: FormEvent) {
    e.preventDefault();
    if (mode === "recommend" && !contactId) {
      setError("Select a contact to generate a history-grounded follow-up recommendation.");
      return;
    }
    if (mode !== "recommend" && !notes.trim()) {
      setError("Please enter meeting or call notes first.");
      return;
    }

    setRunning(true);
    setError(null);
    setActionMessage(null);
    try {
      let result: AIRecord;
      if (mode === "extract") {
        result = await aiApi.extractRequirements(notes, contactId || null);
      } else if (mode === "summarize") {
        result = await aiApi.summarize(notes, contactId || null);
      } else if (mode === "draft") {
        result = await aiApi.draft({
          notes,
          contact_id: contactId || null,
          channel,
          draft_type: draftType,
        });
      } else if (mode === "recommend") {
        result = await aiApi.recommend(contactId, notes);
      } else {
        result = await aiApi.extractTasks(notes, contactId || null);
      }
      selectRecord(result);
      loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed. Your notes are preserved.");
      loadRecords();
    } finally {
      setRunning(false);
    }
  }

  async function handleUpdateStatus(status: "approved" | "edited" | "rejected") {
    if (!activeRecord) return;
    try {
      const updated = await aiApi.updateRecord(activeRecord.id, {
        generated_content: editedContent,
        approval_status: status,
      });
      selectRecord(updated);
      loadRecords();
      setActionMessage(`Marked as ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update record.");
    }
  }

  async function handleApproveTasks() {
    if (!activeRecord) return;
    const selected = taskDrafts
      .filter((t) => t.selected && t.title.trim())
      .map(({ title, description, priority }) => ({ title, description, priority }));
    if (selected.length === 0) {
      setError("Select at least one task to create.");
      return;
    }
    try {
      await aiApi.approveTasks(activeRecord.id, selected, contactId || activeRecord.contact_id);
      setActionMessage(`Created ${selected.length} task(s) and marked record approved.`);
      loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create tasks.");
    }
  }

  async function handleSaveToContact() {
    if (!activeRecord) return;
    const target = contactId || activeRecord.contact_id;
    if (!target) {
      setError("Select a contact to save this output to.");
      return;
    }
    try {
      const updated = await aiApi.saveToContact(activeRecord.id, target, editedContent);
      selectRecord(updated);
      loadRecords();
      setActionMessage("Saved approved output to contact notes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save to contact.");
    }
  }

  function handleCopy() {
    if (!editedContent) return;
    navigator.clipboard.writeText(editedContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
          AI Assistant
        </h1>
        <p className="text-sm text-[#6B6963] mt-1">
          Human-in-the-loop productivity — review, edit, and explicitly approve before saving.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["extract", "Extract Requirements"],
            ["summarize", "Summarize Notes"],
            ["draft", "Draft Message"],
            ["recommend", "Recommend Follow-up"],
            ["tasks", "Notes → Tasks"],
          ] as [AIMode, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMode(key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
              mode === key
                ? "bg-[#1A1918] border-[#1A1918] text-white shadow-xs"
                : "bg-white border-[#E6E4DD] text-[#5C5A55] hover:bg-[#F4F3EE] hover:text-[#1A1918]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Input Form */}
        <form
          onSubmit={handleRun}
          className="lg:col-span-5 bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-4 h-fit shadow-[0_1px_2px_rgba(20,20,19,0.03)]"
        >
          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">
              Contact {mode === "recommend" ? "*" : "(optional context)"}
            </label>
            <select
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
            >
              <option value="">No contact selected</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.business_name ? `(${c.business_name})` : ""}
                </option>
              ))}
            </select>
          </div>

          {mode === "draft" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A4843] mb-1">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as "email" | "whatsapp")}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
                >
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4843] mb-1">Draft Type</label>
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
                >
                  {DRAFT_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#4A4843] mb-1">
              {mode === "recommend" ? "Additional Context (optional)" : "Meeting / Call Notes *"}
            </label>
            <textarea
              rows={7}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste rough call notes or context here..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
          </div>

          {error && (
            <div className="text-xs text-[#B43C2E] bg-[#FDF2F0] border border-[#F3D0CA] rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={running}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {running ? "Processing..." : "Generate Output"}
          </button>
        </form>

        {/* Right: Review & Approval Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!activeRecord ? (
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-10 text-center text-sm text-[#6B6963]">
              Submit notes or select a saved record below to review and approve AI output.
            </div>
          ) : (
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#1A1918]">Review Output</span>
                  <span className="px-2.5 py-0.5 text-[11px] rounded-full bg-[#F4F3EE] text-[#5C5A55]">
                    {activeRecord.record_type}
                  </span>
                  <span className="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-[#F9ECE6] text-[#B85232]">
                    {activeRecord.approval_status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#DFDDD4] rounded-lg hover:bg-[#F4F3EE] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#2F6F4E]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <textarea
                rows={9}
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl font-mono text-xs leading-relaxed focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
              />

              {taskDrafts.length > 0 && (
                <div className="border border-[#E6E4DD] bg-[#FAF9F5] rounded-xl p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-[#4A4843]">
                    Extracted Tasks (review before creating)
                  </div>
                  {taskDrafts.map((t, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={t.selected}
                        onChange={(e) =>
                          setTaskDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                      />
                      <input
                        type="text"
                        value={t.title}
                        onChange={(e) =>
                          setTaskDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        className="flex-1 px-2.5 py-1 text-xs bg-white border border-[#DFDDD4] rounded-lg"
                      />
                      <span className="text-[11px] px-2 py-0.5 bg-[#EAE8E1] rounded-md text-[#4A4843]">
                        {t.priority}
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleApproveTasks}
                    className="mt-2 px-3.5 py-1.5 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] text-white rounded-lg cursor-pointer"
                  >
                    Approve &amp; Create Selected Tasks
                  </button>
                </div>
              )}

              {actionMessage && <p className="text-xs text-[#2F6F4E] font-medium">{actionMessage}</p>}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFECE6]">
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("approved")}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] text-white rounded-lg cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={handleSaveToContact}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#D97757] hover:bg-[#C6613F] text-white rounded-lg cursor-pointer"
                >
                  Save to Contact Notes
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("edited")}
                  className="px-3.5 py-1.5 text-xs font-medium border border-[#DFDDD4] hover:bg-[#F4F3EE] rounded-lg cursor-pointer"
                >
                  Save Edits
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("rejected")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#B43C2E] border border-[#F3D0CA] hover:bg-[#FDF2F0] rounded-lg cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            </div>
          )}

          {/* Recent AI Records */}
          <div className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
            <div className="px-4 py-3 bg-[#FAF9F5] border-b border-[#E6E4DD] text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
              Recent AI Records ({records.length})
            </div>
            {records.length === 0 ? (
              <div className="p-6 text-sm text-[#6B6963]">No AI records yet.</div>
            ) : (
              <div className="divide-y divide-[#EFECE6] max-h-72 overflow-y-auto">
                {records.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => selectRecord(rec)}
                    className="w-full text-left px-4 py-3 hover:bg-[#FAF9F5] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1A1918] truncate">
                        {rec.input_notes}
                      </div>
                      <div className="text-[11px] text-[#6B6963] mt-0.5">
                        {rec.record_type} · {new Date(rec.created_at).toLocaleString()}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-[#F4F3EE] text-[#5C5A55] shrink-0">
                      {rec.approval_status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
