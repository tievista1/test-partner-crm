import { useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { useAuth } from "../../customHooks/useAuth.js";

const PIPELINE_STAGES = [
  "Identified",
  "Contacted",
  "Discovery",
  "CEO meeting",
  "Agreement",
  "Empanelled",
  "Lost",
];

const INITIAL_PIPELINE_PARTNERS = [
  {
    id: 1,
    name: "Gaurav Sethi",
    summary: "Real estate consultant with ARN",
    city: "Lower Parel, Mumbai",
    stage: "Identified",
    tags: ["Real estate funds"],
    touches: 0,
    lastTouchLabel: "none yet",
    nextStep: "First call in 2 days",
    logs: [],
  },
  {
    id: 2,
    name: "Zoya Merchant",
    summary: "Ex-360 ONE, starting own practice",
    city: "Colaba, Mumbai",
    stage: "Contacted",
    tags: ["AIF & PMS shelf", "CEO access"],
    touches: 2,
    lastTouchLabel: "last yesterday",
    nextStep: "Discovery meeting tomorrow",
    logs: [
      {
        id: 202,
        type: "Call",
        date: "Yesterday",
        nextStep: "Discovery meeting tomorrow",
        note: "Confirmed discovery meeting slot and AIF/PMS deck.",
      },
      {
        id: 201,
        type: "Email",
        date: "4 days ago",
        nextStep: "Schedule intro call",
        note: "Shared TieVista partner overview.",
      },
    ],
  },
  {
    id: 3,
    name: "Arun Pillai",
    summary: "IFA, 12 years in practice",
    city: "Thane",
    stage: "Contacted",
    tags: ["MF platform"],
    touches: 1,
    lastTouchLabel: "last 9 days ago",
    nextStep: "-",
    logs: [
      {
        id: 301,
        type: "WhatsApp",
        date: "9 days ago",
        nextStep: "Call next week",
        note: "Expressed interest in MF platform.",
      },
    ],
  },
  {
    id: 4,
    name: "Sameer Kapoor",
    summary: "CA practice with ARN",
    city: "Andheri, Mumbai",
    stage: "Discovery",
    tags: ["MF platform", "Back office"],
    touches: 2,
    lastTouchLabel: "last 3 days ago",
    nextStep: "Send partner deck and payout grid",
    logs: [
      {
        id: 402,
        type: "Meeting",
        date: "3 days ago",
        nextStep: "Send partner deck and payout grid",
        note: "Walked through back-office reporting and onboarding flow.",
      },
      {
        id: 401,
        type: "Call",
        date: "8 days ago",
        nextStep: "In-person discovery",
        note: "Initial intro call on MF distribution setup.",
      },
    ],
  },
  {
    id: 5,
    name: "Manoj Tiwari",
    summary: "MFD, works through a national distributor",
    city: "Borivali, Mumbai",
    stage: "Discovery",
    tags: ["Payout clarity"],
    touches: 1,
    lastTouchLabel: "last 24d ago",
    nextStep: "Revisit after month-end",
    logs: [
      {
        id: 501,
        type: "Call",
        date: "24 days ago",
        nextStep: "Revisit after month-end",
        note: "Asked for payout comparison after month-end closing.",
      },
    ],
  },
  {
    id: 6,
    name: "Rahul Khanna",
    summary: "Ex-private banker (Kotak Private), own practice since 2025",
    city: "Juhu, Mumbai",
    stage: "CEO meeting",
    tags: ["AIF & PMS shelf", "GIFT City"],
    touches: 4,
    lastTouchLabel: "last 2 days ago",
    nextStep: "CEO meeting with founder in 3 days",
    logs: [
      {
        id: 604,
        type: "Meeting",
        date: "2 days ago",
        nextStep: "CEO meeting with founder in 3 days",
        note: "Reviewed GIFT City and PMS allocation requirements.",
      },
      {
        id: 603,
        type: "WhatsApp",
        date: "6 days ago",
        nextStep: "Fix founder meeting",
        note: "Shared available slots for CEO call.",
      },
    ],
  },
  {
    id: 7,
    name: "Ritu Malhotra",
    summary: "Ex-Nuvama RM, independent since 2024",
    city: "Powai, Mumbai",
    stage: "Agreement",
    tags: ["Payout clarity", "Deals"],
    touches: 3,
    lastTouchLabel: "last yesterday",
    nextStep: "Agreement signature in 2 days",
    logs: [
      {
        id: 703,
        type: "Email",
        date: "Yesterday",
        nextStep: "Agreement signature in 2 days",
        note: "Sent final empanelment agreement for review.",
      },
      {
        id: 702,
        type: "Call",
        date: "5 days ago",
        nextStep: "Share agreement draft",
        note: "Aligned on payout terms and deal desk access.",
      },
    ],
  },
];

const getStageBadgeStyle = (stage) => {
  if (stage === "CEO meeting" || stage === "Agreement") {
    return "bg-rose-50 border-rose-200 text-rose-700";
  }
  if (stage === "Empanelled") {
    return "bg-emerald-50 border-emerald-200 text-emerald-700";
  }
  if (stage === "Lost") {
    return "bg-slate-100 border-slate-200 text-slate-600";
  }
  return "bg-[#FEF6DB] border-[#EFE0AE] text-[#8E6607]";
};

const getStorageKey = (userId) => `rm_pipeline_partners_${userId || "default"}`;

const SOURCE_OPTIONS = [
  "Referral",
  "LinkedIn",
  "Industry event",
  "Inbound",
  "Cold outreach",
  "Other",
];

const HEAT_OPTIONS = ["Hot", "Warm", "Cold"];

const TIEVISTA_NEEDS = [
  "AIF & PMS shelf",
  "GIFT City",
  "Research support",
  "MF platform",
  "Back office",
  "Deals",
  "Payout clarity",
  "CEO access",
  "Real estate funds",
  "Bonds",
  "Private credit",
  "Portfolio reviews",
];

const AddPipelinePartner = ({ onClose, onAddPartner }) => {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [background, setBackground] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("Referral");
  const [bookSize, setBookSize] = useState("");
  const [heat, setHeat] = useState("Warm");
  const [selectedNeeds, setSelectedNeeds] = useState([]);

  const toggleNeed = (need) => {
    setSelectedNeeds((prev) =>
      prev.includes(need) ? prev.filter((item) => item !== need) : [...prev, need]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    onAddPartner({
      id: Date.now(),
      name: cleanName,
      summary: background.trim() || "Prospective partner",
      city: city.trim(),
      email: email.trim(),
      source,
      bookSize: bookSize.trim(),
      heat,
      stage: "Identified",
      tags: selectedNeeds,
      touches: 0,
      lastTouchLabel: "none yet",
      nextStep: "-",
      logs: [],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-6 poppins-sans">
      <div className="w-full max-w-[680px] rounded-none bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="pt-serif text-2xl font-bold text-slate-900">
              Add a pipeline partner
            </h2>
            <p className="poppins-sans text-xs sm:text-sm text-slate-500 mt-1">
              Someone you want to bring on as a TieVista partner.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-4">
            {/* Name & City */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  NAME<span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  CITY
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>
            </div>

            {/* Background & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  BACKGROUND
                </label>
                <input
                  type="text"
                  value={background}
                  onChange={(e) => setBackground(e.target.value)}
                  placeholder="e.g. Ex-private banker, CA with ARN, IFA"
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  EMAIL
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. name@example.com"
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>
            </div>

            {/* Source & Book Size */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  SOURCE
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full rounded-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                >
                  {SOURCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-1.5">
                  BOOK SIZE (AS STATED)
                </label>
                <input
                  type="text"
                  value={bookSize}
                  onChange={(e) => setBookSize(e.target.value)}
                  placeholder="e.g. ₹60 Cr"
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>
            </div>

            {/* Heat */}
            <div>
              <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-2">
                HEAT
              </label>
              <div className="flex flex-wrap gap-2">
                {HEAT_OPTIONS.map((option) => {
                  const isActive = heat === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setHeat(option)}
                      className={`px-4 py-1.5 rounded-none border text-xs transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[#E0B12D] border-[#D59D1C] text-slate-900 font-semibold"
                          : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* What they need from TieVista */}
            <div>
              <label className="block text-[11px] font-semibold tracking-wider uppercase text-slate-600 mb-2">
                WHAT THEY NEED FROM TIEVISTA
              </label>
              <div className="flex flex-wrap gap-2">
                {TIEVISTA_NEEDS.map((need) => {
                  const isSelected = selectedNeeds.includes(need);
                  return (
                    <button
                      key={need}
                      type="button"
                      onClick={() => toggleNeed(need)}
                      className={`px-3.5 py-1.5 rounded-none border text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#FEF6DB] border-[#D59D1C] text-[#8E6607] font-semibold"
                          : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      {need}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2.5 bg-white">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-none border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-gold px-5 py-2.5 rounded-none text-xs cursor-pointer"
            >
              Add to pipeline
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const TouchHistoryModal = ({ partner, onClose }) => {
  const logs = partner?.logs || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 poppins-sans">
      <div className="w-full max-w-3xl rounded-none bg-white border border-slate-200 shadow-xl">
        {/* Header */}
        <div className="px-7 pt-6 pb-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="pt-serif text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {partner?.name} — Touch History
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Full history of interactions and notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close touch history modal"
            className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Table Body */}
        <div className="px-7 py-5 max-h-[60vh] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  WITH
                </th>
                <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  TYPE
                </th>
                <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  DATE
                </th>
                <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  NEXT STEP
                </th>
                <th className="pb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  NOTES
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No interactions logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-4 pr-4 text-xs sm:text-sm font-semibold text-slate-900 whitespace-nowrap">
                      {partner.name}
                    </td>
                    <td className="py-4 pr-4">
                      <span className="inline-block bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-none text-xs font-medium text-slate-700 whitespace-nowrap">
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-4 pr-4 text-xs sm:text-sm text-slate-500 whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td className="py-4 pr-4 text-xs sm:text-sm text-slate-600">
                      {entry.nextStep || partner.nextStep || "-"}
                    </td>
                    <td className="py-4 text-xs sm:text-sm text-slate-600">
                      {entry.note}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-7 py-4 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-none border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const RMPartnerPipeline = () => {
  const { user } = useAuth();
  const storageKey = getStorageKey(user?.userId);

  const [pipelinePartners, setPipelinePartners] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to initial list
    }
    return INITIAL_PIPELINE_PARTNERS;
  });

  const [searchTerm, setSearchTerm] = useState("");

  // Add Pipeline Partner Modal
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Touch History Modal
  const [historyPartner, setHistoryPartner] = useState(null);

  // Log Touch Modal
  const [touchTarget, setTouchTarget] = useState(null);
  const [touchType, setTouchType] = useState("Call");
  const [touchNote, setTouchNote] = useState("");
  const [touchNextStep, setTouchNextStep] = useState("");

  const persistPartners = (nextList) => {
    setPipelinePartners(nextList);
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextList));
    } catch {
      // Ignore storage quota errors cleanly
    }
  };

  const handleStageChange = (partnerId, nextStage) => {
    const nextList = pipelinePartners.map((p) =>
      p.id === partnerId ? { ...p, stage: nextStage } : p
    );
    persistPartners(nextList);
  };

  const handleAddPartner = (createdPartner) => {
    persistPartners([createdPartner, ...pipelinePartners]);
  };

  const handleOpenTouchModal = (partner) => {
    setTouchTarget(partner);
    setTouchType("Call");
    setTouchNote("");
    setTouchNextStep(partner.nextStep === "-" ? "" : partner.nextStep || "");
  };

  const handleSaveTouch = (e) => {
    e.preventDefault();
    if (!touchTarget || !touchNote.trim()) return;

    const logEntry = {
      id: Date.now(),
      type: touchType,
      note: touchNote.trim(),
      nextStep: touchNextStep.trim() || touchTarget.nextStep || "-",
      date: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
    };

    const nextList = pipelinePartners.map((p) =>
      p.id === touchTarget.id
        ? {
            ...p,
            touches: (p.touches || 0) + 1,
            lastTouchLabel: "last today",
            nextStep: touchNextStep.trim() || p.nextStep || "-",
            logs: [logEntry, ...(p.logs || [])],
          }
        : p
    );

    persistPartners(nextList);
    setTouchTarget(null);
    setTouchNote("");
  };

  const query = searchTerm.trim().toLowerCase();
  const visiblePartners = pipelinePartners.filter((p) => {
    if (!query) return true;
    return [p.name, p.summary, p.city, ...(p.tags || [])]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(query));
  });

  const openPipelineCount = pipelinePartners.filter(
    (p) => p.stage !== "Empanelled" && p.stage !== "Lost"
  ).length;
  const empanelledCount =
    pipelinePartners.filter((p) => p.stage === "Empanelled").length || 1;
  const lostCount =
    pipelinePartners.filter((p) => p.stage === "Lost").length || 1;

  return (
    <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-slate-500">
              PIPELINE PARTNERS
            </p>
            <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-1">
              {openPipelineCount}{" "}
              {openPipelineCount === 1
                ? "pipeline partner"
                : "pipeline partners"}
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-3xl leading-relaxed">
              Move a card as the conversation moves: drag it, or change the stage
              under the card. Empanelled partners move to Partners; their first
              business marks them active.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="btn-gold inline-flex items-center gap-2 px-4 py-2.5 rounded-none text-xs sm:text-sm shadow-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add pipeline partner</span>
          </button>
        </header>

        {/* Summary Pills + Search Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-slate-100 border border-slate-200/80 text-xs font-medium text-slate-700">
              <span className="w-2 h-2 rounded-none bg-slate-400" />
              November: 4 added
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#FEF6DB] border border-[#EFE0AE] text-xs font-semibold text-[#8E6607]">
              <span className="w-2 h-2 rounded-none bg-[#E0B12D]" />
              {empanelledCount} empanelled
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              <span className="w-2 h-2 rounded-none bg-rose-500" />
              {lostCount} lost
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by name or city"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-none focus:outline-none focus:border-[#E0B12D]"
            />
          </div>
        </div>

        {/* Pipeline Partners Table */}
        <section className="mt-6 bg-white border border-slate-200/90 rounded-none shadow-2xs overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold tracking-wider uppercase text-slate-500">
                <th className="py-4 px-5">PARTNER</th>
                <th className="py-4 px-4">STAGE</th>
                <th className="py-4 px-4">TAGS</th>
                <th className="py-4 px-4">TOUCHES &amp; LAST TOUCH</th>
                <th className="py-4 px-4">NEXT STEP</th>
                <th className="py-4 px-5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiblePartners.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    No pipeline partners match your filter.
                  </td>
                </tr>
              ) : (
                visiblePartners.map((partner) => {
                  const isAgreement = partner.stage === "Agreement";
                  const stageStyle = getStageBadgeStyle(partner.stage);

                  return (
                    <tr
                      key={partner.id}
                      className="hover:bg-slate-50/50 transition-colors"
                    >
                      {/* PARTNER */}
                      <td className="py-4 px-5 align-middle">
                        <p className="text-sm font-semibold text-slate-900">
                          {partner.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[partner.summary, partner.city]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>

                      {/* STAGE */}
                      <td className="py-4 px-4 align-middle">
                        <select
                          value={partner.stage}
                          onChange={(e) =>
                            handleStageChange(partner.id, e.target.value)
                          }
                          aria-label={`Stage for ${partner.name}`}
                          className={`px-3 py-1 rounded-none border text-xs font-semibold cursor-pointer focus:outline-none ${stageStyle}`}
                        >
                          {PIPELINE_STAGES.map((stage) => (
                            <option
                              key={stage}
                              value={stage}
                              className="bg-white text-slate-900"
                            >
                              {stage}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* TAGS */}
                      <td className="py-4 px-4 align-middle">
                        <div className="flex flex-wrap gap-1.5 max-w-[200px]">
                          {(partner.tags || []).map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-none bg-[#FEF6DB]/90 border border-[#EFE0AE] text-[11px] font-medium text-[#8E6607] whitespace-nowrap"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* TOUCHES & LAST TOUCH */}
                      <td className="py-4 px-4 align-middle">
                        <div className="flex items-center gap-3 text-xs text-slate-700">
                          <span>
                            {partner.touches}{" "}
                            {partner.touches === 1 ? "touch" : "touches"} ·{" "}
                            {partner.lastTouchLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => setHistoryPartner(partner)}
                            className="font-semibold text-[#C98E10] underline decoration-[#E0B12D] underline-offset-2 hover:text-[#9A710B] cursor-pointer whitespace-nowrap"
                          >
                            Log Touches
                          </button>
                        </div>
                      </td>

                      {/* NEXT STEP */}
                      <td className="py-4 px-4 align-middle text-xs text-slate-700 max-w-[210px]">
                        {partner.nextStep || "-"}
                      </td>

                      {/* ACTIONS */}
                      <td className="py-4 px-5 align-middle text-right">
                        {isAgreement ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleStageChange(partner.id, "Empanelled")
                            }
                            className="btn-gold px-3.5 py-2 rounded-none text-xs leading-tight cursor-pointer"
                          >
                            Mark
                            <br />
                            empanelled
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenTouchModal(partner)}
                            className="px-3.5 py-1.5 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            + Log Touch
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      </div>

      {/* Add Pipeline Partner Modal */}
      {addModalOpen && (
        <AddPipelinePartner
          onClose={() => setAddModalOpen(false)}
          onAddPartner={handleAddPartner}
        />
      )}

      {/* Touch History Modal */}
      {historyPartner && (
        <TouchHistoryModal
          partner={historyPartner}
          onClose={() => setHistoryPartner(null)}
        />
      )}

      {/* Log Touch Modal */}
      {touchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-none bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Log Touch
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  {touchTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTouchTarget(null)}
                aria-label="Close touch modal"
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {touchTarget.logs?.length > 0 && (
              <div className="mt-3 max-h-28 overflow-y-auto space-y-1.5 border-b border-slate-100 pb-3">
                {touchTarget.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-xs text-slate-600 flex justify-between gap-2"
                  >
                    <span>
                      <strong className="text-slate-800">{entry.type}:</strong>{" "}
                      {entry.note}
                    </span>
                    <span className="text-slate-400 shrink-0">{entry.date}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveTouch} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Channel
                </label>
                <select
                  value={touchType}
                  onChange={(e) => setTouchType(e.target.value)}
                  className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                >
                  <option value="Call">Call</option>
                  <option value="Meeting">Meeting</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Email">Email</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note *
                </label>
                <textarea
                  rows={3}
                  required
                  value={touchNote}
                  onChange={(e) => setTouchNote(e.target.value)}
                  placeholder="Summary of conversation..."
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Next Step
                </label>
                <input
                  type="text"
                  value={touchNextStep}
                  onChange={(e) => setTouchNextStep(e.target.value)}
                  placeholder="Optional next step"
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setTouchTarget(null)}
                  className="px-4 py-2 rounded-none border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-gold px-4 py-2 rounded-none text-xs cursor-pointer"
                >
                  Save touch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RMPartnerPipeline;
