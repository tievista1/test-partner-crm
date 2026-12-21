import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { Plus, X, Mail, Check, Copy, AlertCircle } from "lucide-react";
import secureClient, { API } from "../../../api/api.js";
import { useAuth } from "../../customHooks/useAuth.js";

const SHARING_OPTIONS = [
  { label: "Off", value: "N" },
  { label: "Summary", value: "S" },
  { label: "Working", value: "M" },
  { label: "Full", value: "F" },
];

const getInitials = (name) => {
  if (!name) return "U";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const getFirstName = (name) => {
  if (!name) return "your RM";
  return String(name).trim().split(/\s+/)[0] || "your RM";
};

const getShortType = (type) => {
  if (!type) return "";
  const t = String(type).trim();
  const lower = t.toLowerCase();
  if (lower === "non-resident indian" || lower === "nri") return "NRI";
  if (lower === "resident individual" || lower === "resident") return "Resident";
  if (lower === "hindu undivided family" || lower === "huf") return "HUF";
  return t;
};

const getStageInfo = (priorityStatus) => {
  const p = String(priorityStatus || "").trim().toLowerCase();
  if (p === "hot" || p === "ready to invest") {
    return {
      label: "Ready to invest",
      style: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (p === "cold" || p === "docs & kyc" || p === "docs") {
    return {
      label: "Docs & KYC",
      style: "bg-indigo-50 text-indigo-800 border-indigo-200",
    };
  }
  if (p === "lead") {
    return {
      label: "Lead",
      style: "bg-blue-50 text-blue-800 border-blue-200",
    };
  }
  if (p === "proposal shared") {
    return {
      label: "Proposal shared",
      style: "bg-purple-50 text-purple-800 border-purple-200",
    };
  }
  if (p === "handed over") {
    return {
      label: "Handed over",
      style: "bg-teal-50 text-teal-800 border-teal-200",
    };
  }
  if (p === "lost") {
    return {
      label: "Lost",
      style: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }
  return {
    label: "Met",
    style: "bg-amber-50 text-amber-800 border-amber-200",
  };
};

const RMPartnerProfile = () => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");

  const [partnerId, setPartnerId] = useState(null);
  const [rm, setRm] = useState(null);
  const [leads, setLeads] = useState([]);
  const [savingLeadId, setSavingLeadId] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(authToken));
  const [error, setError] = useState("");

  const [askModalOpen, setAskModalOpen] = useState(false);
  const [askSubject, setAskSubject] = useState("");
  const [askMessage, setAskMessage] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!authToken) return;

    let cancelled = false;

    const loadData = async () => {
      try {
        const decoded = jwtDecode(authToken);
        let resolvedPartnerId = decoded?.partnerId ?? user?.partnerId ?? null;
        const userId =
          decoded?.userId ?? decoded?.id ?? user?.userId ?? user?.id ?? null;

        const headers = {
          headers: { Authorization: `Bearer ${authToken}` },
        };

        if (!resolvedPartnerId && userId) {
          const partnerRes = await axios.post(
            `${API}/partner`,
            { user_id: Number(userId) },
            headers
          );
          resolvedPartnerId =
            partnerRes.data?.id ?? partnerRes.data?.data?.id ?? null;
        }

        if (!resolvedPartnerId) {
          if (!cancelled) {
            setError("Unable to identify partner profile.");
            setLoading(false);
          }
          return;
        }

        if (!cancelled) {
          setPartnerId(resolvedPartnerId);
        }

        const [rmResult, leadsResult] = await Promise.allSettled([
          axios.post(`${API}/get-rm`, { id: Number(resolvedPartnerId) }, headers),
          secureClient.post(
            "/partner/leads",
            { partner_id: Number(resolvedPartnerId) },
            headers
          ),
        ]);

        if (cancelled) return;

        if (rmResult.status === "fulfilled") {
          setRm(rmResult.value.data?.data || null);
        } else if (rmResult.reason?.response?.status === 404) {
          setRm(null);
        } else {
          setError(
            rmResult.reason?.response?.data?.message ||
              "Failed to load your TieVista RM details."
          );
        }

        if (leadsResult.status === "fulfilled") {
          const raw = leadsResult.value.data;
          if (Array.isArray(raw)) {
            setLeads(raw);
          } else if (Array.isArray(raw?.data)) {
            setLeads(raw.data);
          } else {
            setLeads([]);
          }
        } else if (leadsResult.reason?.response?.status === 404) {
          setLeads([]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || "Failed to load RM profile.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [authToken, user]);

  const handleSharingChange = async (lead, nextSharing) => {
    const previousSharing = String(lead.sharing || "N").toUpperCase();
    if (previousSharing === nextSharing || !authToken) return;

    setError("");
    setSavingLeadId(lead.id);

    // Update UI immediately
    setLeads((prev) =>
      prev.map((item) =>
        item.id === lead.id ? { ...item, sharing: nextSharing } : item
      )
    );

    try {
      await axios.post(
        `${API}/partner/lead/sharing-status`,
        {
          partner_id: Number(lead.partner_id || partnerId),
          lead_id: Number(lead.id),
          sharing: nextSharing,
        },
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
    } catch (err) {
      // Revert if API update fails
      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id ? { ...item, sharing: previousSharing } : item
        )
      );
      setError(
        err?.response?.data?.message || "Failed to update sharing status."
      );
    } finally {
      setSavingLeadId(null);
    }
  };

  const sharedCount = leads.filter(
    (lead) => String(lead.sharing || "N").toUpperCase() !== "N"
  ).length;

  const rmName = rm?.entity_name || "";
  const rmFirstName = getFirstName(rmName);
  const rmRoleSubtitle = [
    rm?.designation || "Partner Manager",
    rm?.branch || rm?.location,
  ]
    .filter(Boolean)
    .join(" · ");
  const rmContactLine = [
    rm?.contact_no || rm?.phone || rm?.mobile,
    rm?.email,
  ]
    .filter(Boolean)
    .join(" · ");

  const handleCopyEmail = async () => {
    if (!rm?.email) return;
    try {
      await navigator.clipboard.writeText(rm.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const mailtoHref = rm?.email
    ? `mailto:${encodeURIComponent(rm.email)}?subject=${encodeURIComponent(
        askSubject || "Partner Query via TieVista"
      )}&body=${encodeURIComponent(askMessage || "")}`
    : "#";

  return (
    <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Page Header */}
        <header>
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-slate-500">
            MY TIEVISTA RM
          </p>
          <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-1">
            {loading
              ? "Loading your TieVista RM..."
              : rmName
              ? `${rmName} works with you`
              : "Your TieVista RM works with you"}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-500 mt-2 max-w-2xl leading-relaxed">
            {rmName
              ? `You decide, client by client, how much ${rmFirstName} sees. Nothing is shared until you switch it on, and HQ sees only what he sees.`
              : "You decide, client by client, how much your Relationship Manager sees. Nothing is shared until you switch it on."}
          </p>
        </header>

        {error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Main 2-Column Layout */}
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-6 items-start">
          {/* Left Card: Client-by-Client Sharing Table */}
          <section className="bg-white border border-slate-200 rounded-none shadow-xs overflow-hidden">
            <div className="px-6 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="pt-serif text-lg sm:text-xl font-bold text-slate-900">
                {rmName
                  ? `What ${rmFirstName} sees, client by client`
                  : "What your RM sees, client by client"}
              </h2>
              <span className="text-xs sm:text-sm font-medium text-slate-500">
                {sharedCount} of {leads.length} shared
              </span>
            </div>

            <div className="px-5 pb-5">
              <div className="border border-slate-100 rounded-none overflow-x-auto">
                {/* Table Header */}
                <div className="min-w-[600px] grid grid-cols-[minmax(190px,1.35fr)_minmax(115px,0.7fr)_minmax(240px,1.5fr)] items-center gap-4 px-5 py-3 bg-[#FDF4D7]/80 border-b border-[#EFE0AC] text-[11px] font-bold tracking-wider uppercase text-slate-800">
                  <div>CLIENT</div>
                  <div>STAGE</div>
                  <div>SHARING LEVEL</div>
                </div>

                {/* Table Body */}
                <div className="min-w-[600px] divide-y divide-slate-100 bg-white">
                  {loading ? (
                    <div className="p-5 space-y-4">
                      {[1, 2, 3].map((row) => (
                        <div
                          key={row}
                          className="h-12 rounded-none bg-slate-100 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : leads.length === 0 ? (
                    <div className="px-6 py-10 text-center text-sm text-slate-500">
                      No clients found yet. Add prospects or clients to manage RM sharing.
                    </div>
                  ) : (
                    leads.map((lead) => {
                      const stage = getStageInfo(
                        lead.priority_status || lead.lead_status
                      );
                      const tagLabel = [
                        getShortType(lead.lead_type),
                        lead.country_of_residence,
                      ]
                        .filter(Boolean)
                        .join(" · ");
                      const activeSharing = String(lead.sharing || "N").toUpperCase();

                      return (
                        <div
                          key={lead.id}
                          className="grid grid-cols-[minmax(190px,1.35fr)_minmax(115px,0.7fr)_minmax(240px,1.5fr)] items-center gap-4 px-5 py-4 hover:bg-slate-50/60 transition-colors"
                        >
                          {/* CLIENT */}
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#FEF6DB] border border-[#EEDB98] flex items-center justify-center text-xs font-bold text-[#9A710B] shrink-0">
                              {getInitials(lead.lead_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {lead.lead_name || "Unnamed Client"}
                              </p>
                              {tagLabel && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-none bg-[#FEF7E0] border border-[#EFE0AE] text-[10px] font-bold uppercase tracking-wide text-[#9D740E]">
                                  {tagLabel}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* STAGE */}
                          <div>
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${stage.style}`}
                            >
                              {stage.label}
                            </span>
                          </div>

                          {/* SHARING LEVEL */}
                          <div>
                            <div
                              className="inline-flex items-center p-1 rounded-none bg-slate-100/90 border border-slate-200/70 gap-0.5"
                              role="group"
                              aria-label={`Sharing level for ${lead.lead_name || "client"}`}
                            >
                              {SHARING_OPTIONS.map((option) => {
                                const isActive = activeSharing === option.value;
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    disabled={savingLeadId === lead.id}
                                    onClick={() => handleSharingChange(lead, option.value)}
                                    className={`px-3 py-1 rounded-none text-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                                      isActive
                                        ? "bg-white text-slate-900 font-semibold shadow-xs border border-slate-200/80"
                                        : "text-slate-600 hover:text-slate-900 font-medium border border-transparent"
                                    }`}
                                  >
                                    {option.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Right Card: Your TieVista RM */}
          <aside className="bg-white border border-slate-200 rounded-none shadow-xs p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="pt-serif text-lg sm:text-xl font-bold text-slate-900">
                Your TieVista RM
              </h2>
              <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-medium text-slate-600 whitespace-nowrap">
                {rm ? "Mapped by HQ" : loading ? "Checking..." : "Unassigned"}
              </span>
            </div>

            {loading ? (
              <div className="mt-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-full bg-slate-100 animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 rounded-none bg-slate-100 animate-pulse" />
                    <div className="h-3 w-44 rounded-none bg-slate-100 animate-pulse" />
                    <div className="h-3 w-40 rounded-none bg-slate-100 animate-pulse" />
                  </div>
                </div>
                <div className="h-9 w-28 rounded-none bg-slate-100 animate-pulse" />
              </div>
            ) : rm ? (
              <>
                <div className="mt-5 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-[#E0B12D] text-slate-900 flex items-center justify-center text-base font-bold shrink-0">
                    {getInitials(rm.entity_name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="pt-serif text-lg font-bold text-slate-900 truncate">
                      {rm.entity_name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {rmRoleSubtitle}
                    </p>
                    {rmContactLine && (
                      <p className="text-xs text-slate-700 mt-1 break-all">
                        {rmContactLine}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAskSubject("");
                    setAskMessage("");
                    setAskModalOpen(true);
                  }}
                  className="btn-gold mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-none text-sm shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ask {rmFirstName}</span>
                </button>
              </>
            ) : (
              <div className="mt-5 rounded-none border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
                No Relationship Manager is currently assigned to your partner profile. HQ will map your RM here once assigned.
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Quick Ask RM Modal */}
      {askModalOpen && rm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-none bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Contact Relationship Manager
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  Ask {rm.entity_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAskModalOpen(false)}
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rm.email && (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-none bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0 text-xs text-slate-700">
                  <Mail className="w-4 h-4 text-[#D59D1C] shrink-0" />
                  <span className="truncate font-medium">{rm.email}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 shrink-0 cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={askSubject}
                  onChange={(e) => setAskSubject(e.target.value)}
                  placeholder={`Question for ${rmFirstName}`}
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={askMessage}
                  onChange={(e) => setAskMessage(e.target.value)}
                  placeholder={`Write your note for ${rmFirstName}...`}
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] resize-none"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAskModalOpen(false)}
                className="px-4 py-2 rounded-none border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              {rm.email && (
                <a
                  href={mailtoHref}
                  onClick={() => setAskModalOpen(false)}
                  className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-none text-xs cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Open Email Draft</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RMPartnerProfile;
