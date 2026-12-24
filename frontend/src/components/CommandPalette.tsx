import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  CalendarClock,
  CalendarPlus,
  LayoutDashboard,
  MessageSquarePlus,
  Search,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Contact, contactsApi } from "../lib/api";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onQuickAddLead: () => void;
  onScheduleFollowUp: () => void;
  onQuickLogInteraction: () => void;
}

const NAV_COMMANDS = [
  { label: "Go to Today", to: "/", icon: LayoutDashboard },
  { label: "Go to Contacts", to: "/contacts", icon: Users },
  { label: "Go to Follow-ups", to: "/follow-ups", icon: CalendarClock },
  { label: "Go to AI Assistant", to: "/ai-assistant", icon: Sparkles },
  { label: "Go to Activity", to: "/activity", icon: Activity },
  { label: "Go to Settings", to: "/settings", icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
  onQuickAddLead,
  onScheduleFollowUp,
  onQuickLogInteraction,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setContacts([]);
      return;
    }
    const q = query.trim();
    if (!q) {
      setContacts([]);
      return;
    }
    const timer = setTimeout(() => {
      contactsApi
        .list({ q, archived: "all" })
        .then((res) => setContacts(res.items.slice(0, 6)))
        .catch(() => setContacts([]));
    }, 150);
    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const qLower = query.trim().toLowerCase();
  const filteredNav = NAV_COMMANDS.filter((item) =>
    item.label.toLowerCase().includes(qLower)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-[#1A1918]/40 backdrop-blur-[2px] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-[#E6E4DD] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#EFECE6]">
          <Search className="w-4 h-4 text-[#9B9890] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts or jump to a section..."
            className="flex-1 text-sm bg-transparent text-[#1A1918] placeholder-[#9B9890] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#6B6963] hover:bg-[#F4F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {/* Quick Actions */}
          <div>
            <div className="px-2.5 py-1 text-[11px] font-semibold text-[#9B9890] uppercase tracking-wider">
              Quick Actions
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickAddLead();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#1A1918] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#D97757]" />
              <span>Quick-Add Lead</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickLogInteraction();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#1A1918] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#D97757]" />
              <span>Log Interaction</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onScheduleFollowUp();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#1A1918] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4 text-[#D97757]" />
              <span>Schedule Follow-up</span>
            </button>
          </div>

          {/* Matching Contacts */}
          {contacts.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[#9B9890] uppercase tracking-wider">
                Contacts
              </div>
              {contacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/contacts/${c.id}`);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-[#1A1918] hover:bg-[#F4F3EE] rounded-xl cursor-pointer text-left"
                >
                  <div>
                    <span className="font-medium">{c.name}</span>
                    {c.business_name && (
                      <span className="text-xs text-[#6B6963] ml-2">{c.business_name}</span>
                    )}
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F9ECE6] text-[#B85232]">
                    {c.status}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Navigation */}
          {filteredNav.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[#9B9890] uppercase tracking-wider">
                Navigation
              </div>
              {filteredNav.map(({ label, to, icon: Icon }) => (
                <button
                  key={to}
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(to);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#5C5A55] hover:text-[#1A1918] hover:bg-[#F4F3EE] rounded-xl cursor-pointer"
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

