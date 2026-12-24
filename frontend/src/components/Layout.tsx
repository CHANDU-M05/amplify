import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { CommandPalette } from "./CommandPalette";
import { QuickAddContactModal } from "./QuickAddContactModal";
import { QuickLogInteractionModal } from "./QuickLogInteractionModal";
import { ScheduleFollowUpModal } from "./ScheduleFollowUpModal";

interface LayoutProps {
  onLogout: () => void;
}

const navItems = [
  { to: "/", label: "Today", icon: LayoutDashboard, end: true },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/follow-ups", label: "Follow-ups", icon: CalendarClock, end: false },
  { to: "/ai-assistant", label: "AI Assistant", icon: Sparkles, end: false },
  { to: "/activity", label: "Activity", icon: Activity, end: false },
];

export function Layout({ onLogout }: LayoutProps) {
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickLeadOpen, setQuickLeadOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF9F5] text-[#1A1918]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#F4F3EE] border-r border-[#E6E4DD]">
        <div className="px-5 py-6 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#D97757] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="font-serif-display text-xl font-semibold tracking-tight text-[#1A1918] leading-none">
              AMPLIFY
            </div>
            <p className="text-[11px] text-[#6B6963] mt-1">Personal Workspace</p>
          </div>
        </div>

        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 text-xs text-[#6B6963] bg-white/80 hover:bg-white border border-[#E6E4DD] rounded-xl transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              Search or jump...
            </span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 bg-[#F4F3EE] border border-[#E6E4DD] rounded">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 ${
                  isActive
                    ? "bg-[#EAE8E1] text-[#1A1918] font-medium shadow-[0_1px_2px_rgba(20,20,19,0.04)]"
                    : "text-[#5C5A55] hover:bg-[#EAE8E1]/60 hover:text-[#1A1918]"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 opacity-85" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E6E4DD] space-y-1">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13.5px] transition-all duration-150 ${
                isActive
                  ? "bg-[#EAE8E1] text-[#1A1918] font-medium"
                  : "text-[#5C5A55] hover:bg-[#EAE8E1]/60 hover:text-[#1A1918]"
              }`
            }
          >
            <Settings className="w-4 h-4 shrink-0 opacity-85" />
            <span>Settings</span>
          </NavLink>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13.5px] text-[#5C5A55] hover:bg-[#EAE8E1]/60 hover:text-[#1A1918] transition-all duration-150 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0 opacity-85" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#E6E4DD]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#D97757] text-white flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="font-serif-display text-lg font-semibold tracking-tight text-[#1A1918]">
            AMPLIFY
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <NavLink
            to="/settings"
            className="p-2 rounded-lg text-[#5C5A55] hover:bg-[#EAE8E1]"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </NavLink>
          <button
            type="button"
            onClick={onLogout}
            className="p-2 rounded-lg text-[#5C5A55] hover:bg-[#EAE8E1] cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 sm:py-9">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-[#FAF9F5]/95 backdrop-blur-sm border-t border-[#E6E4DD] grid grid-cols-5">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? "text-[#D97757]" : "text-[#6B6963]"
              }`
            }
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span className="truncate max-w-[68px]">{label}</span>
          </NavLink>
        ))}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onQuickAddLead={() => setQuickLeadOpen(true)}
        onQuickLogInteraction={() => setQuickLogOpen(true)}
        onScheduleFollowUp={() => setScheduleOpen(true)}
      />

      <QuickAddContactModal
        open={quickLeadOpen}
        onClose={() => setQuickLeadOpen(false)}
        onCreated={(contact) => navigate(`/contacts/${contact.id}`)}
      />

      <QuickLogInteractionModal
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onCreated={() => navigate("/activity")}
      />

      <ScheduleFollowUpModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onCreated={() => navigate("/follow-ups")}
      />
    </div>
  );
}
