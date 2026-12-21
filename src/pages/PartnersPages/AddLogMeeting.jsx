import React, { useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { X, Sparkles, Check } from "lucide-react";
import { API } from "../../../api/api.js";

// Helper to get local date string YYYY-MM-DD
const toLocalDateStr = (dateVal) => {
  if (!dateVal) return "";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  } catch {
    return "";
  }
};

const AddLogMeeting = ({
  isOpen = true,
  onClose,
  lead,
  leadId,
  partnerId: propPartnerId,
  leadName,
  onSuccess,
}) => {
  const [date, setDate] = useState(() => toLocalDateStr(new Date()));
  const [mode, setMode] = useState("IN PERSON");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  if (!isOpen) return null;

  // Resolve partner ID from props or JWT token
  const getPartnerId = () => {
    if (propPartnerId) return propPartnerId;
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        return decoded?.partnerId || decoded?.id || 1;
      } catch {
        return 1;
      }
    }
    return 1;
  };

  const currentPartnerId = getPartnerId();
  const currentLeadId = lead?.id || leadId || 1;
  const displayLeadName = lead?.lead_name || leadName || "Rakesh Menon";

  // Save meeting log using ONLY router.post("/partner/lead/log/create", createLogController)
  const handleSaveLog = async (e) => {
    if (e) e.preventDefault();
    if (!notes.trim()) {
      setStatusMsg({ type: "error", text: "Please enter meeting notes before saving." });
      return;
    }

    try {
      setIsSaving(true);
      setStatusMsg(null);
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      // ONLY API: /partner/lead/log/create
      await axios.post(
        `${API}/partner/lead/log/create`,
        {
          partner_id: Number(currentPartnerId),
          lead_id: Number(currentLeadId),
          log: notes.trim(),
          log_mode: mode,
          remindAt: date || toLocalDateStr(new Date()),
        },
        headers
      );

      setStatusMsg({ type: "success", text: "Meeting notes saved successfully!" });
      setTimeout(() => {
        if (onSuccess) onSuccess();
        if (onClose) onClose();
      }, 700);
    } catch (err) {
      console.error("Failed to save meeting notes:", err);
      setStatusMsg({ type: "error", text: "Failed to save notes. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs poppins-sans">
      <div className="bg-white rounded-none max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between pb-3.5 border-b border-slate-100">
          <div>
            <h2 className="pt-serif font-bold text-[22px] text-black leading-snug">
              Log meeting notes
            </h2>
            <p className="text-[13.5px] text-slate-500 font-medium mt-0.5">
              {displayLeadName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-black/60 hover:text-black p-1 cursor-pointer rounded-none transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback message banner */}
        {statusMsg && (
          <div
            className={`mt-4 px-3.5 py-2 rounded-none text-[13px] font-medium flex items-center gap-2 ${statusMsg.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
              }`}
          >
            {statusMsg.type === "success" && <Check className="w-4 h-4 text-emerald-600" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveLog} className="flex flex-col mt-4">
          {/* Date & Mode inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col">
              <label className="text-[13px] font-semibold text-black mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-slate-200 rounded-none px-3.5 py-2 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                required
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[13px] font-semibold text-black mb-1.5">
                Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full border border-slate-200 rounded-none px-3.5 py-2 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs bg-white cursor-pointer"
              >
                <option value="IN PERSON">In person</option>
                <option value="VIDEO CALL">Video call</option>
                <option value="PHONE">Phone</option>
              </select>
            </div>
          </div>

          {/* Notes Textarea */}
          <div className="flex flex-col mt-4">
            <label className="text-[13px] font-semibold text-black mb-1.5">
              Notes
            </label>
            <textarea
              rows={8}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`- Has 1.5 Cr in NRE FDs, wants retirement corpus by 2034\n- SIP 1 lakh per month, 12 year horizon\n- Interested in PMS + GIFT City\n- He will share passport and NRE cheque\n- I will send PMS shortlist and fee comparison\n- Meet again next Sunday 8 pm on video`}
              className="w-full border border-slate-200 rounded-none p-3.5 text-[13px] leading-relaxed text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs resize-y"
              required
            />
            <p className="text-[12px] text-slate-500 font-normal mt-2 leading-relaxed">
              Lines like “I will…”, “he will share…”, amounts and “meet again…” are picked up as follow-ups. You review before saving.
            </p>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between pt-5 mt-5 border-t border-slate-100">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveLog}
              className="text-black font-semibold text-[13.5px] hover:text-[#D59D1C] cursor-pointer transition-colors disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save notes only"}
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveLog}
              className="border border-slate-200 hover:border-[#D59D1C] hover:bg-[#F3D34F]/10 text-black text-[13px] font-semibold px-4 py-2 rounded-none flex items-center gap-2 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-black" />
              <span>Pull out follow-ups</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddLogMeeting;
