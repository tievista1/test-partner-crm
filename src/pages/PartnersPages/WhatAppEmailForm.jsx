import React, { useState, useEffect } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { X, Copy, Check, Mail, MessageCircle } from "lucide-react";
import { API } from "../../../api/api.js";

export const WhatAppEmailForm = ({
  isOpen = true,
  onClose,
  lead,
  initialChannel = "email",
  initialTemplate = "followup",
}) => {
  const [channel, setChannel] = useState(initialChannel || "email");
  const [activeTemplate, setActiveTemplate] = useState(initialTemplate || "followup");
  const [fromEmail, setFromEmail] = useState("");
  const [ccEmail, setCcEmail] = useState("");
  const [subject, setSubject] = useState("Checking in");
  const [message, setMessage] = useState("");
  const [addSignature, setAddSignature] = useState(true);
  const [addDisclaimer, setAddDisclaimer] = useState(true);
  const [copied, setCopied] = useState(false);
  const [partner, setPartner] = useState(null);

  // Extract lead info with defaults matching UI
  const leadName = lead?.lead_name || "Lakshmi Narayanan";
  const firstName = leadName.trim().split(/\s+/)[0] || "there";
  const contactNo = lead?.contact_no || "+91 94440 27716";
  const email = lead?.email || "lakshmi.n@example.com";

  // Template definitions
  const TEMPLATES = [
    {
      id: "recap",
      label: "Thank you & recap",
      subject: "Thank you for our meeting · Summary & next steps",
      message: `Dear ${firstName},\n\nThank you for taking the time to speak with me today. It was great discussing your financial goals and portfolio aspirations.\n\nAs discussed, I have noted your requirements and will share the proposed investment strategy shortly.`,
    },
    {
      id: "documents",
      label: "Request documents",
      subject: "Pending onboarding documents for your investment account",
      message: `Dear ${firstName},\n\nHope you are having a productive week. To proceed with setting up your investment portfolio, could you please share copies of the following documents at your convenience?\n\n• PAN card copy\n• Address proof (Aadhaar / Passport / Utility bill ≤ 3 months old)\n• Cancelled cheque or bank statement`,
    },
    {
      id: "meeting",
      label: "Confirm meeting",
      subject: "Confirming our upcoming meeting",
      message: `Dear ${firstName},\n\nLooking forward to our scheduled discussion. Please let me know if the planned time still works for you or if we need to adjust the schedule.`,
    },
    {
      id: "followup",
      label: "Follow-up",
      subject: "Checking in",
      message: `Dear ${firstName},\n\nHope you are doing well. Just checking in after our conversation on 27 Oct about your regular income plans. Would you have 20 minutes this week? I can work around your schedule.`,
    },
    {
      id: "blank",
      label: "Blank",
      subject: "",
      message: `Dear ${firstName},\n\n`,
    },
  ];

  // Fetch partner profile to populate signature dynamically
  useEffect(() => {
    const fetchPartner = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const decoded = jwtDecode(token);
        const id = decoded?.partnerId || decoded?.id;
        if (!id) return;
        const res = await axios.post(
          `${API}/partner`,
          { id },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.data) {
          setPartner(res.data);
          if (res.data.email) {
            setFromEmail((prev) => prev || res.data.email);
          }
        }
      } catch (err) {
        console.error("Failed to load partner details for signature:", err);
      }
    };
    fetchPartner();
  }, []);

  // Sync state whenever modal is opened or props change
  useEffect(() => {
    if (isOpen) {
      const ch = initialChannel || "email";
      const tplId = initialTemplate || "followup";
      setChannel(ch);
      setActiveTemplate(tplId);
      const found = TEMPLATES.find((t) => t.id === tplId) || TEMPLATES[3];
      setSubject(found.subject);
      setMessage(found.message);
    }
  }, [isOpen, initialChannel, initialTemplate, firstName]);

  // Handle template selection
  const handleSelectTemplate = (id) => {
    setActiveTemplate(id);
    const tpl = TEMPLATES.find((t) => t.id === id);
    if (tpl) {
      setSubject(tpl.subject);
      setMessage(tpl.message);
    }
  };

  // Build complete body string
  const buildFullMessage = (includeSig = addSignature, includeDisc = addDisclaimer) => {
    const parts = [message];
    if (includeSig) {
      const sig = [
        "Warm regards,",
        partner?.entity_name || "Karthik Raman",
        partner?.signatureTitle || "Financial Architect · TieVista",
        `AMFI-registered Mutual Fund Distributor · ARN-${partner?.arn || "123456"}`,
        partner?.contact_no || "+91 98400 12345",
      ].join("\n");
      parts.push(sig);
    }
    if (includeDisc) {
      parts.push(
        "Mutual fund investments are subject to market risks, read all scheme related documents carefully."
      );
    }
    return parts.join("\n\n");
  };

  // Copy message to clipboard
  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildFullMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  // Open default mail client (mailto:)
  const handleOpenEmailApp = () => {
    const fullBody = buildFullMessage();
    const params = [];
    if (ccEmail?.trim()) {
      params.push(`cc=${encodeURIComponent(ccEmail.trim())}`);
    }
    params.push(`subject=${encodeURIComponent(subject)}`);
    params.push(`body=${encodeURIComponent(fullBody)}`);
    const mailtoUrl = `mailto:${encodeURIComponent(email)}?${params.join("&")}`;
    window.location.href = mailtoUrl;
  };

  // Open Outlook compose
  const handleOpenOutlook = () => {
    const fullBody = buildFullMessage();
    let outlookUrl = `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(
      email
    )}`;
    if (ccEmail?.trim()) {
      outlookUrl += `&cc=${encodeURIComponent(ccEmail.trim())}`;
    }
    outlookUrl += `&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
    window.open(outlookUrl, "_blank");
  };

  // Open Gmail compose
  const handleOpenGmail = () => {
    const fullBody = buildFullMessage();
    let gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
    if (ccEmail?.trim()) {
      gmailUrl += `&cc=${encodeURIComponent(ccEmail.trim())}`;
    }
    gmailUrl += `&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
    window.open(gmailUrl, "_blank");
  };

  // Open WhatsApp compose
  const handleOpenWhatsApp = () => {
    const fullBody = buildFullMessage();
    const rawNumber = contactNo.replace(/\D/g, "");
    const waUrl = `https://wa.me/${rawNumber}?text=${encodeURIComponent(fullBody)}`;
    window.open(waUrl, "_blank");
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-xs poppins-sans animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="bg-white rounded-none max-w-5xl w-full shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh]">
        {/* ── Modal Header ──────────────────────────────────────────────────── */}
        <div className="px-6 pt-5 pb-4 flex items-start justify-between border-b border-slate-100">
          <div className="flex flex-col">
            <h2 className="pt-serif text-[22px] sm:text-[24px] font-bold text-black leading-snug">
              Message {leadName}
            </h2>
            <p className="poppins-sans text-[13px] text-black/70 mt-0.5">
              {contactNo} · {email}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-black/60 hover:text-black p-1 cursor-pointer rounded-none transition-colors font-bold"
              title="Close"
            >
              <X className="w-5 h-5 text-black" />
            </button>
          )}
        </div>

        {/* ── Modal Body (Scrollable) ───────────────────────────────────────── */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Channel Tabs */}
          <div className="bg-[#F5D958]/30 border border-[#E0B12D]/40 p-1 rounded-none flex items-center gap-1 w-fit">
            <button
              type="button"
              onClick={() => setChannel("whatsapp")}
              className={`px-4 py-1.5 rounded-none text-[13px] transition-all cursor-pointer poppins-sans ${channel === "whatsapp"
                  ? "bg-[#E0B12D] text-black shadow-xs font-semibold"
                  : "text-black/80 hover:text-black font-medium"
                }`}
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`px-4 py-1.5 rounded-none text-[13px] transition-all cursor-pointer poppins-sans ${channel === "email"
                  ? "bg-[#E0B12D] text-black shadow-xs font-semibold"
                  : "text-black/80 hover:text-black font-medium"
                }`}
            >
              Email
            </button>
          </div>

          {/* Start From (Templates) */}
          <div className="flex flex-col gap-2">
            <label className="text-[12.5px] font-semibold text-black poppins-sans">Start from</label>
            <div className="flex items-center gap-2 flex-wrap">
              {TEMPLATES.map((tpl) => {
                const isSelected = activeTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[12.5px] transition-all cursor-pointer poppins-sans ${isSelected
                        ? "border border-[#D59D1C] bg-[#F5D958] text-black font-semibold shadow-2xs"
                        : "border border-slate-300 hover:border-[#D59D1C] text-black bg-white"
                      }`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Email Specific Header Fields: From, CC, Subject */}
          {channel === "email" && (
            <div className="space-y-3">
              {/* From & CC Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[12.5px] font-semibold text-black poppins-sans">From</label>
                  <input
                    type="email"
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    placeholder={partner?.email || "advisor@tievista.com"}
                    className="w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D] shadow-2xs transition-all poppins-sans"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[12.5px] font-semibold text-black poppins-sans">CC</label>
                  <input
                    type="text"
                    value={ccEmail}
                    onChange={(e) => setCcEmail(e.target.value)}
                    placeholder="e.g. colleague@example.com"
                    className="w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D] shadow-2xs transition-all poppins-sans"
                  />
                </div>
              </div>

              {/* Subject Field */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[12.5px] font-semibold text-black poppins-sans">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[14px] text-black focus:outline-none focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D] shadow-2xs transition-all poppins-sans"
                />
              </div>
            </div>
          )}

          {/* Message Field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[12.5px] font-semibold text-black poppins-sans">Message</label>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message..."
              className="w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[13.5px] text-black focus:outline-none focus:border-[#E0B12D] focus:ring-1 focus:ring-[#E0B12D] shadow-2xs resize-y leading-relaxed transition-all poppins-sans"
            />
          </div>

          {/* Checkboxes Row */}
          <div className="flex items-center gap-6 flex-wrap pt-0.5">
            <label className="flex items-center gap-2 text-[13px] text-black font-semibold cursor-pointer select-none poppins-sans">
              <input
                type="checkbox"
                checked={addSignature}
                onChange={(e) => setAddSignature(e.target.checked)}
                className="w-4 h-4 rounded-none border-slate-300 text-black accent-[#E0B12D] focus:ring-0 cursor-pointer"
              />
              <span>Add my signature with ARN</span>
            </label>

            <label className="flex items-center gap-2 text-[13px] text-black font-semibold cursor-pointer select-none poppins-sans">
              <input
                type="checkbox"
                checked={addDisclaimer}
                onChange={(e) => setAddDisclaimer(e.target.checked)}
                className="w-4 h-4 rounded-none border-slate-300 text-black accent-[#E0B12D] focus:ring-0 cursor-pointer"
              />
              <span>Add MF risk disclaimer</span>
            </label>
          </div>

          {/* Dashed Signature & Disclaimer Preview Box */}
          {(addSignature || addDisclaimer) && (
            <div className="border border-dashed border-[#D59D1C]/60 bg-[#F5D958]/15 rounded-none p-4 text-[12.5px] text-black leading-relaxed font-normal space-y-3 poppins-sans">
              {addSignature && (
                <div className="space-y-0.5">
                  <p>Warm regards,</p>
                  <p className="font-bold text-black">
                    {partner?.entity_name || "Karthik Raman"}
                  </p>
                  <p>{partner?.signatureTitle || "Financial Architect · TieVista"}</p>
                  <p>
                    AMFI-registered Mutual Fund Distributor · ARN-
                    {partner?.arn || "123456"}
                  </p>
                  <p>{partner?.contact_no || "+91 98400 12345"}</p>
                </div>
              )}
              {addDisclaimer && (
                <p className="text-black/80 pt-0.5">
                  Mutual fund investments are subject to market risks, read all scheme
                  related documents carefully.
                </p>
              )}
            </div>
          )}

          {/* Informational Subtext */}
          <p className="text-[12px] text-black/70 poppins-sans">
            {channel === "email"
              ? "Your mail opens with this draft. Nothing is sent until you press send there."
              : "WhatsApp will open with this message prefilled. Nothing is sent until you press send there."}
          </p>
        </div>

        {/* ── Modal Footer ──────────────────────────────────────────────────── */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap bg-white">
          {/* Left Buttons: Copy text & Email app */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleCopyText}
              className="text-[13px] font-semibold text-black hover:opacity-80 flex items-center gap-1.5 cursor-pointer transition-colors poppins-sans"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-black" />
                  <span className="text-black font-bold">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-black" />
                  <span>Copy text</span>
                </>
              )}
            </button>

            {channel === "email" && (
              <button
                type="button"
                onClick={handleOpenEmailApp}
                className="text-[13px] font-semibold text-black hover:opacity-80 cursor-pointer transition-colors poppins-sans"
              >
                Email app
              </button>
            )}
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2.5">
            {channel === "email" ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenOutlook}
                  className="border border-[#D59D1C] hover:bg-[#F5D958]/30 text-black px-4 py-2 rounded-none text-[13px] font-semibold cursor-pointer transition-colors shadow-2xs poppins-sans"
                >
                  Outlook
                </button>
                <button
                  type="button"
                  onClick={handleOpenGmail}
                  className="bg-gradient-to-r from-[#F5D958] via-[#E0B12D] to-[#D59D1C] hover:opacity-95 text-black px-4 py-2 rounded-none text-[13px] font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-2xs poppins-sans"
                >
                  <Mail className="w-4 h-4 text-black" />
                  <span>Open in Gmail</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-5 py-2 rounded-none text-[13px] font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-2xs poppins-sans"
              >
                <MessageCircle className="w-4 h-4 text-black" />
                <span>Open in WhatsApp</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatAppEmailForm;
