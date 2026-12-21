import React, { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { jwtDecode } from "jwt-decode";
import { X } from "lucide-react";
import secureClient from "../../../api/api.js";

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputCls =
  "w-full border border-slate-300 rounded-none px-3.5 py-2.5 text-[14px] text-black placeholder-black/40 focus:outline-none focus:border-[#E0B12D] transition-colors bg-white poppins-sans";
const labelCls = "block text-[13px] font-semibold text-black mb-1 poppins-sans";
const NUMERIC_INPUT_REGEX = /^\d+(\.\d+)?$/;

// ── Investor types ────────────────────────────────────────────────────────────
const INVESTOR_TYPES = ["Resident", "NRI", "Minor", "HUF", "Public company", "Pvt Company", "Partnership", "Sole proprietorship", "Trust", " Foreign Entity"];
const NON_INDIVIDUAL = ["HUF", "Public company", "Pvt Company", "Partnership", "Sole proprietorship", "Trust", " Foreign Entity", "Minor"];

// ── NRI Countries (country name → iso2 code → dial code) ─────────────────────
const NRI_COUNTRIES = [
  { label: "United Arab Emirates", code: "ae", dialCode: "+971" },
  { label: "United States", code: "us", dialCode: "+1" },
  { label: "United Kingdom", code: "gb", dialCode: "+44" },
  { label: "Canada", code: "ca", dialCode: "+1" },
  { label: "Australia", code: "au", dialCode: "+61" },
  { label: "Singapore", code: "sg", dialCode: "+65" },
  { label: "Saudi Arabia", code: "sa", dialCode: "+966" },
  { label: "Qatar", code: "qa", dialCode: "+974" },
  { label: "Kuwait", code: "kw", dialCode: "+965" },
  { label: "Bahrain", code: "bh", dialCode: "+973" },
  { label: "Oman", code: "om", dialCode: "+968" },
  { label: "New Zealand", code: "nz", dialCode: "+64" },
  { label: "Germany", code: "de", dialCode: "+49" },
  { label: "Netherlands", code: "nl", dialCode: "+31" },
  { label: "Japan", code: "jp", dialCode: "+81" },
  { label: "Hong Kong", code: "hk", dialCode: "+852" },
  { label: "Malaysia", code: "my", dialCode: "+60" },
];

// ── Interested-in options ─────────────────────────────────────────────────────
const INTERESTED_OPTIONS = [
  "Mutual funds", "PMS", "AIF", "GIFT City", "Global funds", "Bonds & private credit",
];

// ── Goal options ──────────────────────────────────────────────────────────────
const GOAL_OPTIONS = [
  "Retirement", "Child education", "Child marriage", "House purchase",
  "Wealth creation", "Regular income", "Tax efficiency", "Business surplus", "Emergency fund",
];

// ── Priority options ──────────────────────────────────────────────────────────
const PRIORITY_OPTIONS = ["hot", "warm", "cold"];

// ── Source options ────────────────────────────────────────────────────────────
const SOURCE_OPTIONS = [
  "Referral", "Social media", "Cold call", "Walk-in",
  "Event / seminar", "Email campaign", "Website", "Other",
];

// ── Risk profile options ──────────────────────────────────────────────────────
const RISK_OPTIONS = [
  "Not assessed", "Conservative", "Moderate conservative",
  "Moderate", "Moderate aggressive", "Aggressive",
];

// ── Multi-select chip group ───────────────────────────────────────────────────
const MultiChip = ({ options, selected, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((opt) => {
      const active = selected.includes(opt);
      return (
        <button
          key={opt}
          type="button"
          onClick={() =>
            onChange(active ? selected.filter((s) => s !== opt) : [...selected, opt])
          }
          className={`px-3.5 py-1.5 rounded-full border text-[13px] font-semibold transition-all cursor-pointer select-none poppins-sans ${active
              ? "bg-[#F5D958] border-[#D59D1C] text-black shadow-2xs"
              : "bg-white border-slate-300 text-black hover:border-[#D59D1C]"
            }`}
        >
          {opt}
        </button>
      );
    })}
  </div>
);

// ── Single-select chip group ──────────────────────────────────────────────────
const SingleChip = ({ options, value, onChange, capitalize }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((opt) => {
      const active = value === opt;
      const label = capitalize ? opt.charAt(0).toUpperCase() + opt.slice(1) : opt;
      return (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`px-4 py-1.5 rounded-full border text-[13px] font-semibold transition-all cursor-pointer select-none poppins-sans ${active
              ? "bg-[#F5D958] border-[#D59D1C] text-black shadow-2xs"
              : "bg-white border-slate-300 text-black hover:border-[#D59D1C]"
            }`}
        >
          {label}
        </button>
      );
    })}
  </div>
);

