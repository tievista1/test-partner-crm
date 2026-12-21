import React, { useState, useEffect } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  ChevronLeft,
  ChevronDown,
  Check,
  FileText,
  ArrowRight,
  Send,
  Download,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { API } from "../../../api/api.js";
import KYCIndividual from "./KYCIndividual.jsx";
import KYCNonIndividual from "./KYCNonIndividual.jsx";

// Forms definition matching the design
const AVAILABLE_FORMS = [
  {
    id: "kyc",
    title: "KYC application (individual)",
    description:
      "CKYC / KRA form for first-time investors or KYC updates, with distributor IPV.",
    status: "2 details to fill",
    statusColor: "text-[#D59D1C]",
    fields: ["Aadhaar / ID Proof Number", "In-Person Verification (IPV) Date"],
  },
  {
    id: "kyc-non-individual",
    title: "KYC application (non-individual)",
    description:
      "CKYC / KRA form for legal entities & non-individuals, including Annexure A2 related person.",
    status: "Entity + A2 fillable",
    statusColor: "text-[#D59D1C]",
    fields: ["Entity PAN", "Entity Constitution Type"],
  },
];

const DocumentForms = ({ lead: propLead, onBack: propOnBack }) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Selected lead from prop, router state, or dropdown
  const initialLead = propLead || location.state?.lead || null;

  const [partnerId, setPartnerId] = useState(null);
  const [leadsList, setLeadsList] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || null);
  const [selectedLead, setSelectedLead] = useState(initialLead);

  // Stepper state: 1 = Choose form, 2 = Complete details, 3 = Review & send
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedFormId, setSelectedFormId] = useState("kyc");
  const [formData, setFormData] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // 1. Resolve Partner ID from JWT
  useEffect(() => {
    const token = localStorage.getItem("token");
    let pId = null;
    if (token) {
      try {
        const decoded = jwtDecode(token);
        pId = decoded?.partnerId || decoded?.id;
      } catch (err) {
        console.error("Token decode error:", err);
      }
    }
    const finalId = pId || 1;
    setPartnerId(finalId);
    fetchLeads(finalId);
  }, []);

  // 2. Fetch Prospects and Clients via API
  const fetchLeads = async (pId) => {
    try {
      setLeadsLoading(true);
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      const [prospectsRes, clientsRes] = await Promise.allSettled([
        axios.post(`${API}/partner/leads/prospects`, { partner_id: Number(pId) }, headers),
        axios.post(`${API}/partner/leads/clients`, { partner_id: Number(pId) }, headers),
      ]);

      let combined = [];
      if (prospectsRes.status === "fulfilled" && Array.isArray(prospectsRes.value.data)) {
        combined = [...combined, ...prospectsRes.value.data];
      }
      if (clientsRes.status === "fulfilled" && Array.isArray(clientsRes.value.data)) {
        combined = [...combined, ...clientsRes.value.data];
      }

      // Deduplicate by id
      const map = new Map();
      combined.forEach((item) => {
        if (item && item.id && !map.has(item.id)) {
          map.set(item.id, item);
        }
      });
      const list = Array.from(map.values());
      setLeadsList(list);

      // Set initial selected lead if not already chosen
      if (initialLead?.id) {
        setSelectedLeadId(initialLead.id);
        setSelectedLead(initialLead);
      } else if (list.length > 0) {
        setSelectedLeadId(list[0].id);
        setSelectedLead(list[0]);
      }
    } catch (err) {
      console.error("Failed to fetch leads for DocumentForms:", err);
    } finally {
      setLeadsLoading(false);
    }
  };

  // Handle lead change from dropdown
  const handleSelectLead = (e) => {
    const newId = Number(e.target.value);
    setSelectedLeadId(newId);
    const found = leadsList.find((l) => Number(l.id) === newId);
    if (found) setSelectedLead(found);
  };

  // Resolve active form object
  const activeForm =
    AVAILABLE_FORMS.find((f) => f.id === selectedFormId) || AVAILABLE_FORMS[0];

  // Lead display properties
  const displayLeadName = selectedLead?.lead_name || "Lakshmi Narayanan";
  const displayLeadType = selectedLead?.lead_type || "Resident Individual";
  const firstName = displayLeadName.trim().split(/\s+/)[0] || "Prospect";

  const handleBack = () => {
    if (propOnBack) {
      propOnBack();
    } else {
      navigate(-1);
    }
  };

  // Handle input change in step 2
  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Handle form send / submit
  const handleCompleteSend = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitSuccess(true);
    }, 800);
  };

  return (
    <div className="min-h-full bg-slate-50 p-4 sm:p-6 lg:p-8 poppins-sans text-black">
      <div className="max-w-7xl mx-auto flex flex-col">
        {/* ── Top Back Button: < Back to Lakshmi ───────────────────────────── */}
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 text-[13px] font-semibold text-black hover:text-[#D59D1C] cursor-pointer transition-colors w-fit mb-5"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to {firstName}</span>
        </button>

        {/* ── Header Area with Stepper ────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-6">
          <div>
            <span className="text-[11px] font-bold tracking-wider uppercase text-black/60 block mb-1">
              FORM FILLER
            </span>
            <h1 className="pt-serif font-bold text-[30px] sm:text-[34px] text-black leading-tight">
              Fill a form
            </h1>
            <p className="text-[14px] text-black/75 font-medium mt-1">
              {displayLeadName} · {displayLeadType}
            </p>
          </div>

          {/* Stepper (1 Choose form, 2 Complete details, 3 Review & send) */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Step 1 */}
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer ${
                currentStep === 1
                  ? "bg-slate-100 font-semibold text-black shadow-2xs"
                  : "text-slate-500 hover:text-black font-medium"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  currentStep === 1
                    ? "bg-[#0f2942] text-white"
                    : "border border-slate-300 text-slate-500"
                }`}
              >
                1
              </span>
              <span>Choose form</span>
            </button>

            {/* Step 2 */}
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer ${
                currentStep === 2
                  ? "bg-slate-100 font-semibold text-black shadow-2xs"
                  : "text-slate-400 hover:text-black font-medium"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  currentStep === 2
                    ? "bg-[#0f2942] text-white"
                    : "border border-slate-300 text-slate-500"
                }`}
              >
                2
              </span>
              <span>Complete details</span>
            </button>

            {/* Step 3 */}
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer ${
                currentStep === 3
                  ? "bg-slate-100 font-semibold text-black shadow-2xs"
                  : "text-slate-400 hover:text-black font-medium"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                  currentStep === 3
                    ? "bg-[#0f2942] text-white"
                    : "border border-slate-300 text-slate-500"
                }`}
              >
                3
              </span>
              <span>
                {activeForm.id === "kyc" || activeForm.id === "kyc-non-individual"
                  ? "Review & download"
                  : "Review & send"}
              </span>
            </button>
          </div>
        </div>

        {/* ── Main White Container Card ───────────────────────────────────── */}
        <div className="bg-white rounded-none border border-slate-200 p-6 sm:p-8 shadow-2xs flex flex-col">
          {/* ── Step 1: Choose Form ────────────────────────────────────────── */}
          {currentStep === 1 && (
            <div className="flex flex-col">
              {/* Prospect Dropdown */}
              <div className="max-w-md mb-6">
                <label className="block text-[13px] font-semibold text-black mb-1.5">
                  Prospect
                </label>
                <div className="relative">
                  <select
                    value={selectedLeadId || ""}
                    onChange={handleSelectLead}
                    disabled={leadsLoading}
                    className="w-full appearance-none border border-slate-200 rounded-none px-3.5 py-2.5 text-[14px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs bg-white cursor-pointer pr-10"
                  >
                    {leadsLoading ? (
                      <option value="">Loading client/prospects...</option>
                    ) : leadsList.length === 0 ? (
                      <option value="">{displayLeadName}</option>
                    ) : (
                      leadsList.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.lead_name} {item.lead_type ? `· ${item.lead_type}` : ""}
                        </option>
                      ))
                    )}
                  </select>
                  <ChevronDown className="w-4 h-4 text-black/60 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Form Cards Grid */}
              <div className="flex flex-col">
                <label className="block text-[13px] font-semibold text-black mb-2.5">
                  Form
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                  {AVAILABLE_FORMS.map((form) => {
                    const isSelected = selectedFormId === form.id;
                    return (
                      <div
                        key={form.id}
                        onClick={() => setSelectedFormId(form.id)}
                        className={`rounded-none border p-4 sm:p-5 flex flex-col justify-between transition-all cursor-pointer relative ${
                          isSelected
                            ? "border-[#E0B12D] ring-2 ring-[#E0B12D]/30 bg-[#F3D34F]/5 shadow-xs"
                            : "border-slate-200 hover:border-[#E0B12D]/60 hover:shadow-2xs bg-white"
                        }`}
                      >
                        <div className="flex flex-col mb-4">
                          <h3 className="font-bold text-[13.5px] leading-snug text-black mb-2">
                            {form.title}
                          </h3>
                          <p className="text-[12px] text-slate-600 leading-relaxed font-normal">
                            {form.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          <span className={`text-[12px] font-semibold ${form.statusColor}`}>
                            {form.status}
                          </span>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-[#E0B12D] text-black flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action footer for Step 1 */}
              <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-100 flex-wrap gap-3">
                <span className="text-[13px] text-black/70 font-medium">
                  Selected: <strong className="text-black">{activeForm.title}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-5 py-2.5 rounded-none shadow-2xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Continue to details</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── Step 2 & Step 3 (KYC): Complete Details & Review & Download ─── */}
          {(currentStep === 2 || currentStep === 3) && activeForm.id === "kyc" && (
            <KYCIndividual
              lead={selectedLead}
              currentStep={currentStep}
              onStepChange={setCurrentStep}
              onBack={() => setCurrentStep(1)}
            />
          )}

          {(currentStep === 2 || currentStep === 3) &&
            activeForm.id === "kyc-non-individual" && (
              <KYCNonIndividual
                lead={selectedLead}
                currentStep={currentStep}
                onStepChange={setCurrentStep}
                onBack={() => setCurrentStep(1)}
              />
            )}

          {currentStep === 2 &&
            activeForm.id !== "kyc" &&
            activeForm.id !== "kyc-non-individual" && (
            <div className="flex flex-col max-w-2xl">
              <div className="mb-5 pb-3 border-b border-slate-100">
                <h2 className="pt-serif font-bold text-[20px] text-black">
                  {activeForm.title}
                </h2>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  Completing details for <strong className="text-black">{displayLeadName}</strong>
                </p>
              </div>

              <div className="flex flex-col gap-4">
                {/* Standard Lead Profile Info (Prefilled) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">
                      Investor Full Name
                    </label>
                    <input
                      type="text"
                      value={selectedLead?.lead_name || ""}
                      readOnly
                      className="border border-slate-200 rounded-none px-3.5 py-2 text-[13.5px] bg-slate-50 text-black shadow-2xs cursor-not-allowed"
                    />
                  </div>

                  <div className="flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">
                      Email Address
                    </label>
                    <input
                      type="text"
                      value={selectedLead?.email || "lakshmi.n@example.com"}
                      readOnly
                      className="border border-slate-200 rounded-none px-3.5 py-2 text-[13.5px] bg-slate-50 text-black shadow-2xs cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Form specific dynamic fields */}
                {activeForm.fields.map((fieldName) => (
                  <div key={fieldName} className="flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">
                      {fieldName} <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder={`Enter ${fieldName.toLowerCase()}`}
                      value={formData[fieldName] || ""}
                      onChange={(e) => handleFieldChange(fieldName, e.target.value)}
                      className="border border-slate-200 rounded-none px-3.5 py-2 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                    />
                  </div>
                ))}
              </div>

              {/* Action footer for Step 2 */}
              <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  ← Back to choose form
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-5 py-2.5 rounded-none shadow-2xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Review & send</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── Step 3: Review & Send ─────────────────────────────────────── */}
          {currentStep === 3 &&
            activeForm.id !== "kyc" &&
            activeForm.id !== "kyc-non-individual" && (
            <div className="flex flex-col max-w-2xl">
              <div className="mb-5 pb-3 border-b border-slate-100">
                <h2 className="pt-serif font-bold text-[20px] text-black">
                  Review & Send Form
                </h2>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  Verify the information before dispatching to client for signature
                </p>
              </div>

              {submitSuccess ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-none p-6 text-center flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h3 className="pt-serif font-bold text-[18px] text-black">
                    Form Generated & Sent!
                  </h3>
                  <p className="text-[13px] text-slate-600 max-w-md">
                    {activeForm.title} has been compiled and emailed to{" "}
                    <strong>{displayLeadName}</strong> for digital e-sign.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitSuccess(false);
                      setCurrentStep(1);
                    }}
                    className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-4 py-2 rounded-none shadow-2xs mt-2 cursor-pointer"
                  >
                    Fill another form
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="bg-slate-50 rounded-none p-4 border border-slate-200 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-black/70">Selected Form:</span>
                      <strong className="text-black">{activeForm.title}</strong>
                    </div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-black/70">Investor:</span>
                      <strong className="text-black">{displayLeadName}</strong>
                    </div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-black/70">Investor Type:</span>
                      <span className="text-black font-medium">{displayLeadType}</span>
                    </div>

                    {Object.entries(formData)
                      .filter(([, v]) => v !== "" && v !== false && v !== null && v !== undefined)
                      .map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between text-[13px] gap-4">
                          <span className="text-black/70">{k}:</span>
                          <span className="text-black font-medium text-right break-all">
                            {typeof v === "boolean" ? "Yes" : String(v)}
                          </span>
                        </div>
                      ))}
                  </div>

                  <div className="flex items-center justify-between mt-6 pt-5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      ← Back to edit details
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleCompleteSend}
                      className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-5 py-2.5 rounded-none shadow-2xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span>{isSubmitting ? "Generating..." : "Submit & Send"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentForms;
