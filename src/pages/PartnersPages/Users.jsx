import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  Search,
  ChevronDown,
  Plus,
  RefreshCw,
  User,
  MapPin,
  Building2,
  Calendar,
  X,
  Filter,
} from "lucide-react";
import secureClient, { API } from "../../../api/api.js";
import { ProspectClientProfile } from "./ProspectClientProfile.jsx";
import { AddProspectClientForm } from "./AddProspectClientForm.jsx";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

// Initials extractor (e.g. "Rakesh Menon" -> "RM")
const getInitials = (name) => {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Relative date / contact info formatter
const formatRelativeTime = (dateStr) => {
  if (!dateStr) return "Recently";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours <= 1) return "Just now";
    return "Today";
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `Contact ${diffDays} days ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `Contact ${diffMonths} ${diffMonths === 1 ? "month" : "months"} ago`;
};

// Financial amounts formatter (e.g. "₹50 Cr lumpsum · ₹50/mo SIP")
const formatFinancials = (lumpsum, sip) => {
  const parts = [];
  if (lumpsum && String(lumpsum).trim() !== "" && String(lumpsum).trim() !== "0") {
    const val = String(lumpsum).trim();
    parts.push(val.startsWith("₹") ? `${val} lumpsum` : `₹${val} lumpsum`);
  }
  if (sip && String(sip).trim() !== "" && String(sip).trim() !== "0") {
    const val = String(sip).trim();
    parts.push(val.startsWith("₹") ? `${val}/mo SIP` : `₹${val}/mo SIP`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
};

// Stage badge formatting and styling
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

// Short investor type label
const getShortType = (type) => {
  if (!type) return "";
  const t = String(type).trim();
  if (t.toLowerCase() === "non-resident indian" || t.toLowerCase() === "nri") return "NRI";
  if (t.toLowerCase() === "resident individual" || t.toLowerCase() === "resident") return "Resident";
  if (t.toLowerCase() === "hindu undivided family" || t.toLowerCase() === "huf") return "HUF";
  return t;
};

// ═════════════════════════════════════════════════════════════════════════════
// MAIN USERS COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

const Users = () => {
  const [partnerId, setPartnerId] = useState(1);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Filter dropdown: "CLIENT" ("Clients") vs "PROSPECT" ("Prospects") vs "ALL" ("All leads")
  // "Clients" -> "CLIENT" and "Prospects" -> "PROSPECT"
  const [leadFilter, setLeadFilter] = useState("ALL");

  // Other filters state matching the screenshot
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("All stages");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [sortBy, setSortBy] = useState("Last contact");

  // Lead detail view & Modal state
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // ── Decode partnerId from JWT token on mount ─────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem("token");
    let pId = 1;
    if (token) {
      try {
        const decoded = jwtDecode(token);
        pId = Number(decoded?.partnerId || decoded?.id || 1);
      } catch (e) {
        console.error("Token decoding error:", e);
      }
    }
    setPartnerId(pId);
  }, []);

  // ── Fetch Leads based on selected dropdown filter ────────────────────────
  // APIs used:
  // 1. router.post('/partner/leads', secureRequest, getLeadByPartnerIdController)
  // 2. router.post('/partner/leads/clients', getLeadByIdandPartnerIdClientController)
  // 3. router.post('/partner/leads/prospects', getLeadByIdandPartnerIdProspectController)
  const fetchLeads = async (currentFilter = leadFilter, pId = partnerId) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      let data = [];

      if (currentFilter === "CLIENT") {
        // router.post('/partner/leads/clients', getLeadByIdandPartnerIdClientController)
        const res = await axios.post(
          `${API}/partner/leads/clients`,
          { partner_id: Number(pId) },
          headers
        );
        if (Array.isArray(res.data)) {
          data = res.data;
        }
      } else if (currentFilter === "PROSPECT") {
        // router.post('/partner/leads/prospects', getLeadByIdandPartnerIdProspectController)
        const res = await axios.post(
          `${API}/partner/leads/prospects`,
          { partner_id: Number(pId) },
          headers
        );
        if (Array.isArray(res.data)) {
          data = res.data;
        }
      } else {
        // "ALL": router.post('/partner/leads', secureRequest, getLeadByPartnerIdController)
        try {
          const res = await secureClient.post(
            "/partner/leads",
            { partner_id: Number(pId) },
            headers
          );
          if (Array.isArray(res.data)) {
            data = res.data;
          } else if (res.data && Array.isArray(res.data.rows)) {
            data = res.data.rows;
          }
        } catch (secErr) {
          console.warn("secureClient failed, attempting fallback axios request:", secErr);
          const res = await axios.post(
            `${API}/partner/leads`,
            { partner_id: Number(pId) },
            headers
          );
          if (Array.isArray(res.data)) {
            data = res.data;
          }
        }
      }

      setLeads(data);
    } catch (err) {
      console.error(`Failed to fetch leads for filter ${currentFilter}:`, err);
      setErrorMsg("Failed to load records. Please try again.");
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  // Trigger fetch whenever partnerId or leadFilter changes
  useEffect(() => {
    if (partnerId) {
      fetchLeads(leadFilter, partnerId);
    }
  }, [leadFilter, partnerId]);

  // Reset all filters
  const handleClearFilters = () => {
    setSearchQuery("");
    setStageFilter("All stages");
    setTypeFilter("All types");
    setSortBy("Last contact");
  };

  // ── Filter & Sort Logic ──────────────────────────────────────────────────
  const filteredList = useMemo(() => {
    let result = [...leads];

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((item) => {
        const name = (item.lead_name || "").toLowerCase();
        const city = (item.address || "").toLowerCase();
        const country = (item.country_of_residence || "").toLowerCase();
        const phone = (item.contact_no || "").toLowerCase();
        const referrer = (item.source_by || item.source || "").toLowerCase();
        const email = (item.email || "").toLowerCase();
        return (
          name.includes(q) ||
          city.includes(q) ||
          country.includes(q) ||
          phone.includes(q) ||
          referrer.includes(q) ||
          email.includes(q)
        );
      });
    }

    // Stage filter
    if (stageFilter !== "All stages") {
      result = result.filter((item) => {
        const stage = getStageInfo(item.priority_status).label;
        return stage.toLowerCase() === stageFilter.toLowerCase();
      });
    }

    // Investor type filter
    if (typeFilter !== "All types") {
      result = result.filter((item) => {
        const t = (item.lead_type || "").toLowerCase();
        const filterT = typeFilter.toLowerCase();
        return t.includes(filterT) || (filterT === "nri" && t.includes("non-resident"));
      });
    }

    // Sort order
    result.sort((a, b) => {
      if (sortBy === "Name (A-Z)") {
        return (a.lead_name || "").localeCompare(b.lead_name || "");
      }
      if (sortBy === "Name (Z-A)") {
        return (b.lead_name || "").localeCompare(a.lead_name || "");
      }
      if (sortBy === "Expected (High to Low)" || sortBy === "Expected (Low to High)") {
        const parseVal = (str) => {
          if (!str) return 0;
          const match = String(str).match(/[\d.]+/);
          const num = match ? parseFloat(match[0]) : 0;
          if (/cr/i.test(str)) return num * 10000000;
          if (/l/i.test(str)) return num * 100000;
          if (/k/i.test(str)) return num * 1000;
          return num;
        };
        const aVal = parseVal(a.Lumpsum_available) + parseVal(a.monthly_sip) * 12;
        const bVal = parseVal(b.Lumpsum_available) + parseVal(b.monthly_sip) * 12;
        return sortBy === "Expected (High to Low)" ? bVal - aVal : aVal - bVal;
      }
      if (sortBy === "Recently added") {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      // Default: "Last contact" (most recent first)
      const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return bTime - aTime;
    });

    return result;
  }, [leads, searchQuery, stageFilter, typeFilter, sortBy]);

  // Dynamic header text based on leadFilter
  const headerSubtitle =
    leadFilter === "CLIENT" ? "CLIENTS" : leadFilter === "PROSPECT" ? "PROSPECTS" : "LEADS";
  const headerCountLabel =
    leadFilter === "CLIENT" ? "clients" : leadFilter === "PROSPECT" ? "prospects" : "leads";
  const tableColumnLabel =
    leadFilter === "CLIENT" ? "CLIENT" : leadFilter === "PROSPECT" ? "PROSPECT" : "CLIENT / PROSPECT";
  const emptyTitle =
    leadFilter === "CLIENT"
      ? "No clients found"
      : leadFilter === "PROSPECT"
        ? "No prospects found"
        : "No leads found";
  const emptySubtext =
    leadFilter === "CLIENT"
      ? "Clear filters to see your client list."
      : leadFilter === "PROSPECT"
        ? "Clear filters to see your prospect list."
        : "Clear filters to see your leads list.";

  // ── If a lead is selected, render ProspectClientProfile ──────────────────
  if (selectedLeadId) {
    return (
      <ProspectClientProfile
        prospectId={selectedLeadId}
        onBack={() => {
          setSelectedLeadId(null);
          fetchLeads(leadFilter, partnerId);
        }}
      />
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER UI MATCHING SCREENSHOT EXACTLY
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-50/50 p-6 md:p-8 font-['Poppins',sans-serif]">
      <div className="max-w-7xl mx-auto">
        {/* ── Top Header Section ────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            {/* Small uppercase subtitle matching screenshot */}
            <div className="text-[11px] font-bold text-slate-500 tracking-wider uppercase mb-1">
              {headerSubtitle}
            </div>
            {/* Big serif title matching screenshot (e.g. "0 clients") */}
            <h1 className="text-[34px] font-bold text-slate-900 pt-serif tracking-tight leading-none">
              {filteredList.length} {headerCountLabel}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchLeads(leadFilter, partnerId)}
              title="Refresh"
              className="p-2 rounded-none border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#D59D1C]" : ""}`} />
            </button>

            {/* Add Button */}
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 bg-[#0F2942] hover:bg-[#16385a] text-white px-4 py-2 rounded-none text-xs font-semibold transition-colors shadow-2xs cursor-pointer select-none"
            >
              <Plus className="w-4 h-4" />
              <span>
                {leadFilter === "CLIENT"
                  ? "Add client"
                  : leadFilter === "PROSPECT"
                    ? "Add prospect"
                    : "Add lead"}
              </span>
            </button>
          </div>
        </div>

        {/* ── Search & Filter Bar ──────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 mb-6">
          {/* Search Input with Magnifying Glass */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, city, phone, referrer..."
              className="w-full bg-white border border-slate-200/90 rounded-none pl-10 pr-9 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D] shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns on the right */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* ── DROPDOWN ON LEFT-SIDE OF "All stages" ───────────────────── */}
            {/* "Clients" -> "CLIENT" and "Prospects" -> "PROSPECT" and "All leads" -> "ALL" */}
            <div className="relative">
              <select
                name="lead_status"
                value={leadFilter}
                onChange={(e) => setLeadFilter(e.target.value)}
                className="appearance-none bg-white border border-slate-200/90 rounded-none pl-3.5 pr-8 py-2 text-[13px] font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
              >
                <option value="ALL">All leads</option>
                <option value="CLIENT">Clients</option>
                <option value="PROSPECT">Prospects</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* ── All stages Dropdown ───────────────────────────────────── */}
            <div className="relative">
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="appearance-none bg-white border border-slate-200/90 rounded-none pl-3.5 pr-8 py-2 text-[13px] font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
              >
                <option value="All stages">All stages</option>
                <option value="Lead">Lead</option>
                <option value="Met">Met</option>
                <option value="Proposal shared">Proposal shared</option>
                <option value="Docs & KYC">Docs & KYC</option>
                <option value="Ready to invest">Ready to invest</option>
                <option value="Handed over">Handed over</option>
                <option value="Lost">Lost</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* ── All types Dropdown ────────────────────────────────────── */}
            <div className="relative">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="appearance-none bg-white border border-slate-200/90 rounded-none pl-3.5 pr-8 py-2 text-[13px] font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
              >
                <option value="All types">All types</option>
                <option value="Resident">Resident</option>
                <option value="NRI">NRI</option>
                <option value="HUF">HUF</option>
                <option value="Minor">Minor</option>
                <option value="Corporate">Corporate / Company</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* ── Last contact Sort Dropdown ────────────────────────────── */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none bg-white border border-slate-200/90 rounded-none pl-3.5 pr-8 py-2 text-[13px] font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
              >
                <option value="Last contact">Last contact</option>
                <option value="Name (A-Z)">Name (A-Z)</option>
                <option value="Name (Z-A)">Name (Z-A)</option>
                <option value="Expected (High to Low)">Expected (High to Low)</option>
                <option value="Expected (Low to High)">Expected (Low to High)</option>
                <option value="Recently added">Recently added</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* ── Table Card Container matching screenshot ─────────────────── */}
        <div className="bg-white rounded-none border border-slate-200 shadow-2xs overflow-hidden">
          {/* Header Banner: Warm cream/pale yellow bar */}
          <div className="bg-[#FFF8DB] border-b border-[#F5E6A3]/70 px-6 py-3.5 grid grid-cols-12 gap-4 text-[11px] font-bold text-black tracking-wider uppercase select-none">
            <div className="col-span-12 sm:col-span-4 lg:col-span-4">
              {tableColumnLabel}
            </div>
            <div className="hidden sm:block sm:col-span-2 lg:col-span-2">STAGE</div>
            <div className="hidden sm:block sm:col-span-3 lg:col-span-3">EXPECTED</div>
            <div className="hidden sm:block sm:col-span-2 lg:col-span-2">LAST CONTACT</div>
            <div className="hidden sm:block sm:col-span-1 lg:col-span-1">KYC</div>
          </div>

          {/* Table Body */}
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center text-center px-4">
              <RefreshCw className="w-7 h-7 text-[#D59D1C] animate-spin mb-3" />
              <p className="text-sm font-medium text-slate-600">
                Loading {headerCountLabel}...
              </p>
            </div>
          ) : filteredList.length === 0 ? (
            /* Empty State matching screenshot */
            <div className="py-24 flex flex-col items-center justify-center text-center px-4">
              <h3 className="text-base font-bold text-slate-900 mb-1">{emptyTitle}</h3>
              <p className="text-sm text-slate-500">
                {searchQuery || stageFilter !== "All stages" || typeFilter !== "All types" ? (
                  <span>
                    {emptySubtext}{" "}
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-[#D59D1C] hover:underline font-semibold ml-1 cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </span>
                ) : (
                  emptySubtext
                )}
              </p>
            </div>
          ) : (
            /* Populated Lead Rows */
            <div className="divide-y divide-slate-100">
              {filteredList.map((lead) => {
                const stage = getStageInfo(lead.priority_status);
                const shortType = getShortType(lead.lead_type);
                const kycStatus = String(lead.lead_kra_status || "").trim().toUpperCase();
                const isKycValidated = kycStatus === "Y" || kycStatus === "KYC VALIDATED";
                const isKycRegistered = kycStatus === "N" || kycStatus === "KYC REGISTERED";

                return (
                  <div
                    key={lead.id}
                    onClick={() => setSelectedLeadId(lead.id)}
                    className="px-6 py-4 grid grid-cols-12 gap-4 items-center hover:bg-[#FFFDF5]/70 transition-colors cursor-pointer group"
                  >
                    {/* CLIENT / PROSPECT Column */}
                    <div className="col-span-12 sm:col-span-4 lg:col-span-4 flex items-center gap-3.5 min-w-0">
                      {/* Initials Avatar */}
                      <div className="w-10 h-10 rounded-full bg-[#FFF8DB] border border-[#E0B12D]/50 text-[#9C7010] font-bold text-xs flex items-center justify-center shrink-0 uppercase shadow-2xs group-hover:scale-105 transition-transform">
                        {getInitials(lead.lead_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 text-sm group-hover:text-[#D59D1C] transition-colors truncate">
                            {lead.lead_name || "Unnamed"}
                          </span>
                          {/* If viewing ALL, show client/prospect indicator */}
                          {leadFilter === "ALL" && lead.lead_status && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-none border border-slate-200 bg-slate-50 text-slate-700 uppercase shrink-0">
                              {lead.lead_status}
                            </span>
                          )}
                          {shortType && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-none border border-amber-200/80 bg-amber-50 text-amber-800 shrink-0">
                              {shortType}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {lead.address ||
                            lead.country_of_residence ||
                            lead.contact_no ||
                            lead.email ||
                            "—"}
                        </p>
                      </div>
                    </div>

                    {/* STAGE Column */}
                    <div className="col-span-6 sm:col-span-2 lg:col-span-2">
                      <span
                        className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${stage.style}`}
                      >
                        {stage.label}
                      </span>
                    </div>

                    {/* EXPECTED Column */}
                    <div className="col-span-6 sm:col-span-3 lg:col-span-3 text-xs text-slate-700 font-medium">
                      {formatFinancials(lead.Lumpsum_available, lead.monthly_sip) || (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>

                    {/* LAST CONTACT Column */}
                    <div className="col-span-6 sm:col-span-2 lg:col-span-2 text-xs text-slate-600">
                      {formatRelativeTime(lead.updatedAt || lead.createdAt)}
                    </div>

                    {/* KYC Column */}
                    <div className="col-span-6 sm:col-span-1 lg:col-span-1">
                      {isKycValidated ? (
                        <span className="inline-flex items-center text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/90 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                          KYC Validated
                        </span>
                      ) : isKycRegistered ? (
                        <span className="inline-flex items-center text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200/90 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                          KYC Registered
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                          KYC Pending
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Add Prospect / Client Modal ───────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-none w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 relative">
            <AddProspectClientForm
              onClose={() => setShowAddModal(false)}
              onSuccess={() => {
                setShowAddModal(false);
                fetchLeads(leadFilter, partnerId);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