// ═════════════════════════════════════════════════════════════════════════════
export const AddProspectClientForm = ({ onClose, onSuccess, initialData = null }) => {
  const isEdit = Boolean(initialData?.id);
  const [investorType, setInvestorType] = useState(initialData?.lead_type || "Resident");
  const [nriCountry, setNriCountry] = useState(
    NRI_COUNTRIES.find((c) => c.label === initialData?.country_of_residence) || NRI_COUNTRIES[0]
  );

  // Parse initial interested_in (handles 'Mutual funds','PMS' or Mutual funds,PMS)
  const initialInterested = initialData?.lead_intrested_in
    ? initialData.lead_intrested_in
      .split(",")
      .map((s) => s.replace(/['"]/g, "").trim())
      .filter(Boolean)
    : [];

  // Parse initial goals
  const initialGoals = initialData?.goal_tags
    ? initialData.goal_tags.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const [interestedIn, setInterestedIn] = useState(initialInterested);
  const [goalTags, setGoalTags] = useState(initialGoals);
  const [priority, setPriority] = useState(initialData?.priority_status || "warm");
  const [showGoals, setShowGoals] = useState(
    Boolean(initialGoals.length || initialData?.goal_horizon || initialData?.current_holdings || initialData?.lead_notes)
  );
  const [phoneCountryName, setPhoneCountryName] = useState(initialData?.country_of_residence || "India");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      lead_name: initialData?.lead_name || "",
      lead_status: initialData?.lead_status ? (initialData.lead_status.charAt(0).toUpperCase() + initialData.lead_status.slice(1).toLowerCase()) : "Prospect",
      email: initialData?.email || "",
      address: initialData?.address || "",
      source_by: initialData?.source_by || "",
      source: initialData?.source || "Referral",
      Lumpsum_available: initialData?.Lumpsum_available || "",
      monthly_sip: initialData?.monthly_sip || "",
      goal_horizon: initialData?.goal_horizon || "",
      risk_profile: initialData?.risk_profile || "Not assessed",
      occupation: initialData?.occupation || "",
      current_holdings: initialData?.current_holdings || "",
      lead_notes: initialData?.lead_notes || "",
      gaurdian_name: initialData?.gaurdian_name || "",
      phone: initialData?.contact_no || "+91",
    },
  });

  const leadStatus = watch("lead_status");
  const phoneValue = watch("phone");

  // When investor type switches, reset phone dial code via RHF setValue
  useEffect(() => {
    if (investorType === "NRI") {
      setValue("phone", nriCountry.dialCode);
      setPhoneCountryName(nriCountry.label);
    } else {
      setValue("phone", "+91");
      setPhoneCountryName("India");
    }
  }, [investorType, setValue]);

  // When NRI country dropdown changes → update phone dial code + country name
  const handleNriCountryChange = (e) => {
    const selected = NRI_COUNTRIES.find((c) => c.code === e.target.value);
    if (selected) {
      setNriCountry(selected);
      setPhoneCountryName(selected.label);
      setValue("phone", selected.dialCode); // reset phone to new dial code only
    }
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const onSubmit = async (values) => {
    setErrorMsg("");
    setSuccessMsg("");
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      let partnerId = null;
      if (token) {
        try {
          const decoded = jwtDecode(token);
          partnerId = decoded?.partnerId || decoded?.id;
        } catch { }
      }

      // Phone stored in E.164 format from PhoneInput (e.g. "+919876543210")
      const cleanPhone = (values.phone || "").replace(/\s/g, "") || null;

      const payload = {
        partner_id: Number(partnerId || 1),
        lead_name: values.lead_name?.trim() || null,
        email: values.email?.trim() || null,
        contact_no: cleanPhone,
        lead_type: investorType,
        lead_status: values.lead_status?.toUpperCase() || "PROSPECT",
        address: values.address?.trim() || null,
        source: values.source || null,
        source_by: values.source_by?.trim() || null,
        country_of_residence:
          investorType === "NRI" ? phoneCountryName :
            investorType === "Resident" ? "India" : null,
        Lumpsum_available: values.Lumpsum_available?.trim() || null,
        monthly_sip: values.monthly_sip?.trim() || null,
        lead_intrested_in:
          interestedIn.length > 0
            ? interestedIn.map((i) => `'${i}'`).join(",")
            : null,
        priority_status: priority,
        goal_tags: goalTags.length > 0 ? goalTags.join(", ") : null,
        goal_horizon: values.goal_horizon?.trim() || null,
        risk_profile:
          values.risk_profile === "Not assessed" ? null : values.risk_profile,
        occupation: values.occupation?.trim() || null,
        current_holdings: values.current_holdings?.trim() || null,
        lead_notes: values.lead_notes?.trim() || null,
        gaurdian_name:
          ["HUF", "Minor", "Non-individual"].includes(investorType)
            ? values.gaurdian_name?.trim() || null
            : null,
        arn: null, euin_arn: null, arn_validation_date: null,
        aprn: null, euin_aprn: null, aprn_validation_date: null,
        lead_kra_status: null, lead_kra_checkedOn: null,
        lead_panlinked: null, lead_meeting_logs: null,
      };

      if (initialData?.id) {
        payload.id = initialData.id;
        await secureClient.post("/partner/lead/update", payload);
        setSuccessMsg(`${values.lead_status || "Prospect"} updated successfully!`);
      } else {
        await secureClient.post("/partner/lead/create", payload);
        setSuccessMsg(`${values.lead_status || "Prospect"} added successfully!`);
      }
      setTimeout(() => {
        if (onSuccess) onSuccess();
        if (onClose) onClose();
      }, 1200);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || "Failed to add. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Shared PhoneInput via Controller ──────────────────────────────────────
  // defaultCountry auto-matches from the current `phone` value's dial code.
  const renderPhone = (defaultCountry = "in") => (
    <Controller
      name="phone"
      control={control}
      render={({ field: { onChange, value, onBlur } }) => (
        <PhoneInput
          defaultCountry={defaultCountry}
          value={value || ""}
          onChange={(phone, meta) => {
            onChange(phone);
            // Capture country name for NRI country_of_residence payload
            if (meta?.country?.name) setPhoneCountryName(meta.country.name);
          }}
          onBlur={onBlur}
          className="flex gap-0 w-full"
          inputClassName={`!w-full !flex-1 !px-3.5 !py-2.5 !border !border-slate-200 !rounded-none !text-[14px] !text-black !bg-white focus:!border-[#E0B12D] !outline-none !transition-colors !h-[42px] ${errors.phone ? "!border-rose-400" : ""
            }`}
          countrySelectorStyleProps={{
            buttonClassName:
              "!h-[42px] !px-2.5 !border !border-slate-200 !border-r-0 !rounded-none !bg-white hover:!bg-slate-50 !flex !items-center !justify-between !transition-colors",
          }}
          style={{
            "--react-international-phone-height": "42px",
            "--react-international-phone-border-color": "#e2e8f0",
            "--react-international-phone-border-radius": "8px",
            "--react-international-phone-font-size": "14px",
            "--react-international-phone-background-color": "#ffffff",
          }}
          forceDialCode
        />
      )}
    />
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 backdrop-blur-xs overflow-y-auto py-8 px-4">
      <div className="bg-white rounded-none w-full max-w-2xl shadow-2xl border border-slate-100 relative my-auto">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between px-7 pt-6 pb-4 border-b border-slate-100">
          <div>
            <h2 className="pt-serif text-[26px] font-bold text-black leading-tight">
              {isEdit ? `Edit ${leadStatus?.toLowerCase() ?? "prospect"}` : `Add a ${leadStatus?.toLowerCase() ?? "prospect"}`}
            </h2>
            <p className="text-[13px] text-black/70 mt-0.5 poppins-sans">
              Only name is required. Everything else can wait.
            </p>
          </div>
          <button type="button" onClick={onClose}
            className="text-black/60 hover:text-black cursor-pointer mt-1 transition-colors font-bold">
            <X className="w-5 h-5 text-black" />
          </button>

        </div>

        {/* ── Form ────────────────────────────────────────────────────────── */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="px-7 py-5 space-y-5">

            {/* Alerts */}
            {errorMsg && <div className="p-3 bg-red-50 border border-red-200 text-black rounded-none text-[13px] poppins-sans font-medium">{errorMsg}</div>}
            {successMsg && <div className="p-3 bg-[#F5D958]/30 border border-[#E0B12D] text-black rounded-none text-[13px] poppins-sans font-medium">{successMsg}</div>}

            {/* ── Name ──────────────────────────────────────────────────── */}
            <div>
              <label className={labelCls}>Name <span className="text-red-500">*</span></label>
              <input
                {...register("lead_name", { required: "Name is required" })}
                type="text"
                placeholder="e.g. Rakesh Menon"
                autoFocus
                className={`${inputCls} ${errors.lead_name ? "border-red-400" : ""}`}
              />
              {errors.lead_name && (
                <p className="text-[12px] text-red-500 mt-1 poppins-sans">{errors.lead_name.message}</p>
              )}
            </div>

            {/* ── Prospect / Client ──────────────────────────────────────── */}
            <div>
              <label className={labelCls}>Type</label>
              <div className="flex gap-2">
                {["Prospect", "Client"].map((t) => (
                  <button key={t} type="button" onClick={() => setValue("lead_status", t)}
                    className={`px-4 py-1.5 rounded-full border text-[13px] font-semibold transition-all cursor-pointer select-none poppins-sans ${leadStatus === t
                        ? "bg-[#F5D958] border-[#D59D1C] text-black shadow-2xs"
                        : "bg-white border-slate-300 text-black hover:border-[#D59D1C]"
                      }`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Investor type ──────────────────────────────────────────── */}
            <div>
              <label className={labelCls}>Investor type</label>
              <div className="flex flex-wrap gap-2">
                {INVESTOR_TYPES.map((type) => (
                  <button key={type} type="button" onClick={() => setInvestorType(type)}
                    className={`px-4 py-1.5 rounded-full border text-[13px] font-semibold transition-all cursor-pointer select-none poppins-sans ${investorType === type
                        ? "bg-[#F5D958] border-[#D59D1C] text-black shadow-2xs"
                        : "bg-white border-slate-300 text-black hover:border-[#D59D1C]"
                      }`}>
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                RESIDENT  — Mobile (+91) · Email · City · Source · Referred by
            ══════════════════════════════════════════════════════════════ */}
            {investorType === "Resident" && (<>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Mobile </label>
                  {renderPhone("in")}
                  {errors.phone && <p className="text-[12px] text-rose-500 mt-1">{errors.phone.message}</p>}
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input {...register("email")} type="email" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>City</label>
                  <input {...register("address")} type="text" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Source</label>
                  <select {...register("source")} className={inputCls}>
                    {SOURCE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="sm:w-1/2 sm:pr-2">
                <label className={labelCls}>Referred by / event</label>
                <input {...register("source_by")} type="text"
                  placeholder="e.g. Anand Krishnan (client)" className={inputCls} />
              </div>
            </>)}

            {/* ══════════════════════════════════════════════════════════════
                NRI — Country dropdown (left) + dial-code phone input (right)
                Matches image: [Singapore ▾]  [+65        ]
            ══════════════════════════════════════════════════════════════ */}
            {investorType === "NRI" && (<>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Left: Country of residence dropdown */}
                <div>
                  <label className={labelCls}>Country of residence</label>
                  <select
                    value={nriCountry.code}
                    onChange={handleNriCountryChange}
                    className={inputCls}
                  >
                    {NRI_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
                {/* Right: Phone input — flag/selector hidden, dial code auto-set by key remount */}
                <div>
                  <label className={labelCls}>Mobile </label>
                  <Controller
                    name="phone"
                    control={control}
                    render={({ field: { onChange, value, onBlur } }) => (
                      <PhoneInput
                        key={nriCountry.code}          /* remount when country changes → correct dial code */
                        defaultCountry={nriCountry.code}
                        value={value || nriCountry.dialCode}
                        onChange={(phone) => onChange(phone)}
                        onBlur={onBlur}
                        forceDialCode
                        hideDropdown
                        className="flex w-full"
                        inputClassName={`!w-full !border !border-slate-200 !rounded-none !px-3.5 !py-2.5 !text-[14px] !text-black !bg-white focus:!border-[#E0B12D] !outline-none !transition-colors !h-[42px] ${errors.phone ? "!border-rose-400" : ""
                          }`}
                        countrySelectorStyleProps={{
                          buttonStyle: { display: "none" }, /* hide flag button — country chosen via left dropdown */
                        }}
                        style={{
                          "--react-international-phone-height": "42px",
                          "--react-international-phone-border-color": "#e2e8f0",
                          "--react-international-phone-border-radius": "8px",
                          "--react-international-phone-font-size": "14px",
                          "--react-international-phone-background-color": "#ffffff",
                        }}
                      />
                    )}
                  />
                  {errors.phone && <p className="text-[12px] text-rose-500 mt-1">{errors.phone.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Email</label>
                  <input {...register("email")} type="email" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>City</label>
                  <input {...register("address")} type="text" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Source</label>
                  <select {...register("source")} className={inputCls}>
                    {SOURCE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Referred by / event</label>
                  <input {...register("source_by")} type="text"
                    placeholder="e.g. Anand Krishnan (client)" className={inputCls} />
                </div>
              </div>
            </>)}

            {/* ══════════════════════════════════════════════════════════════
                HUF / Minor / Non-individual — adds Contact person field
            ══════════════════════════════════════════════════════════════ */}
            {NON_INDIVIDUAL.includes(investorType) && (<>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Mobile </label>
                  {renderPhone("in")}
                  {errors.phone && <p className="text-[12px] text-rose-500 mt-1">{errors.phone.message}</p>}
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input {...register("email")} type="email" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>City</label>
                  <input {...register("address")} type="text" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Contact person</label>
                  <input {...register("gaurdian_name")} type="text"
                    placeholder="e.g. Karta / guardian name" className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Source</label>
                  <select {...register("source")} className={inputCls}>
                    {SOURCE_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Referred by / event</label>
                  <input {...register("source_by")} type="text"
                    placeholder="e.g. Anand Krishnan (client)" className={inputCls} />
                </div>
              </div>
            </>)}

            {/* ── Interested in ───────────────────────────────────────────── */}
            <div>
              <label className={labelCls}>Interested in</label>
              <MultiChip options={INTERESTED_OPTIONS} selected={interestedIn} onChange={setInterestedIn} />
            </div>

            {/* ── Lumpsum + Monthly SIP ────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Lumpsum available</label>
                <input
                  {...register("Lumpsum_available", {
                    pattern: {
                      value: NUMERIC_INPUT_REGEX,
                      message: "Please enter numbers only (e.g. 500000 or 1.5)",
                    },
                  })}
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 500000 or 1.5"
                  className={inputCls}
                />
                {errors.Lumpsum_available && (
                  <p className="text-[12px] text-rose-500 mt-1">
                    {errors.Lumpsum_available.message}
                  </p>
                )}
              </div>
              <div>
                <label className={labelCls}>Monthly SIP</label>
                <input
                  {...register("monthly_sip", {
                    pattern: {
                      value: NUMERIC_INPUT_REGEX,
                      message: "Please enter numbers only (e.g. 25000 or 2.5)",
                    },
                  })}
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 25000"
                  className={inputCls}
                />
                {errors.monthly_sip && (
                  <p className="text-[12px] text-rose-500 mt-1">
                    {errors.monthly_sip.message}
                  </p>
                )}
              </div>
            </div>

            {/* ── Priority ─────────────────────────────────────────────────── */}
            <div>
              <label className={labelCls}>Priority</label>
              <SingleChip options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} capitalize />
            </div>

            {/* ── Goals, risk and notes (collapsible) ──────────────────────── */}
            <div>
              <button type="button" onClick={() => setShowGoals((v) => !v)}
                className="text-black hover:text-[#D59D1C] text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer underline select-none">
                <span className="text-[17px] font-bold leading-none">{showGoals ? "–" : "+"}</span>
                Goals, risk and notes
              </button>

              {showGoals && (
                <div className="mt-4 space-y-5">
                  <div>
                    <label className={labelCls}>Goals</label>
                    <MultiChip options={GOAL_OPTIONS} selected={goalTags} onChange={setGoalTags} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Horizon (years)</label>
                      <input {...register("goal_horizon")} type="text" className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Risk profile</label>
                      <select {...register("risk_profile")} className={inputCls}>
                        {RISK_OPTIONS.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Occupation / business</label>
                    <input {...register("occupation")} type="text" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Current holdings</label>
                    <textarea {...register("current_holdings")} rows={3}
                      className={`${inputCls} resize-y`} />
                  </div>
                  <div>
                    <label className={labelCls}>Notes</label>
                    <textarea {...register("lead_notes")} rows={3}
                      className={`${inputCls} resize-y`} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Footer ──────────────────────────────────────────────────────── */}
          <div className="px-7 py-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose}
              className="px-5 py-2.5 border border-slate-300 hover:bg-slate-50 text-black rounded-none text-[14px] font-semibold cursor-pointer transition-colors poppins-sans">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting}
              className="bg-[#E0B12D] hover:bg-[#D59D1C] disabled:opacity-60 text-black px-6 py-2.5 rounded-none text-[14px] font-semibold cursor-pointer transition-colors shadow-xs poppins-sans">
              {isSubmitting ? "Saving…" : isEdit ? "Save changes" : `Add ${leadStatus?.toLowerCase() ?? "prospect"}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProspectClientForm;
