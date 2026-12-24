import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Mail, Phone, Plus, Search } from "lucide-react";
import { QuickAddContactModal } from "../components/QuickAddContactModal";
import { Contact, contactsApi, LEAD_STATUSES } from "../lib/api";

export function ContactsPage() {
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [archivedFilter, setArchivedFilter] = useState<"active" | "archived" | "all">("active");
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contactsApi.list({
        q: query.trim() || undefined,
        status: statusFilter || undefined,
        archived: archivedFilter,
      });
      setContacts(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts.");
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, archivedFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadContacts();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadContacts]);

  function handleCreated(contact: Contact) {
    navigate(`/contacts/${contact.id}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
            Contacts
          </h1>
          <p className="text-sm text-[#6B6963] mt-1">
            {total} {total === 1 ? "contact" : "contacts"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#D97757] hover:bg-[#C6613F] text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Quick-Add Lead
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6E4DD] rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9B9890] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, business, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97757]/25"
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={archivedFilter}
          onChange={(e) => setArchivedFilter(e.target.value as "active" | "archived" | "all")}
          className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97757]/25"
        >
          <option value="active">Active only</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
        </select>
      </div>

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 text-sm text-[#6B6963]">
          Loading contacts...
        </div>
      ) : contacts.length === 0 ? (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#1A1918]">No contacts found</p>
          <p className="text-xs text-[#6B6963]">
            {query || statusFilter
              ? "Try adjusting your search or filters."
              : "Click Quick-Add Lead to record your first prospect."}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl divide-y divide-[#EFECE6] shadow-[0_1px_2px_rgba(20,20,19,0.03)] overflow-hidden">
          {contacts.map((contact) => (
            <Link
              key={contact.id}
              to={`/contacts/${contact.id}`}
              className="block px-5 py-4 hover:bg-[#FAF9F5] transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-medium text-[#1A1918]">{contact.name}</span>
                    <span className="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-[#F9ECE6] text-[#B85232]">
                      {contact.status}
                    </span>
                    {contact.is_archived && (
                      <span className="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-[#F4F3EE] text-[#6B6963]">
                        Archived
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6963]">
                    {contact.business_name && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        {contact.business_name}
                      </span>
                    )}
                    {contact.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {contact.phone}
                      </span>
                    )}
                    {contact.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" />
                        {contact.email}
                      </span>
                    )}
                  </div>

                  {contact.service_interest.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {contact.service_interest.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 text-[11px] bg-[#F4F3EE] text-[#4A4843] rounded-md"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-xs text-[#9B9890] shrink-0">
                  {contact.last_interaction_at
                    ? `Last contact: ${new Date(contact.last_interaction_at).toLocaleDateString()}`
                    : "No interactions yet"}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <QuickAddContactModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}
