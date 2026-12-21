import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { jwtDecode } from "jwt-decode";
import axios from "axios";
import secureClient, { API } from "../../../api/api";

// ── Input field helper — keeps JSX clean ──────────────────────────────────────
const Field = ({ label, hint, error, children }) => (
    <div>
        <label className="block text-[14px] font-semibold text-black mb-1.5 poppins-sans">{label}</label>
        {children}
        {error && <p className="text-[12px] text-red-600 mt-1 leading-normal poppins-sans">{error}</p>}
        {hint && <p className="text-[12px] text-black/70 mt-1 leading-normal poppins-sans">{hint}</p>}
    </div>
);

const MAX_8_CHARS_REGEX = /^.{0,8}$/;

const inputCls = "w-full border border-slate-300 rounded-none px-3.5 py-2 text-[14px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] transition-colors poppins-sans";

export const PartnerProfile = () => {
    const [profile, setProfile] = useState(null);
    const [partnerId, setPartnerId] = useState(null);

    // Status feedback
    const [isSaving, setIsSaving] = useState(false);
    const [statusMessage, setStatusMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    // ── react-hook-form setup ─────────────────────────────────────────────────
    const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({
        defaultValues: {
            entity_name: "",
            contact_no: "",
            arn: "",
            arn_validation_date: "",
            euin_arn: "",
            aprn: "",
            aprn_validation_date: "",
            euin_aprn: "",
            signatureTitle: "Financial Architect · TieVista",
            officeAddress: "",
            riskDisclaimer: false,
        },
    });

    const signatureTitle = watch("signatureTitle");

    // ── Email OTP modal state (not part of RHF — separate async flow) ─────────
    const [email, setEmail] = useState("");   // current email (read-only)
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [newEmail, setNewEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [otpSent, setOtpSent] = useState(false);
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
    const [emailModalError, setEmailModalError] = useState("");
    const [emailModalSuccess, setEmailModalSuccess] = useState("");

    // ── Documents (local-only) ─────────────────────────────────────────────────
    const [documents, setDocuments] = useState([
        "TieVista credentials deck",
        "Proposed portfolio / IPS",
        "Scheme factsheets & SID-KIM links",
        "PMS disclosure document",
        "Commission & fee disclosure",
    ]);
    const [newDocText, setNewDocText] = useState("");

    // ── Fetch profile on mount ─────────────────────────────────────────────────
    useEffect(() => {
        const fetchPartnerProfile = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;

                const decoded = jwtDecode(token);
                const id = decoded?.partnerId || decoded?.id;
                setPartnerId(id);

                const response = await axios.post(
                    `${API}/partner`,
                    { id },
                    { headers: { Authorization: `Bearer ${token}` } }
                );

                const data = response.data;
                setProfile(data);
                setEmail(data.email || "");

                // ── Pre-fill form with API values ────────────────────────────────────
                reset({
                    entity_name: data.entity_name || "",
                    contact_no: data.contact_no || "",
                    arn: data.arn || "",
                    arn_validation_date: data.arn_validation_date
                        ? data.arn_validation_date.split("T")[0]
                        : "",
                    euin_arn: data.euin_arn || "",
                    aprn: data.aprn || "",
                    aprn_validation_date: data.aprn_validation_date
                        ? data.aprn_validation_date.split("T")[0]
                        : "",
                    euin_aprn: data.euin_aprn || "",
                    signatureTitle: "Financial Architect · TieVista",
                    officeAddress: "",
                    riskDisclaimer: false,
                });
            } catch (error) {
                console.error("Failed to fetch partner profile:", error);
            }
        };

        fetchPartnerProfile();
    }, [reset]);

    // ── Update Profile (react-hook-form onSubmit) ─────────────────────────────
    const onSave = async (formValues) => {
        setStatusMessage("");
        setErrorMessage("");
        setIsSaving(true);

        const v = (formKey, profileKey) =>
            formValues[formKey]?.trim() || profile?.[profileKey] || "";

        const vDate = (formKey, profileKey) =>
            formValues[formKey] ||
            (profile?.[profileKey] ? profile[profileKey].split("T")[0] : null);

        try {
            const payload = {
                id: Number(partnerId || profile?.id),
                entity_name: v("entity_name", "entity_name"),
                contact_no: formValues.contact_no?.trim() || profile?.contact_no || null,
                arn: v("arn", "arn"),
                arn_validation_date: vDate("arn_validation_date", "arn_validation_date"),
                euin_arn: v("euin_arn", "euin_arn"),
                aprn: v("aprn", "aprn"),
                aprn_validation_date: vDate("aprn_validation_date", "aprn_validation_date"),
                euin_aprn: v("euin_aprn", "euin_aprn"),
            };

            await secureClient.post("/update-partner", payload);

            setProfile((prev) => ({ ...prev, ...payload }));

            setStatusMessage("Profile updated successfully!");
            setTimeout(() => setStatusMessage(""), 4000);
        } catch (error) {
            console.error("Error updating profile:", error);
            setErrorMessage(
                error.response?.data?.message || "Failed to update profile. Please try again."
            );
            setTimeout(() => setErrorMessage(""), 4000);
        } finally {
            setIsSaving(false);
        }
    };

    // ── Send OTP to current email ──────────────────────────────────────────────
    const handleSendEmailOtp = async () => {
        setEmailModalError("");
        setEmailModalSuccess("");

        if (!newEmail || !newEmail.includes("@")) {
            setEmailModalError("Please enter a valid new email address first.");
            return;
        }
        if (!email) {
            setEmailModalError("Current email not found.");
            return;
        }

        setIsSendingOtp(true);
        try {
            await secureClient.post("/send-email-otp", { email });
            setOtpSent(true);
            setEmailModalSuccess(`OTP sent to ${email}`);
        } catch (error) {
            setEmailModalError(
                error.response?.data?.message || "Failed to send OTP. Please try again."
            );
        } finally {
            setIsSendingOtp(false);
        }
    };

    // ── Verify OTP and update email ────────────────────────────────────────────
    const handleVerifyAndUpdateEmail = async (e) => {
        e.preventDefault();
        setEmailModalError("");
        setEmailModalSuccess("");

        if (!otp) {
            setEmailModalError("Please enter the 6-digit OTP.");
            return;
        }

        setIsVerifyingOtp(true);
        try {
            await secureClient.post("/update-email", {
                id: String(partnerId || profile?.id),
                otp: Number(otp),
                email,
                newEmail: newEmail.trim(),
            });

            setEmail(newEmail.trim());
            setProfile((prev) => ({ ...prev, email: newEmail.trim() }));
            setStatusMessage("Email updated successfully!");
            setShowEmailModal(false);
            setOtpSent(false);
            setOtp("");
            setNewEmail("");
            setTimeout(() => setStatusMessage(""), 4000);
        } catch (error) {
            setEmailModalError(
                error.response?.data?.message || "Invalid OTP. Please check and try again."
            );
        } finally {
            setIsVerifyingOtp(false);
        }
    };

    // ── Document helpers ───────────────────────────────────────────────────────
    const handleRemoveDoc = (idx) =>
        setDocuments((prev) => prev.filter((_, i) => i !== idx));

    const handleAddDoc = (e) => {
        e.preventDefault();
        if (!newDocText.trim()) return;
        setDocuments((prev) => [...prev, newDocText.trim()]);
        setNewDocText("");
    };

    // ── Render ─────────────────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-slate-50 py-6 px-4 sm:px-8 lg:px-10 poppins-sans text-black">
            <div className="max-w-7xl mx-auto">

                {/* ── Header ─────────────────────────────────────────────────────── */}
                <div className="mb-6">
                    <p className="text-[12px] font-semibold tracking-wider text-black/70 uppercase mb-1 poppins-sans">
                        PROFILE
                    </p>
                    <h1 className="pt-serif text-[32px] sm:text-[34px] font-bold text-black leading-tight">
                        Your profile
                    </h1>
                    <p className="text-[14px] text-black/80 mt-1 poppins-sans">
                        These details fill every form and sign every message.
                    </p>

                    {/* Success / Error banners */}
                    {statusMessage && (
                        <div className="mt-4 p-3 bg-[#F5D958]/30 border border-[#E0B12D] text-black text-[13px] rounded-none flex items-center gap-2 font-medium poppins-sans">
                            <svg className="w-4 h-4 shrink-0 text-black" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            {statusMessage}
                        </div>
                    )}
                    {errorMessage && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 text-black text-[13px] rounded-none flex items-center gap-2 font-medium poppins-sans">
                            <svg className="w-4 h-4 shrink-0 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            {errorMessage}
                        </div>
                    )}
                </div>

                {/* ── Main grid ──────────────────────────────────────────────────── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                    {/* ── LEFT: Distributor form ──────────────────────────────────── */}
                    <div className="lg:col-span-7 bg-white rounded-none border border-slate-200/90 p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                        <h2 className="pt-serif text-[20px] font-bold text-black mb-4">
                            Distributor details
                        </h2>

                        {/* react-hook-form: handleSubmit validates then calls onSave */}
                        <form className="space-y-4" onSubmit={handleSubmit(onSave)}>

                            {/* entity_name + signatureTitle */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Full name (entity name)">
                                    <input
                                        {...register("entity_name")}
                                        type="text"
                                        placeholder="As registered with AMFI"
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Title in signatures">
                                    <input
                                        {...register("signatureTitle")}
                                        type="text"
                                        placeholder="Financial Architect · TieVista"
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            {/* contact_no + email (read-only) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Mobile / Contact No.">
                                    <input
                                        {...register("contact_no")}
                                        type="text"
                                        placeholder="+91 98xxx xxxxx"
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="Email">

                                    <input
                                        type="email"
                                        value={email}
                                        readOnly
                                        className="w-full border border-slate-300 bg-slate-50/70 rounded-none px-3.5 py-2 text-[13px] text-black cursor-not-allowed poppins-sans"
                                    />
                                    <div className="flex items-center justify-end mb-1.5 mt-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowEmailModal(true);
                                                setOtpSent(false);
                                                setOtp("");
                                                setNewEmail("");
                                                setEmailModalError("");
                                                setEmailModalSuccess("");
                                            }}
                                            className="text-[11px] font-bold text-black hover:underline cursor-pointer poppins-sans"
                                        >
                                            Change Email
                                        </button>
                                    </div>
                                </Field>
                            </div>

                            {/* ARN + ARN valid till */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="ARN" error={errors.arn?.message}>
                                    <input
                                        {...register("arn", {
                                            pattern: {
                                                value: MAX_8_CHARS_REGEX,
                                                message: "ARN must be at most 8 characters",
                                            },
                                        })}
                                        type="text"
                                        maxLength={8}
                                        placeholder="ARN-1234"
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="ARN Valid Till">
                                    <input
                                        {...register("arn_validation_date")}
                                        type="date"
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            {/* EUIN ARN */}
                            <Field label="EUIN (ARN)" error={errors.euin_arn?.message}>
                                <input
                                    {...register("euin_arn", {
                                        pattern: {
                                            value: MAX_8_CHARS_REGEX,
                                            message: "EUIN (ARN) must be at most 8 characters",
                                        },
                                    })}
                                    type="text"
                                    maxLength={8}
                                    placeholder="E-123456"
                                    className={inputCls}
                                />
                            </Field>

                            {/* APRN + APRN valid till */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="APRN" error={errors.aprn?.message}>
                                    <input
                                        {...register("aprn", {
                                            pattern: {
                                                value: MAX_8_CHARS_REGEX,
                                                message: "APRN must be at most 8 characters",
                                            },
                                        })}
                                        type="text"
                                        maxLength={8}
                                        placeholder="APRN1234"
                                        className={inputCls}
                                    />
                                </Field>
                                <Field label="APRN Valid Till">
                                    <input
                                        {...register("aprn_validation_date")}
                                        type="date"
                                        className={inputCls}
                                    />
                                </Field>
                            </div>

                            {/* EUIN APRN */}
                            <Field label="EUIN APRN" error={errors.euin_aprn?.message}>
                                <input
                                    {...register("euin_aprn", {
                                        pattern: {
                                            value: MAX_8_CHARS_REGEX,
                                            message: "EUIN APRN must be at most 8 characters",
                                        },
                                    })}
                                    type="text"
                                    maxLength={8}
                                    placeholder="EUIN for APRN"
                                    className={inputCls}
                                />
                            </Field>

                            {/* Office address */}
                            <Field label="Office address (for couriered forms)">
                                <textarea
                                    {...register("officeAddress")}
                                    rows={2}
                                    className="w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[13px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] transition-colors resize-y poppins-sans"
                                />
                            </Field>

                            {/* Risk disclaimer checkbox */}
                            <div className="pt-1">
                                <label className="flex items-center gap-2.5 text-[13px] text-black cursor-pointer select-none poppins-sans font-medium">
                                    <input
                                        {...register("riskDisclaimer")}
                                        type="checkbox"
                                        className="w-4 h-4 rounded-none border-slate-300 text-black accent-[#E0B12D] focus:ring-0 cursor-pointer"
                                    />
                                    <span>Add the mutual fund risk disclaimer to messages by default</span>
                                </label>
                            </div>

                            {/* Live signature preview */}
                            <div className="p-3.5 rounded-none border border-dashed border-slate-300 bg-slate-50/70 text-[13px] text-black poppins-sans">
                                <p>Warm regards,</p>
                                <p className="mt-0.5 text-black font-semibold">
                                    {signatureTitle || "Financial Architect · TieVista"}
                                </p>
                            </div>

                            {/* Save button */}
                            <div className="pt-2">
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="w-full sm:w-auto bg-[#E0B12D] hover:bg-[#D59D1C] disabled:opacity-60 text-black py-2.5 px-6 rounded-none font-semibold text-[14px] transition-colors cursor-pointer shadow-xs poppins-sans"
                                >
                                    {isSaving ? "Saving…" : "Save profile changes"}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* ── RIGHT column ───────────────────────────────────────────── */}
                    <div className="lg:col-span-5 space-y-6">

                        {/* Documents you usually share */}
                        <div className="bg-white rounded-none border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                            <h2 className="pt-serif text-[16px] font-bold text-black mb-3">
                                Documents you usually share
                            </h2>
                            <div className="divide-y divide-slate-100">
                                {documents.map((doc, idx) => (
                                    <div key={idx} className="py-2.5 flex items-center justify-between text-[13px] text-black poppins-sans">
                                        <span className="truncate pr-3">{doc}</span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveDoc(idx)}
                                            className="text-black/60 hover:text-black cursor-pointer shrink-0 p-0.5"
                                        >
                                            <svg className="w-4 h-4 text-black" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                            </svg>
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <form onSubmit={handleAddDoc} className="flex gap-2 mt-4">
                                <input
                                    type="text"
                                    value={newDocText}
                                    onChange={(e) => setNewDocText(e.target.value)}
                                    placeholder="e.g. GIFT City fund note"
                                    className="flex-1 border border-slate-300 rounded-none px-3 py-1.5 text-[12px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] poppins-sans"
                                />
                                <button type="submit" className="bg-[#E0B12D] hover:bg-[#D59D1C] px-3.5 py-1.5 rounded-none text-[12px] font-semibold text-black flex items-center gap-1 cursor-pointer shadow-xs poppins-sans">
                                    <span className="text-sm font-semibold">+</span> Add
                                </button>
                            </form>
                        </div>

                        {/* Data on this device */}
                        <div className="bg-white rounded-none border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                            <h2 className="pt-serif text-[16px] font-bold text-black mb-1.5">Data on this device</h2>
                            <p className="text-[12px] text-black/70 leading-relaxed mb-4 poppins-sans">
                                0 prospects saved in this browser. Nothing leaves your device unless you export it.
                                Export a backup before clearing browser data or switching devices.
                            </p>
                            <div className="space-y-3.5">
                                <button type="button" className="border border-[#D59D1C] hover:bg-[#F5D958] px-3.5 py-1.5 rounded-none text-[12px] font-semibold text-black cursor-pointer shadow-xs poppins-sans">
                                    Import backup
                                </button>
                                <div className="flex items-center gap-3">
                                    <button type="button" className="text-[12px] text-black font-medium hover:underline cursor-pointer poppins-sans">
                                        Load sample prospects
                                    </button>
                                    <button type="button" className="border border-red-300 text-black hover:bg-red-50/60 px-2.5 py-1 rounded-none text-[11px] font-medium cursor-pointer poppins-sans">
                                        Clear all prospects
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Planned for live version */}
                        <div className="bg-white rounded-none border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="pt-serif text-[16px] font-bold text-black">Planned for the live version</h2>
                                <span className="bg-[#F5D958] text-black text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[#E0B12D] poppins-sans">Phase 2</span>
                            </div>
                            <ul className="space-y-2 text-[12px] text-black/80 leading-relaxed poppins-sans">
                                {[
                                    "Secure login and TieVista server storage, synced across phone and desktop",
                                    "Live KRA / CKYC status check from PAN",
                                    "Aadhaar eSign links with signed-copy tracking; courier tracking for wet signatures",
                                    "Real AMC / RTA form layouts (CAMS, KFintech) mapped to these fields",
                                    "WhatsApp Business API with delivery and read receipts",
                                    "Voice notes to meeting notes; Google / Outlook calendar sync",
                                    "One-click handover of converted clients to the client platform",
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <span className="text-[#E0B12D] font-bold mt-1 shrink-0">•</span>
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Email OTP Modal ─────────────────────────────────────────────────── */}
            {showEmailModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-none max-w-md w-full p-6 shadow-xl border border-slate-200">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="pt-serif text-[18px] font-bold text-black">Change Email Address</h3>
                            <button type="button" onClick={() => setShowEmailModal(false)} className="text-black/60 hover:text-black cursor-pointer font-bold">✕</button>
                        </div>

                        <p className="text-[12px] text-black/70 mb-4 poppins-sans">
                            An OTP will be sent to your current email{" "}
                            <span className="font-semibold text-black">({email})</span> to verify your request.
                        </p>

                        {emailModalError && (
                            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-black text-[12px] rounded-none poppins-sans font-medium">{emailModalError}</div>
                        )}
                        {emailModalSuccess && (
                            <div className="mb-3 p-2.5 bg-[#F5D958]/30 border border-[#E0B12D] text-black text-[12px] rounded-none poppins-sans font-medium">{emailModalSuccess}</div>
                        )}

                        <form onSubmit={handleVerifyAndUpdateEmail} className="space-y-4">
                            {/* New email + Send OTP */}
                            <div>
                                <label className="block text-[12px] font-semibold text-black mb-1 poppins-sans">New Email Address</label>
                                <div className="flex gap-2">
                                    <input
                                        type="email"
                                        value={newEmail}
                                        onChange={(e) => setNewEmail(e.target.value)}
                                        placeholder="Enter new email"
                                        required
                                        className="flex-1 border border-slate-300 rounded-none px-3 py-2 text-[13px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] poppins-sans"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSendEmailOtp}
                                        disabled={isSendingOtp}
                                        className="bg-[#F5D958] hover:bg-[#E0B12D] disabled:opacity-60 text-black px-3 py-2 rounded-none text-[12px] font-semibold cursor-pointer shrink-0 poppins-sans"
                                    >
                                        {isSendingOtp ? "Sending…" : otpSent ? "Resend OTP" : "Send OTP"}
                                    </button>
                                </div>
                            </div>

                            {/* OTP entry — shown only after OTP is sent */}
                            {otpSent && (
                                <div>
                                    <label className="block text-[12px] font-semibold text-black mb-1 poppins-sans">Enter OTP</label>
                                    <input
                                        type="number"
                                        value={otp}
                                        onChange={(e) => setOtp(e.target.value)}
                                        placeholder="6-digit OTP"
                                        required
                                        className="w-full border border-slate-300 rounded-none px-3 py-2 text-[13px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] poppins-sans"
                                    />
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setShowEmailModal(false)}
                                    className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-black rounded-none text-[13px] font-medium cursor-pointer poppins-sans"
                                >
                                    Cancel
                                </button>
                                {otpSent && (
                                    <button
                                        type="submit"
                                        disabled={isVerifyingOtp}
                                        className="bg-[#E0B12D] hover:bg-[#D59D1C] disabled:opacity-60 text-black px-4 py-2 rounded-none text-[13px] font-semibold cursor-pointer poppins-sans"
                                    >
                                        {isVerifyingOtp ? "Verifying…" : "Verify & Update Email"}
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PartnerProfile;
