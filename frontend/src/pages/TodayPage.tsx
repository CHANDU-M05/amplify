import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  MessageSquarePlus,
  Plus,
  Square,
  UserPlus,
} from "lucide-react";
import { CompleteFollowUpModal } from "../components/CompleteFollowUpModal";
import { QuickAddContactModal } from "../components/QuickAddContactModal";
import { QuickLogInteractionModal } from "../components/QuickLogInteractionModal";
import { ScheduleFollowUpModal } from "../components/ScheduleFollowUpModal";
import {
  Contact,
  dashboardApi,
  FollowUp,
  TaskItem,
  tasksApi,
  TodayDashboard,
} from "../lib/api";

export function TodayPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<TodayDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quickLeadOpen, setQuickLeadOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [completingFollowUp, setCompletingFollowUp] = useState<FollowUp | null>(null);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.today();
      setData(res);
      setTaskDueDate((prev) => prev || res.today_date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Today dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleQuickTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setSavingTask(true);
    try {
      await tasksApi.create({
        title: taskTitle,
        due_date: taskDueDate || null,
      });
      setTaskTitle("");
      loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task.");
    } finally {
      setSavingTask(false);
    }
  }

  async function handleCompleteTask(taskId: string) {
    try {
      await tasksApi.complete(taskId);
      loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete task.");
    }
  }

  function handleLeadCreated(contact: Contact) {
    navigate(`/contacts/${contact.id}`);
  }

  function renderFollowUpRow(fu: FollowUp, overdue = false) {
    return (
      <div
        key={fu.id}
        className={`px-5 py-3.5 flex items-center justify-between gap-3 transition-colors hover:bg-[#FAF9F5]/80 ${
          overdue ? "bg-[#FDF2F0]/50" : ""
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-[#1A1918] truncate">{fu.title}</span>
            <span
              className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${
                overdue
                  ? "bg-[#FCE8E4] text-[#B43C2E]"
                  : "bg-[#F9ECE6] text-[#B85232]"
              }`}
            >
              {fu.due_date}
            </span>
          </div>
          <div className="text-xs text-[#6B6963] mt-0.5">
            <Link to={`/contacts/${fu.contact_id}`} className="text-[#1A1918] font-medium hover:text-[#D97757] transition-colors">
              {fu.contact_name}
            </Link>
            {fu.contact_business_name ? ` · ${fu.contact_business_name}` : ""} · {fu.category}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCompletingFollowUp(fu)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] text-white rounded-lg shrink-0 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Complete
        </button>
      </div>
    );
  }

  function renderTaskRow(task: TaskItem, overdue = false) {
    return (
      <div
        key={task.id}
        className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF9F5]/80 transition-colors ${
          overdue ? "bg-[#FDF2F0]/40" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => handleCompleteTask(task.id)}
          className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer group"
        >
          {task.status === "Completed" ? (
            <CheckSquare className="w-4 h-4 text-[#2F6F4E] mt-0.5 shrink-0" />
          ) : (
            <Square className="w-4 h-4 text-[#9B9890] group-hover:text-[#D97757] mt-0.5 shrink-0 transition-colors" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#1A1918]">{task.title}</div>
            <div className="text-xs text-[#6B6963] flex items-center gap-2 flex-wrap mt-0.5">
              {task.due_date && (
                <span className={overdue ? "text-[#B43C2E] font-medium" : ""}>{task.due_date}</span>
              )}
              {task.contact_id && task.contact_name && (
                <Link
                  to={`/contacts/${task.contact_id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-[#B85232] hover:underline"
                >
                  {task.contact_name}
                </Link>
              )}
            </div>
          </div>
        </button>
        <span className="px-2 py-0.5 text-[11px] rounded-md bg-[#F4F3EE] text-[#5C5A55] shrink-0">
          {task.priority}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
            Today
          </h1>
          <p className="text-sm text-[#6B6963] mt-1">
            {data ? `${data.today_date} · ${data.timezone}` : "Daily command centre"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setQuickLeadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D97757] hover:bg-[#C6613F] text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Quick-Add Lead
          </button>
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] text-[#1A1918] text-sm font-medium rounded-xl transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" /> Log Interaction
          </button>
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] text-[#1A1918] text-sm font-medium rounded-xl transition-colors cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" /> Schedule Follow-up
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 text-sm text-[#6B6963]">
          Loading today&apos;s priorities...
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6963]">
                <span className={`w-2 h-2 rounded-full ${data.counts.overdue_follow_ups > 0 ? "bg-[#B43C2E]" : "bg-[#D5D2C8]"}`} />
                Overdue Follow-ups
              </div>
              <div
                className={`font-serif-display text-3xl font-medium mt-1.5 ${
                  data.counts.overdue_follow_ups > 0 ? "text-[#B43C2E]" : "text-[#1A1918]"
                }`}
              >
                {data.counts.overdue_follow_ups}
              </div>
            </div>
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6963]">
                <span className="w-2 h-2 rounded-full bg-[#D97757]" />
                Today&apos;s Follow-ups
              </div>
              <div className="font-serif-display text-3xl font-medium text-[#D97757] mt-1.5">
                {data.counts.today_follow_ups}
              </div>
            </div>
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6963]">
                <span className="w-2 h-2 rounded-full bg-[#1A1918]" />
                Tasks Due / Overdue
              </div>
              <div className="font-serif-display text-3xl font-medium text-[#1A1918] mt-1.5">
                {data.counts.overdue_tasks + data.counts.today_tasks}
              </div>
            </div>
            <div className="bg-white border border-[#E6E4DD] rounded-2xl p-4 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B6963]">
                <span className="w-2 h-2 rounded-full bg-[#9B9890]" />
                Upcoming Follow-ups
              </div>
              <div className="font-serif-display text-3xl font-medium text-[#1A1918] mt-1.5">
                {data.counts.upcoming_follow_ups}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Follow-ups */}
            <div className="lg:col-span-7 space-y-5">
              {data.overdue_follow_ups.length > 0 && (
                <section className="bg-white border border-[#F3D0CA] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
                  <div className="px-5 py-3 bg-[#FDF2F0] border-b border-[#F3D0CA] flex items-center gap-2 text-xs font-semibold text-[#B43C2E] uppercase tracking-wider">
                    <AlertCircle className="w-4 h-4" />
                    Overdue Follow-ups ({data.overdue_follow_ups.length})
                  </div>
                  <div className="divide-y divide-[#EFECE6]">
                    {data.overdue_follow_ups.map((fu) => renderFollowUpRow(fu, true))}
                  </div>
                </section>
              )}

              <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
                <div className="px-5 py-3.5 bg-[#FAF9F5] border-b border-[#E6E4DD] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
                    Today&apos;s Follow-ups ({data.today_follow_ups.length})
                  </span>
                  <Link
                    to="/follow-ups"
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-[#D97757] hover:text-[#C6613F]"
                  >
                    View all <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {data.today_follow_ups.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <p className="text-sm text-[#6B6963]">No follow-ups scheduled for today.</p>
                    <button
                      type="button"
                      onClick={() => setScheduleOpen(true)}
                      className="text-xs font-medium text-[#D97757] hover:underline cursor-pointer"
                    >
                      + Schedule a follow-up
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE6]">
                    {data.today_follow_ups.map((fu) => renderFollowUpRow(fu))}
                  </div>
                )}
              </section>

              {data.upcoming_follow_ups.length > 0 && (
                <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
                  <div className="px-5 py-3.5 bg-[#FAF9F5] border-b border-[#E6E4DD] text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
                    Upcoming Follow-ups ({data.upcoming_follow_ups.length})
                  </div>
                  <div className="divide-y divide-[#EFECE6]">
                    {data.upcoming_follow_ups.slice(0, 5).map((fu) => renderFollowUpRow(fu))}
                  </div>
                </section>
              )}
            </div>

            {/* Right Column: Tasks + Recently Contacted */}
            <div className="lg:col-span-5 space-y-5">
              <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
                <div className="px-4 py-3.5 bg-[#FAF9F5] border-b border-[#E6E4DD] text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
                  Tasks ({data.counts.pending_tasks_total} pending)
                </div>

                <form
                  onSubmit={handleQuickTask}
                  className="p-3 border-b border-[#EFECE6] flex flex-wrap sm:flex-nowrap gap-2"
                >
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Add a task..."
                    className="flex-1 min-w-0 px-3 py-1.5 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
                  />
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={savingTask || !taskTitle.trim()}
                    className="px-3 py-1.5 bg-[#1A1918] hover:bg-[#32302E] disabled:opacity-40 text-white rounded-xl cursor-pointer transition-colors"
                    title="Add task"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                {data.counts.pending_tasks_total === 0 ? (
                  <div className="p-6 text-sm text-[#6B6963]">All caught up on tasks.</div>
                ) : (
                  <div className="divide-y divide-[#EFECE6]">
                    {data.overdue_tasks.map((t) => renderTaskRow(t, true))}
                    {data.today_tasks.map((t) => renderTaskRow(t))}
                    {data.other_pending_tasks.map((t) => renderTaskRow(t))}
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#E6E4DD] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
                <div className="px-4 py-3.5 bg-[#FAF9F5] border-b border-[#E6E4DD] text-xs font-semibold text-[#5C5A55] uppercase tracking-wider">
                  Recently Contacted
                </div>
                {data.recent_contacts.length === 0 ? (
                  <div className="p-6 text-sm text-[#6B6963]">No recent interactions yet.</div>
                ) : (
                  <div className="divide-y divide-[#EFECE6]">
                    {data.recent_contacts.map((c) => (
                      <Link
                        key={c.id}
                        to={`/contacts/${c.id}`}
                        className="flex items-center justify-between px-4 py-3 hover:bg-[#FAF9F5] transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#1A1918]">{c.name}</div>
                          <div className="text-xs text-[#6B6963]">
                            {c.business_name || c.status}
                          </div>
                        </div>
                        <span className="text-xs text-[#9B9890]">
                          {new Date(c.last_interaction_at).toLocaleDateString()}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      <QuickAddContactModal
        open={quickLeadOpen}
        onClose={() => setQuickLeadOpen(false)}
        onCreated={handleLeadCreated}
      />

      <QuickLogInteractionModal
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onCreated={loadDashboard}
      />

      <ScheduleFollowUpModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onCreated={loadDashboard}
      />

      <CompleteFollowUpModal
        followUp={completingFollowUp}
        onClose={() => setCompletingFollowUp(null)}
        onCompleted={() => {
          setCompletingFollowUp(null);
          loadDashboard();
        }}
      />
    </div>
  );
}
