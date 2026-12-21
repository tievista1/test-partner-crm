import { useMemo, useState } from "react";
import {
  X,
  Copy,
  Check,
  NotebookText,
  Calendar,
  User,
  Building2,
  Briefcase,
  FileText,
  Clock,
  AlertCircle,
  CheckCircle2,
  ListChecks,
  History,
  ShieldCheck,
  Target,
  ArrowRight,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// DATE & FORMATTING HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const parseSafeDate = (dateVal) => {
  if (!dateVal) return null;
  if (dateVal instanceof Date) {
    return isNaN(dateVal.getTime()) ? null : dateVal;
  }
  if (typeof dateVal === "number") {
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof dateVal === "string") {
    const trimmed = dateVal.trim();
    if (!trimmed) return null;
    // Parse YYYY-MM-DD in local time to prevent UTC day-shift
    const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
      const d = new Date(
        Number(isoDateOnly[1]),
        Number(isoDateOnly[2]) - 1,
        Number(isoDateOnly[3])
      );
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
};

const formatDisplayDate = (dateVal, fallback = "Not available") => {
  const d = parseSafeDate(dateVal);
  if (!d) return dateVal && typeof dateVal === "string" && dateVal.trim() ? dateVal.trim() : fallback;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatRelativeRecency = (dateVal) => {
  const d = parseSafeDate(dateVal);
  if (!d) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === -1) return "Yesterday";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return abs < 30 ? `${abs} days ago` : `${Math.floor(abs / 30)} mo ago`;
  }
  return `In ${diffDays} days`;
};

const formatMeetingMode = (mode) => {
  if (!mode || !String(mode).trim()) return "Not specified";
  const m = String(mode).trim().toUpperCase();
  if (m === "IN PERSON" || m === "IN_PERSON" || m === "OFFLINE") return "In person";
  if (m === "VIDEO CALL" || m === "VIDEO_CALL" || m === "ONLINE" || m === "VIRTUAL") return "Video call";
  if (m === "PHONE" || m === "CALL" || m === "TELEPHONE") return "Phone";
  return String(mode)
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatCurrencyValue = (val) => {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str || str === "0" || str.toLowerCase() === "nil" || str.toLowerCase() === "none") {
    return null;
  }
  return str.startsWith("₹") || str.startsWith("$") || str.startsWith("€") ? str : `₹${str}`;
};

const hasValue = (val) => {
  if (val === null || val === undefined) return false;
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  return true;
};

const cleanText = (val) => (hasValue(val) ? String(val).trim() : "");

const parseCommaList = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  return String(val)
    .split(",")
    .map((s) => s.replace(/['"]/g, "").trim())
    .filter(Boolean);
};

const humanizeFieldKey = (key) => {
  const overrides = {
    arn: "ARN",
    euin_arn: "EUIN (ARN)",
    arn_validation_date: "ARN Valid Until",
    aprn: "APRN",
    euin_aprn: "EUIN (APRN)",
    aprn_validation_date: "APRN Valid Until",
    lead_kra_status: "KRA Status",
    lead_kra_checkedOn: "KRA Checked On",
    lead_panlinked: "PAN-Aadhaar Linked",
    country_of_residence: "Country of Residence",
    contact_no: "Contact Number",
    entity_name: "Business / Entity Name",
    gaurdian_name: "Guardian Name",
    guardian_name: "Guardian Name",
    source_by: "Referred By",
    priority_status: "Pipeline Stage / Priority",
    lead_type: "Residency / Investor Type",
    lead_status: "Lead / Client Status",
  };
  if (overrides[key]) return overrides[key];
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatDynamicValue = (key, val) => {
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (Array.isArray(val)) return val.filter(hasValue).join(", ");
  const str = String(val).trim();
  if (/date|_on$|_at$|checkedon|createdat|updatedat/i.test(key)) {
    const parsed = parseSafeDate(str);
    if (parsed) return formatDisplayDate(parsed);
  }
  return str;
};

// ─────────────────────────────────────────────────────────────────────────────
// SENSITIVE / TECHNICAL FIELD FILTER & PROFILE EXTRACTOR
// ─────────────────────────────────────────────────────────────────────────────

const SENSITIVE_KEY_PATTERN =
  /password|passwd|pwd|secret|token|jwt|auth|otp|hash|salt|session|cookie|api_?key|private|credential|\bpin\b|ssn|cvv|card_number|bank_account|ifsc|signature/i;

const EXCLUDED_DYNAMIC_KEYS = new Set([
  "id",
  "partner_id",
  "partnerId",
  "lead_id",
  "leadId",
  "client_id",
  "clientId",
  "__v",
  "_id",
  "deletedAt",
  "deleted_at",
  "is_deleted",
  "isDeleted",
  "created_by",
  "updated_by",
  "logs",
  "tasks",
  "meetings",
  "meetingLogs",
  "lead_meeting_logs",
  // Fields already rendered in dedicated structured cards to avoid duplication:
  "lead_name",
  "partner_name",
  "name",
  "full_name",
  "lead_status",
  "partner_status",
  "status",
  "relationship_type",
  "priority_status",
  "lead_type",
  "residency_status",
  "email",
  "contact_no",
  "phone",
  "mobile",
  "city",
  "country",
  "country_of_residence",
  "address",
  "officeAddress",
  "entity_name",
  "company_name",
  "business_name",
  "organization",
  "occupation",
  "source",
  "source_by",
  "gaurdian_name",
  "guardian_name",
  "arn",
  "arn_validation_date",
  "euin_arn",
  "aprn",
  "aprn_validation_date",
  "euin_aprn",
  "lead_kra_status",
  "lead_kra_checkedOn",
  "lead_panlinked",
  "onboarding_status",
  "registration_date",
  "createdAt",
  "updatedAt",
  "goal_tags",
  "lead_intrested_in",
  "Lumpsum_available",
  "monthly_sip",
  "goal_horizon",
  "risk_profile",
  "current_holdings",
  "lead_notes",
]);

const mapPipelineStage = (priorityStatus) => {
  const p = String(priorityStatus || "").trim().toLowerCase();
  if (!p) return null;
  if (p === "hot") return "Ready to invest (Hot)";
  if (p === "warm") return "Met / Engaged (Warm)";
  if (p === "cold") return "Docs & KYC (Cold)";
  return p.charAt(0).toUpperCase() + p.slice(1);
};

const mapKraStatus = (val) => {
  if (!hasValue(val)) return null;
  const v = String(val).trim().toUpperCase();
  if (v === "Y" || v === "VALIDATED") return "KYC Validated";
  if (v === "N" || v === "REGISTERED") return "KYC Registered";
  return String(val).trim();
};

const mapYesNo = (val) => {
  if (!hasValue(val)) return null;
  const v = String(val).trim().toUpperCase();
  if (v === "Y" || v === "YES" || v === "TRUE") return "Yes";
  if (v === "N" || v === "NO" || v === "FALSE") return "No";
  return String(val).trim();
};

const extractPartnerProfile = (record, partnerObj, partnerIdProp, leadIdProp) => {
  const src = {
    ...(partnerObj && typeof partnerObj === "object" ? partnerObj : {}),
    ...(record && typeof record === "object" ? record : {}),
    ...(record?.partner && typeof record.partner === "object" ? record.partner : {}),
  };

  const partnerName =
    cleanText(src.partner_name) ||
    cleanText(src.entity_name) ||
    cleanText(src.company_name) ||
    cleanText(src.business_name) ||
    cleanText(src.lead_name) ||
    cleanText(src.name) ||
    cleanText(src.full_name) ||
    "Not available";

  const clientName =
    cleanText(src.lead_name) ||
    cleanText(src.client_name) ||
    cleanText(src.full_name) ||
    cleanText(src.name) ||
    "";

  const resolvedPartnerId =
    src.partner_id ?? src.partnerId ?? partnerIdProp ?? null;
  const resolvedLeadId =
    leadIdProp ?? src.lead_id ?? src.leadId ?? src.id ?? null;

  const partnerStatus =
    cleanText(src.partner_status) ||
    cleanText(src.status) ||
    cleanText(src.lead_status) ||
    "Not available";

  const relationshipType =
    cleanText(src.relationship_type) ||
    mapPipelineStage(src.priority_status) ||
    cleanText(src.lead_type) ||
    "Not available";

  const residencyStatus =
    cleanText(src.residency_status) ||
    cleanText(src.lead_type) ||
    "Not available";

  const businessName =
    cleanText(src.entity_name) ||
    cleanText(src.company_name) ||
    cleanText(src.business_name) ||
    cleanText(src.organization) ||
    cleanText(src.occupation) ||
    "";

  const city = cleanText(src.city);
  const country = cleanText(src.country_of_residence) || cleanText(src.country);
  const address = cleanText(src.address) || cleanText(src.officeAddress);
  const locationParts = [address, city, country].filter(Boolean);
  const fullLocation = locationParts.length > 0 ? locationParts.join(", ") : "Not available";

  const email = cleanText(src.email) || "Not available";
  const phone = cleanText(src.contact_no) || cleanText(src.phone) || cleanText(src.mobile) || "Not available";

  const identityFields = [
    { label: "Partner / Primary Name", value: partnerName },
    { label: "Partner ID", value: hasValue(resolvedPartnerId) ? `#${resolvedPartnerId}` : "Not available" },
    { label: "Partner / Lead Status", value: partnerStatus },
    { label: "Relationship / Stage", value: relationshipType },
    ...(clientName && clientName !== partnerName
      ? [{ label: "Associated Client / Lead", value: clientName }]
      : []),
    ...(hasValue(resolvedLeadId)
      ? [{ label: "Lead / Client ID", value: `#${resolvedLeadId}` }]
      : []),
    ...(businessName ? [{ label: "Business / Occupation", value: businessName }] : []),
    { label: "Residency / Investor Type", value: residencyStatus },
  ];

  const contactFields = [
    {
      label: "Email",
      value: email,
      copyValue: email !== "Not available" ? email : null,
      key: "email",
    },
    {
      label: "Contact Number",
      value: phone,
      copyValue: phone !== "Not available" ? phone : null,
      key: "phone",
    },
    { label: "City", value: city || "Not available" },
    { label: "Country", value: country || "Not available" },
    { label: "Address", value: address || "Not available" },
  ];

  const registrationFields = [
    ...(hasValue(src.onboarding_status)
      ? [{ label: "Onboarding Status", value: cleanText(src.onboarding_status) }]
      : []),
    ...(hasValue(src.registration_date)
      ? [{ label: "Registration Date", value: formatDisplayDate(src.registration_date) }]
      : []),
    ...(hasValue(src.arn) ? [{ label: "ARN", value: cleanText(src.arn) }] : []),
    ...(hasValue(src.arn_validation_date)
      ? [{ label: "ARN Valid Until", value: formatDisplayDate(src.arn_validation_date) }]
      : []),
    ...(hasValue(src.euin_arn) ? [{ label: "EUIN (ARN)", value: cleanText(src.euin_arn) }] : []),
    ...(hasValue(src.aprn) ? [{ label: "APRN", value: cleanText(src.aprn) }] : []),
    ...(hasValue(src.aprn_validation_date)
      ? [{ label: "APRN Valid Until", value: formatDisplayDate(src.aprn_validation_date) }]
      : []),
    ...(hasValue(src.euin_aprn) ? [{ label: "EUIN (APRN)", value: cleanText(src.euin_aprn) }] : []),
    {
      label: "KRA Status",
      value: mapKraStatus(src.lead_kra_status) || "Not checked yet",
    },
    ...(hasValue(src.lead_kra_checkedOn)
      ? [{ label: "KRA Checked On", value: formatDisplayDate(src.lead_kra_checkedOn) }]
      : []),
    {
      label: "PAN-Aadhaar Linked",
      value: mapYesNo(src.lead_panlinked) || "Not specified",
    },
    ...(hasValue(src.source)
      ? [
          {
            label: "Acquisition Source",
            value: hasValue(src.source_by)
              ? `${cleanText(src.source)} · ${cleanText(src.source_by)}`
              : cleanText(src.source),
          },
        ]
      : []),
    ...(hasValue(src.gaurdian_name || src.guardian_name)
      ? [{ label: "Guardian Name", value: cleanText(src.gaurdian_name || src.guardian_name) }]
      : []),
    ...(hasValue(src.createdAt)
      ? [{ label: "Profile Created", value: formatDisplayDate(src.createdAt) }]
      : []),
    ...(hasValue(src.updatedAt)
      ? [
          {
            label: "Last Profile Update",
            value: `${formatDisplayDate(src.updatedAt)}${
              formatRelativeRecency(src.updatedAt) ? ` (${formatRelativeRecency(src.updatedAt)})` : ""
            }`,
          },
        ]
      : []),
  ];

  // Dynamically discover additional non-sensitive, non-duplicate fields
  const dynamicFields = [];
  Object.entries(src).forEach(([key, value]) => {
    if (EXCLUDED_DYNAMIC_KEYS.has(key)) return;
    if (SENSITIVE_KEY_PATTERN.test(key)) return;
    if (!hasValue(value)) return;
    if (typeof value === "function") return;
    if (typeof value === "object" && !Array.isArray(value)) return;
    if (Array.isArray(value) && value.some((item) => typeof item === "object")) return;

    const formatted = formatDynamicValue(key, value);
    if (!formatted) return;

    dynamicFields.push({
      label: humanizeFieldKey(key),
      value: formatted,
    });
  });

  return {
    raw: src,
    partnerName,
    clientName: clientName || partnerName,
    resolvedPartnerId,
    resolvedLeadId,
    partnerStatus,
    relationshipType,
    residencyStatus,
    businessName,
    fullLocation,
    email,
    phone,
    identityFields,
    contactFields,
    registrationFields,
    dynamicFields,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// MEETING LOG SORTING & SMART TEXT EXTRACTION ENGINE (NO API / NO FABRICATION)
// ─────────────────────────────────────────────────────────────────────────────

const getLogDateRaw = (item) =>
  item?.remindAt ||
  item?.meeting_date ||
  item?.meetingDate ||
  item?.date ||
  item?.logged_at ||
  item?.createdAt ||
  item?.updatedAt ||
  null;

const getLogTimestamp = (item) => {
  const d = parseSafeDate(getLogDateRaw(item));
  return d ? d.getTime() : 0;
};

const getLogNotes = (item) =>
  cleanText(
    item?.log ??
      item?.notes ??
      item?.meeting_notes ??
      item?.description ??
      item?.content ??
      ""
  );

const splitNotesIntoClauses = (notesText) => {
  if (!notesText) return [];
  const rawLines = notesText
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\u2022]+\s*/, "").replace(/^\d+[.)]\s*/, "").trim())
    .filter(Boolean);

  const clauses = [];
  rawLines.forEach((line) => {
    // Split multi-sentence lines only when reasonably long and separated by sentence punctuation or semicolons
    const parts = line
      .split(/(?<=[.!?])\s+|;\s+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 3);
    if (parts.length > 0) {
      clauses.push(...parts);
    } else if (line.length > 2) {
      clauses.push(line);
    }
  });
  return clauses;
};

const PATTERNS = {
  concern:
    /\b(concern|concerned|worried|worry|issue|issues|problem|problems|challenge|challenges|hesitant|hesitation|objection|delay|delayed|pending|missing|blocker|stuck|doubt|confused|complaint|risk|liquidity|lock[- ]?in|fees?\s+high|expensive|tax\s+impact|unable|difficult)\b/i,
  decision:
    /\b(decided|agreed|confirmed|approved|finalized|finalised|chosen|selected|opted|settled\s+on|concluded|will\s+proceed|go\s+ahead|locked\s+in)\b/i,
  commitmentAdvisor:
    /^(i\s+will|we\s+will|i'll|we'll|rm\s+will|advisor\s+will|team\s+will|promised\s+to|committed\s+to)\b|\b(i\s+will\s+send|i\s+will\s+share|i\s+will\s+prepare|i\s+will\s+check|we\s+will\s+send|we\s+will\s+share)\b/i,
  commitmentPartner:
    /^(he\s+will|she\s+will|they\s+will|client\s+will|partner\s+will|prospect\s+will)\b|\b(he\s+will\s+share|she\s+will\s+share|client\s+will\s+share|partner\s+will\s+share|promised\s+to\s+send|agreed\s+to\s+share)\b/i,
  followUp:
    /\b(follow[\s-]?up|to-?do|action\s+item|pending|need\s+to|needs\s+to|has\s+to|must\s+share|must\s+send|remind|awaiting|collect|submit|upload|schedule|call\s+back|revert|review\s+before)\b/i,
  nextMeeting:
    /\b(meet\s+again|next\s+meeting|next\s+call|next\s+session|reschedule|scheduled\s+for|catch\s+up\s+on|connect\s+again)\b/i,
  requirement:
    /\b(interested\s+in|looking\s+for|wants?\s+to|wants?\b|needs?\b|require[sd]?|expect(?:s|ing|ation)?|prefer(?:s|red)?|goal|target|corpus|retirement|education|horizon|sip|lumpsum|pms|aif|mutual\s+fund|gift\s+city|global\s+fund|bond|private\s+credit|nre|nro|fd|portfolio|allocation|invest(?:ment|ing)?|opportunity)\b/i,
  dateCue:
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{2,4})?|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)|tomorrow|this\s+(?:friday|saturday|sunday|week))\b/i,
};

const detectOwner = (text) => {
  if (PATTERNS.commitmentAdvisor.test(text)) return "Advisor / You";
  if (PATTERNS.commitmentPartner.test(text)) return "Partner / Client";
  if (/\b(i|we|our\s+team|rm)\b/i.test(text)) return "Advisor / You";
  if (/\b(he|she|they|client|partner|prospect)\b/i.test(text)) return "Partner / Client";
  return "To confirm";
};

const analyzeSingleMeeting = (logItem, displayNumber) => {
  const rawDate = getLogDateRaw(logItem);
  const formattedDate = formatDisplayDate(rawDate, "Date not available");
  const mode = formatMeetingMode(
    logItem?.log_mode || logItem?.mode || logItem?.meeting_mode
  );
  const meetingType = cleanText(
    logItem?.meeting_type || logItem?.type || logItem?.category
  );
  const notes = getLogNotes(logItem);
  const explicitOutcome = cleanText(
    logItem?.outcome || logItem?.summary || logItem?.meeting_outcome || logItem?.result
  );
  const explicitFollowUp = cleanText(
    logItem?.follow_up || logItem?.followUp || logItem?.follow_up_actions || logItem?.action_items
  );
  const explicitNextDate = cleanText(
    logItem?.next_meeting_date || logItem?.nextMeetingDate || logItem?.next_date
  );

  const clauses = splitNotesIntoClauses(notes);
  const derivedFollowUps = [];
  const derivedHighlights = [];
  let derivedNextDate = "";

  clauses.forEach((clause) => {
    if (PATTERNS.nextMeeting.test(clause)) {
      const dateMatch = clause.match(PATTERNS.dateCue);
      if (!derivedNextDate) {
        derivedNextDate = dateMatch ? `${dateMatch[0]} (${clause})` : clause;
      }
      derivedFollowUps.push(clause);
    } else if (
      PATTERNS.commitmentAdvisor.test(clause) ||
      PATTERNS.commitmentPartner.test(clause) ||
      PATTERNS.followUp.test(clause)
    ) {
      derivedFollowUps.push(clause);
    } else {
      derivedHighlights.push(clause);
    }
  });

  return {
    id: logItem?.id || `meeting-${displayNumber}`,
    meetingNumber: displayNumber,
    rawDate,
    formattedDate,
    relativeRecency: formatRelativeRecency(rawDate),
    mode,
    meetingType,
    notes,
    outcome:
      explicitOutcome ||
      (derivedHighlights.length > 0 ? derivedHighlights.slice(0, 2).join(" · ") : ""),
    followUpActions: explicitFollowUp
      ? splitNotesIntoClauses(explicitFollowUp)
      : derivedFollowUps,
    nextMeetingDate: explicitNextDate
      ? formatDisplayDate(explicitNextDate, explicitNextDate)
      : derivedNextDate,
    clauses,
  };
};

const normalizeDedupKey = (str) =>
  String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const buildMeetingInsights = (latestMeetings, profileInfo, tasks = []) => {
  const seenGlobal = new Set();
  const addUnique = (arr, item, dedupText) => {
    const key = normalizeDedupKey(dedupText);
    if (!key || seenGlobal.has(key)) return false;
    seenGlobal.add(key);
    arr.push(item);
    return true;
  };

  const raw = profileInfo.raw || {};

  // 1. Profile-level Requirements & Expectations
  const goalTags = parseCommaList(raw.goal_tags);
  const interestedProducts = parseCommaList(raw.lead_intrested_in || raw.products_interested);
  const lumpsum = formatCurrencyValue(raw.Lumpsum_available || raw.lumpsum);
  const monthlySip = formatCurrencyValue(raw.monthly_sip);
  const horizon = hasValue(raw.goal_horizon) ? `${cleanText(raw.goal_horizon)} years` : null;
  const riskProfile = cleanText(raw.risk_profile) || null;
  const currentHoldings = cleanText(raw.current_holdings) || null;
  const profileNotes = cleanText(raw.lead_notes || raw.notes) || null;

  const extractedRequirements = [];
  const extractedConcerns = [];
  const extractedDecisions = [];
  const extractedCommitments = [];
  const extractedNoteFollowUps = [];
  const extractedNextMeetings = [];

  // Scan latest 3 meetings (newest first) + profileNotes
  const sourcesToScan = latestMeetings.map((m) => ({
    label: `Meeting #${m.meetingNumber} · ${m.formattedDate}`,
    clauses: m.clauses,
    explicitNextDate: m.nextMeetingDate,
  }));

  if (profileNotes) {
    sourcesToScan.push({
      label: "Profile Notes",
      clauses: splitNotesIntoClauses(profileNotes),
      explicitNextDate: "",
    });
  }

  sourcesToScan.forEach((source) => {
    if (source.explicitNextDate) {
      extractedNextMeetings.push({
        text: source.explicitNextDate,
        source: source.label,
      });
    }

    source.clauses.forEach((clause) => {
      // Assign each clause to its highest-signal category to prevent cross-section duplication
      if (PATTERNS.concern.test(clause)) {
        addUnique(
          extractedConcerns,
          { text: clause, source: source.label },
          clause
        );
      } else if (PATTERNS.decision.test(clause)) {
        addUnique(
          extractedDecisions,
          { text: clause, source: source.label },
          clause
        );
      } else if (
        PATTERNS.commitmentAdvisor.test(clause) ||
        PATTERNS.commitmentPartner.test(clause)
      ) {
        addUnique(
          extractedCommitments,
          {
            text: clause,
            owner: detectOwner(clause),
            source: source.label,
          },
          clause
        );
      } else if (PATTERNS.nextMeeting.test(clause)) {
        const dateMatch = clause.match(PATTERNS.dateCue);
        extractedNextMeetings.push({
          text: clause,
          dateHint: dateMatch ? dateMatch[0] : null,
          source: source.label,
        });
        addUnique(
          extractedNoteFollowUps,
          {
            text: clause,
            owner: detectOwner(clause),
            due: dateMatch ? dateMatch[0] : "Upcoming",
            source: source.label,
          },
          clause
        );
      } else if (PATTERNS.followUp.test(clause)) {
        const dateMatch = clause.match(PATTERNS.dateCue);
        addUnique(
          extractedNoteFollowUps,
          {
            text: clause,
            owner: detectOwner(clause),
            due: dateMatch ? dateMatch[0] : null,
            source: source.label,
          },
          clause
        );
      } else if (PATTERNS.requirement.test(clause)) {
        addUnique(
          extractedRequirements,
          { text: clause, source: source.label },
          clause
        );
      }
    });
  });

  // 2. Pending CRM Tasks (from tasks prop)
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const openTasks = safeTasks
    .filter((t) => String(t?.status || "").toUpperCase() !== "COMPLETED")
    .sort((a, b) => {
      const aTime = parseSafeDate(a?.remindAt)?.getTime() ?? Infinity;
      const bTime = parseSafeDate(b?.remindAt)?.getTime() ?? Infinity;
      return aTime - bTime;
    })
    .map((t) => {
      const dueDate = parseSafeDate(t?.remindAt);
      let dueLabel = t?.remindAt ? formatDisplayDate(t.remindAt) : "No due date";
      let isOverdue = false;
      if (dueDate) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const target = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
        const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diff < 0) {
          isOverdue = true;
          dueLabel = `Overdue by ${Math.abs(diff)} ${Math.abs(diff) === 1 ? "day" : "days"} (${formatDisplayDate(dueDate)})`;
        } else if (diff === 0) {
          dueLabel = `Due today (${formatDisplayDate(dueDate)})`;
        } else {
          dueLabel = `Due ${formatDisplayDate(dueDate)}`;
        }
      }
      return {
        id: t?.id,
        title: cleanText(t?.task_name || t?.task || "Follow-up task"),
        description:
          t?.task && t?.task_name && t.task !== t.task_name ? cleanText(t.task) : "",
        owner:
          t?.who === "ME"
            ? "Advisor / You (ME)"
            : cleanText(t?.who) || "Unassigned",
        category: cleanText(t?.task_category),
        dueLabel,
        isOverdue,
      };
    });

  // Deduplicate note-extracted follow-ups against openTasks titles
  const taskKeys = new Set(openTasks.map((t) => normalizeDedupKey(t.title)));
  const uniqueNoteFollowUps = extractedNoteFollowUps.filter(
    (f) => !taskKeys.has(normalizeDedupKey(f.text))
  );

  // 3. Recommended Next Meeting Agenda (strictly grounded in real data)
  const agenda = [];
  const overdueTasks = openTasks.filter((t) => t.isOverdue);
  if (overdueTasks.length > 0) {
    agenda.push({
      priority: "High",
      topic: `Address ${overdueTasks.length} overdue follow-up ${
        overdueTasks.length === 1 ? "item" : "items"
      }: ${overdueTasks
        .slice(0, 2)
        .map((t) => t.title)
        .join("; ")}`,
    });
  }

  openTasks
    .filter((t) => !t.isOverdue)
    .slice(0, 2)
    .forEach((t) => {
      agenda.push({
        priority: "Action",
        topic: `Review status on "${t.title}" (${t.owner})`,
      });
    });

  if (extractedCommitments.length > 0) {
    const partnerCommitments = extractedCommitments.filter(
      (c) => c.owner === "Partner / Client"
    );
    const advisorCommitments = extractedCommitments.filter(
      (c) => c.owner === "Advisor / You"
    );
    if (partnerCommitments.length > 0) {
      agenda.push({
        priority: "Follow-up",
        topic: `Collect / verify partner commitment: ${partnerCommitments[0].text}`,
      });
    }
    if (advisorCommitments.length > 0) {
      agenda.push({
        priority: "Deliverable",
        topic: `Walk through advisor deliverable: ${advisorCommitments[0].text}`,
      });
    }
  }

  if (extractedConcerns.length > 0) {
    agenda.push({
      priority: "Resolve",
      topic: `Resolve raised concern: ${extractedConcerns[0].text}`,
    });
  }

  const kraStatus = mapKraStatus(raw.lead_kra_status);
  if (kraStatus !== "KYC Validated") {
    agenda.push({
      priority: "Onboarding",
      topic: `Confirm KYC / KRA readiness (Current status: ${kraStatus || "Not checked yet"})`,
    });
  }

  if (interestedProducts.length > 0 && latestMeetings.length > 0) {
    agenda.push({
      priority: "Proposal",
      topic: `Align on next allocation steps for ${interestedProducts.join(", ")}${
        lumpsum || monthlySip
          ? ` (${[lumpsum ? `${lumpsum} lumpsum` : "", monthlySip ? `${monthlySip}/mo SIP` : ""]
              .filter(Boolean)
              .join(", ")})`
          : ""
      }`,
    });
  }

  if (agenda.length === 0) {
    if (latestMeetings.length === 0) {
      agenda.push({
        priority: "Discovery",
        topic: `Conduct initial discovery for ${profileInfo.partnerName} to confirm goals, timeline, and product preferences.`,
      });
    } else {
      agenda.push({
        priority: "Review",
        topic: `Recap points from Meeting #${latestMeetings[0].meetingNumber} (${latestMeetings[0].formattedDate}) and confirm next milestones.`,
      });
    }
  }

  // 4. Relationship Context & Executive Summary
  const latestMeeting = latestMeetings[0] || null;
  const completedTasksCount = safeTasks.filter(
    (t) => String(t?.status || "").toUpperCase() === "COMPLETED"
  ).length;

  return {
    requirements: {
      goalTags,
      interestedProducts,
      lumpsum,
      monthlySip,
      horizon,
      riskProfile,
      currentHoldings,
      profileNotes,
      extracted: extractedRequirements,
    },
    concerns: extractedConcerns,
    decisions: extractedDecisions,
    commitments: extractedCommitments,
    openTasks,
    noteFollowUps: uniqueNoteFollowUps,
    nextMeetings: extractedNextMeetings,
    latestMeeting,
    agenda,
    completedTasksCount,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// PLAIN TEXT EXPORT FOR CLIPBOARD
// ─────────────────────────────────────────────────────────────────────────────

const buildPlainTextBrief = (
  profileInfo,
  insights,
  latestThreeMeetings,
  totalMeetingCount
) => {
  const lines = [];
  lines.push(`MEETING BRIEF: ${profileInfo.partnerName}`);
  lines.push(
    `Status: ${profileInfo.partnerStatus} | Relationship/Stage: ${profileInfo.relationshipType} | Residency: ${profileInfo.residencyStatus}`
  );
  if (profileInfo.businessName) lines.push(`Business / Occupation: ${profileInfo.businessName}`);
  lines.push(`Contact: ${profileInfo.phone} | Email: ${profileInfo.email}`);
  lines.push(`Location: ${profileInfo.fullLocation}`);
  lines.push("");

  lines.push("REQUIREMENTS & EXPECTATIONS");
  const req = insights.requirements;
  if (req.goalTags.length) lines.push(`- Goals: ${req.goalTags.join(", ")}`);
  if (req.interestedProducts.length) lines.push(`- Interested In: ${req.interestedProducts.join(", ")}`);
  if (req.lumpsum) lines.push(`- Lumpsum: ${req.lumpsum}`);
  if (req.monthlySip) lines.push(`- Monthly SIP: ${req.monthlySip}`);
  if (req.horizon) lines.push(`- Horizon: ${req.horizon}`);
  if (req.riskProfile) lines.push(`- Risk Profile: ${req.riskProfile}`);
  req.extracted.forEach((r) => lines.push(`- ${r.text} (${r.source})`));
  if (
    !req.goalTags.length &&
    !req.interestedProducts.length &&
    !req.lumpsum &&
    !req.monthlySip &&
    !req.extracted.length
  ) {
    lines.push("- No explicit requirements recorded.");
  }
  lines.push("");

  lines.push(`PREVIOUS MEETING HISTORY (Showing ${latestThreeMeetings.length} of ${totalMeetingCount})`);
  if (latestThreeMeetings.length === 0) {
    lines.push("- No previous meeting records available.");
  } else {
    latestThreeMeetings.forEach((m) => {
      lines.push(`Meeting #${m.meetingNumber} · ${m.formattedDate} · ${m.mode}`);
      if (m.outcome) lines.push(`  Summary: ${m.outcome}`);
      if (m.notes) lines.push(`  Notes: ${m.notes.replace(/\n/g, " | ")}`);
      if (m.nextMeetingDate) lines.push(`  Next Meeting: ${m.nextMeetingDate}`);
    });
  }
  lines.push("");

  lines.push("DECISIONS & COMMITMENTS");
  if (!insights.decisions.length && !insights.commitments.length) {
    lines.push("- None explicitly identified in notes.");
  } else {
    insights.decisions.forEach((d) => lines.push(`- [Decision] ${d.text} (${d.source})`));
    insights.commitments.forEach((c) => lines.push(`- [${c.owner}] ${c.text} (${c.source})`));
  }
  lines.push("");

  lines.push("PENDING FOLLOW-UPS");
  if (!insights.openTasks.length && !insights.noteFollowUps.length) {
    lines.push("- No pending follow-ups.");
  } else {
    insights.openTasks.forEach((t) =>
      lines.push(`- [Task · ${t.owner}] ${t.title} (${t.dueLabel})`)
    );
    insights.noteFollowUps.forEach((f) =>
      lines.push(`- [${f.owner}] ${f.text}${f.due ? ` (${f.due})` : ""}`)
    );
  }
  lines.push("");

  lines.push("RECOMMENDED NEXT MEETING AGENDA");
  insights.agenda.forEach((a, i) => lines.push(`${i + 1}. [${a.priority}] ${a.topic}`));

  return lines.join("\n");
};

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE UI SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

const SectionCard = ({ id, number, title, icon: Icon, badge, children }) => (
  <section
    id={id}
    className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 shadow-2xs"
  >
    <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-slate-100 flex-wrap">
      <div className="flex items-center gap-2.5">
        <span className="w-6 h-6 rounded-full bg-[#F5D958]/60 border border-[#D59D1C] text-black text-[11px] font-bold flex items-center justify-center shrink-0">
          {number}
        </span>
        {Icon && <Icon className="w-4 h-4 text-[#D59D1C] shrink-0" />}
        <h3 className="pt-serif text-[16px] sm:text-[17px] font-bold text-black tracking-tight">
          {title}
        </h3>
      </div>
      {badge && (
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
          {badge}
        </span>
      )}
    </div>
    {children}
  </section>
);

const DetailRow = ({ label, value, copyValue, copiedField, fieldKey, onCopy }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-slate-100 last:border-b-0 text-[12.5px]">
    <span className="text-slate-500 font-medium shrink-0">{label}</span>
    <span className="text-black font-semibold sm:text-right flex items-center sm:justify-end gap-1.5 break-all">
      <span>{value}</span>
      {copyValue && onCopy && (
        <button
          type="button"
          onClick={() => onCopy(copyValue, fieldKey)}
          className="text-slate-500 hover:text-[#D59D1C] cursor-pointer p-0.5 shrink-0"
          title={`Copy ${label}`}
        >
          {copiedField === fieldKey ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </span>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN MEETING BRIEF COMPONENT (100% LOCAL / NO API CALLS)
// ─────────────────────────────────────────────────────────────────────────────

const MeetingBrief = ({
  isOpen = false,
  onClose,
  profile = null,
  partner = null,
  lead = null,
  client = null,
  partnerId = null,
  leadId = null,
  logs = [],
  meetings = [],
  meetingLogs = [],
  tasks = [],
  onOpenLogNotes,
}) => {
  const [copiedKey, setCopiedKey] = useState(null);

  const activeRecord = profile || partner || lead || client || null;

  const profileInfo = useMemo(
    () => extractPartnerProfile(activeRecord, partner, partnerId, leadId),
    [activeRecord, partner, partnerId, leadId]
  );

  // Non-mutating sort: newest first, strictly top 3
  const { latestThreeMeetings, totalMeetingCount } = useMemo(() => {
    const rawLogs =
      Array.isArray(logs) && logs.length > 0
        ? logs
        : Array.isArray(meetings) && meetings.length > 0
        ? meetings
        : Array.isArray(meetingLogs) && meetingLogs.length > 0
        ? meetingLogs
        : Array.isArray(activeRecord?.lead_meeting_logs)
        ? activeRecord.lead_meeting_logs
        : [];

    if (rawLogs.length === 0) {
      return { latestThreeMeetings: [], totalMeetingCount: 0 };
    }

    const sorted = [...rawLogs].sort((a, b) => {
      const diff = getLogTimestamp(b) - getLogTimestamp(a);
      if (diff !== 0) return diff;
      return Number(b?.id || 0) - Number(a?.id || 0);
    });

    const total = sorted.length;
    const topThree = sorted.slice(0, 3).map((item, idx) =>
      analyzeSingleMeeting(item, total - idx)
    );

    return { latestThreeMeetings: topThree, totalMeetingCount: total };
  }, [logs, meetings, meetingLogs, activeRecord]);

  const insights = useMemo(
    () => buildMeetingInsights(latestThreeMeetings, profileInfo, tasks),
    [latestThreeMeetings, profileInfo, tasks]
  );

  const plainTextBrief = useMemo(
    () =>
      buildPlainTextBrief(
        profileInfo,
        insights,
        latestThreeMeetings,
        totalMeetingCount
      ),
    [profileInfo, insights, latestThreeMeetings, totalMeetingCount]
  );

  if (!isOpen) return null;

  const handleCopyValue = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const req = insights.requirements;
  const hasStructuredReq =
    req.goalTags.length > 0 ||
    req.interestedProducts.length > 0 ||
    req.lumpsum ||
    req.monthlySip ||
    req.horizon ||
    req.riskProfile ||
    req.currentHoldings;

  const totalPendingCount =
    insights.openTasks.length + insights.noteFollowUps.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs poppins-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-slate-50 rounded-none shadow-2xl w-full max-w-[920px] border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* ── Modal Header ────────────────────────────────────────────────── */}
        <div className="pt-5 px-5 pb-4 sm:pt-6 sm:px-7 border-b border-slate-200 flex items-start justify-between gap-4 bg-white shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5D958]/40 text-black border border-[#D59D1C] uppercase tracking-wider">
                <Briefcase className="w-3 h-3 text-[#D59D1C]" />
                Smart Meeting Brief
              </span>
              {profileInfo.partnerStatus !== "Not available" && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-none bg-slate-100 text-slate-800 border border-slate-200 uppercase">
                  {profileInfo.partnerStatus}
                </span>
              )}
              {profileInfo.relationshipType !== "Not available" && (
                <span className="text-[11px] font-semibold text-slate-600">
                  · {profileInfo.relationshipType}
                </span>
              )}
            </div>

            <h2 className="pt-serif text-[22px] sm:text-[26px] font-bold text-black tracking-tight leading-tight truncate">
              Meeting Brief · {profileInfo.partnerName}
            </h2>
            <p className="text-[12.5px] text-slate-600 font-medium mt-0.5 truncate">
              {profileInfo.residencyStatus !== "Not available"
                ? profileInfo.residencyStatus
                : "Partner / Client"}
              {profileInfo.businessName ? ` · ${profileInfo.businessName}` : ""}
              {profileInfo.fullLocation !== "Not available"
                ? ` · ${profileInfo.fullLocation}`
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            className="text-slate-500 hover:text-black transition-colors p-1.5 rounded-none hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Close meeting brief"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Quick Metrics & Jump Bar ────────────────────────────────────── */}
        <div className="px-5 sm:px-7 py-2.5 bg-[#FFFDF5] border-b border-[#E0B12D]/30 flex items-center justify-between gap-3 flex-wrap shrink-0 text-[12px]">
          <div className="flex items-center gap-3 flex-wrap font-semibold text-slate-800">
            <span>
              Meetings: <strong className="text-black">{totalMeetingCount}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Open Follow-ups:{" "}
              <strong className="text-black">{totalPendingCount}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Concerns Flagged:{" "}
              <strong className="text-black">{insights.concerns.length}</strong>
            </span>
          </div>

          {insights.latestMeeting && (
            <span className="text-[11.5px] font-medium text-slate-600">
              Last met: <strong className="text-black">{insights.latestMeeting.formattedDate}</strong>
              {insights.latestMeeting.relativeRecency
                ? ` (${insights.latestMeeting.relativeRecency})`
                : ""}
            </span>
          )}
        </div>

        {/* ── Scrollable Body (8 Required Sections) ───────────────────────── */}
        <div className="px-5 py-5 sm:px-7 sm:py-6 overflow-y-auto flex-1 space-y-5">
          {/* 1. PARTNER OVERVIEW */}
          <SectionCard
            id="brief-overview"
            number="1"
            title="Partner Overview"
            icon={User}
            badge={
              hasValue(profileInfo.resolvedPartnerId)
                ? `Partner #${profileInfo.resolvedPartnerId}`
                : undefined
            }
          >
            <div className="space-y-3 text-[13px] text-slate-800 leading-relaxed">
              <div className="bg-[#FFFDF5] border border-[#E0B12D]/35 rounded-none p-3.5">
                <p className="font-medium text-slate-900">
                  <strong className="font-bold text-black">{profileInfo.partnerName}</strong>
                  {profileInfo.residencyStatus !== "Not available"
                    ? ` (${profileInfo.residencyStatus})`
                    : ""}
                  {profileInfo.businessName
                    ? `, associated with ${profileInfo.businessName},`
                    : ""}{" "}
                  is currently marked as{" "}
                  <strong className="font-semibold text-black">{profileInfo.partnerStatus}</strong>
                  {profileInfo.relationshipType !== "Not available"
                    ? ` at stage "${profileInfo.relationshipType}"`
                    : ""}
                  .
                  {req.interestedProducts.length > 0
                    ? ` Primary interest includes ${req.interestedProducts.join(", ")}.`
                    : ""}
                  {req.lumpsum || req.monthlySip
                    ? ` Financial opportunity noted: ${[
                        req.lumpsum ? `${req.lumpsum} lumpsum` : "",
                        req.monthlySip ? `${req.monthlySip}/mo SIP` : "",
                      ]
                        .filter(Boolean)
                        .join(" and ")}.`
                    : ""}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="border border-slate-200 rounded-none p-3 bg-slate-50/70">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Current Status
                  </div>
                  <div className="text-[13px] font-bold text-black">
                    {profileInfo.partnerStatus}
                  </div>
                  <div className="text-[11.5px] text-slate-600 mt-0.5">
                    {profileInfo.relationshipType}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-none p-3 bg-slate-50/70">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Interaction Progress
                  </div>
                  <div className="text-[13px] font-bold text-black">
                    {totalMeetingCount}{" "}
                    {totalMeetingCount === 1 ? "meeting logged" : "meetings logged"}
                  </div>
                  <div className="text-[11.5px] text-slate-600 mt-0.5">
                    {insights.completedTasksCount} completed · {insights.openTasks.length} open tasks
                  </div>
                </div>

                <div className="border border-slate-200 rounded-none p-3 bg-slate-50/70">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Context & Attention
                  </div>
                  <div className="text-[13px] font-bold text-black">
                    {insights.concerns.length > 0
                      ? `${insights.concerns.length} open concern${
                          insights.concerns.length > 1 ? "s" : ""
                        }`
                      : totalPendingCount > 0
                      ? `${totalPendingCount} pending follow-up${
                          totalPendingCount > 1 ? "s" : ""
                        }`
                      : "On track"}
                  </div>
                  <div className="text-[11.5px] text-slate-600 mt-0.5">
                    {insights.nextMeetings.length > 0
                      ? `Next cue: ${insights.nextMeetings[0].dateHint || "Mentioned in notes"}`
                      : "No follow-up date set"}
                  </div>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* 2. PARTNER DETAILS */}
          <SectionCard
            id="brief-details"
            number="2"
            title="Partner Details"
            icon={Building2}
            badge={activeRecord ? "Complete Profile" : "No Profile Data"}
          >
            {!activeRecord ? (
              <p className="text-[13px] text-slate-600">
                Partner profile details are not available.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Identity & Relationship */}
                <div className="border border-slate-200 rounded-none p-3.5 bg-slate-50/40">
                  <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Identity & Relationship
                  </h4>
                  {profileInfo.identityFields.map((f, idx) => (
                    <DetailRow key={idx} label={f.label} value={f.value} />
                  ))}
                </div>

                {/* Contact & Location */}
                <div className="border border-slate-200 rounded-none p-3.5 bg-slate-50/40">
                  <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Contact & Location
                  </h4>
                  {profileInfo.contactFields.map((f, idx) => (
                    <DetailRow
                      key={idx}
                      label={f.label}
                      value={f.value}
                      copyValue={f.copyValue}
                      fieldKey={f.key}
                      copiedField={copiedKey}
                      onCopy={handleCopyValue}
                    />
                  ))}
                </div>

                {/* Onboarding, Registration & KYC */}
                <div className="border border-slate-200 rounded-none p-3.5 bg-slate-50/40 md:col-span-2">
                  <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D59D1C]" />
                    <span>Onboarding, Registration & KYC Details</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                    {profileInfo.registrationFields.map((f, idx) => (
                      <DetailRow key={idx} label={f.label} value={f.value} />
                    ))}
                  </div>
                </div>

                {/* Additional Dynamically Discovered Fields */}
                {profileInfo.dynamicFields.length > 0 && (
                  <div className="border border-slate-200 rounded-none p-3.5 bg-slate-50/40 md:col-span-2">
                    <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                      Additional Recorded Details
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      {profileInfo.dynamicFields.map((f, idx) => (
                        <DetailRow key={idx} label={f.label} value={f.value} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* 3. PARTNER REQUIREMENTS & EXPECTATIONS */}
          <SectionCard
            id="brief-requirements"
            number="3"
            title="Partner Requirements & Expectations"
            icon={Target}
          >
            <div className="space-y-4">
              {hasStructuredReq ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                  <div className="border border-slate-200 rounded-none p-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Goals & Objectives
                    </span>
                    {req.goalTags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {req.goalTags.map((g) => (
                          <span
                            key={g}
                            className="bg-[#F5D958]/35 border border-[#E0B12D] text-black text-[11px] font-semibold px-2 py-0.5 rounded-none"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-500">Not available</span>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-none p-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                      Products / Services Interested In
                    </span>
                    {req.interestedProducts.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {req.interestedProducts.map((p) => (
                          <span
                            key={p}
                            className="bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-semibold px-2 py-0.5 rounded-none"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-500">Not available</span>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-none p-3 sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <span className="text-[11px] text-slate-500 font-medium block">
                        Lumpsum Capacity
                      </span>
                      <span className="font-bold text-black">
                        {req.lumpsum || "Not available"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 font-medium block">
                        Monthly SIP
                      </span>
                      <span className="font-bold text-black">
                        {req.monthlySip || "Not available"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 font-medium block">
                        Time Horizon
                      </span>
                      <span className="font-bold text-black">
                        {req.horizon || "Not available"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 font-medium block">
                        Risk Profile
                      </span>
                      <span className="font-bold text-black">
                        {req.riskProfile || "Not assessed"}
                      </span>
                    </div>
                  </div>

                  {req.currentHoldings && (
                    <div className="border border-slate-200 rounded-none p-3 sm:col-span-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                        Current Holdings / Portfolio Context
                      </span>
                      <p className="text-slate-800 font-medium">{req.currentHoldings}</p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[13px] text-slate-600">
                  No structured financial requirements recorded in the profile yet.
                </p>
              )}

              {/* Extracted Requirements & Opportunities from Meeting Notes */}
              {req.extracted.length > 0 && (
                <div className="bg-[#FFFDF5] border border-[#E0B12D]/40 rounded-none p-3.5">
                  <h4 className="text-[12px] font-bold uppercase tracking-wider text-black mb-2">
                    Needs & Opportunities Identified from Notes
                  </h4>
                  <ul className="space-y-1.5 text-[12.5px] text-slate-800">
                    {req.extracted.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#D59D1C] font-bold mt-0.5">•</span>
                        <span className="flex-1">
                          {item.text}{" "}
                          <span className="text-[11px] text-slate-500 font-medium">
                            ({item.source})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Concerns / Challenges */}
              {insights.concerns.length > 0 && (
                <div className="bg-amber-50/60 border border-amber-300 rounded-none p-3.5">
                  <h4 className="text-[12px] font-bold uppercase tracking-wider text-amber-950 mb-2 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                    <span>Challenges, Concerns & Objections Mentioned</span>
                  </h4>
                  <ul className="space-y-1.5 text-[12.5px] text-slate-900">
                    {insights.concerns.map((c, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-amber-700 font-bold mt-0.5">•</span>
                        <span className="flex-1">
                          {c.text}{" "}
                          <span className="text-[11px] text-slate-600 font-medium">
                            ({c.source})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Original Profile Notes fallback if unstructured and nothing extracted */}
              {req.profileNotes && req.extracted.length === 0 && (
                <div className="border border-slate-200 rounded-none p-3 bg-slate-50/70">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Profile Notes
                  </span>
                  <p className="text-[12.5px] text-slate-800 whitespace-pre-line">
                    {req.profileNotes}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          {/* 4. LATEST MEETING SUMMARY */}
          <SectionCard
            id="brief-latest"
            number="4"
            title="Latest Meeting Summary"
            icon={FileText}
            badge={
              insights.latestMeeting
                ? `${insights.latestMeeting.formattedDate} · ${insights.latestMeeting.mode}`
                : undefined
            }
          >
            {!insights.latestMeeting ? (
              <div className="border border-dashed border-slate-300 rounded-none p-5 text-center text-[13px] text-slate-600 font-medium">
                No previous meeting records available.
              </div>
            ) : (
              <div className="space-y-3 text-[13px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-none bg-[#F5D958]/50 border border-[#D59D1C] text-black">
                    Meeting #{insights.latestMeeting.meetingNumber} (Most Recent)
                  </span>
                  <span className="text-[12px] font-semibold text-slate-700">
                    {insights.latestMeeting.formattedDate} · {insights.latestMeeting.mode}
                  </span>
                  {insights.latestMeeting.meetingType && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-slate-700">
                      {insights.latestMeeting.meetingType}
                    </span>
                  )}
                </div>

                {insights.latestMeeting.outcome ? (
                  <div className="bg-[#FFFDF5] border border-[#E0B12D]/35 rounded-none p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                      Key Discussion & Outcome
                    </span>
                    <p className="text-slate-900 font-medium leading-relaxed">
                      {insights.latestMeeting.outcome}
                    </p>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-none p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Recorded Notes
                    </span>
                    <p className="text-slate-800 whitespace-pre-line leading-relaxed">
                      {insights.latestMeeting.notes || "No notes entered for this meeting."}
                    </p>
                  </div>
                )}

                {insights.latestMeeting.followUpActions.length > 0 && (
                  <div className="text-[12.5px]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Action Points from Latest Meeting
                    </span>
                    <ul className="space-y-1 text-slate-800">
                      {insights.latestMeeting.followUpActions.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <ArrowRight className="w-3.5 h-3.5 text-[#D59D1C] mt-0.5 shrink-0" />
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {insights.latestMeeting.nextMeetingDate && (
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-black bg-amber-50 border border-amber-200 rounded-none px-3 py-2">
                    <Calendar className="w-4 h-4 text-[#D59D1C] shrink-0" />
                    <span>
                      Next Meeting Mentioned: {insights.latestMeeting.nextMeetingDate}
                    </span>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* 5. PREVIOUS MEETING HISTORY (UP TO 3 MEETINGS) */}
          <SectionCard
            id="brief-history"
            number="5"
            title="Previous Meeting History"
            icon={History}
            badge={
              totalMeetingCount > 0
                ? `Latest ${latestThreeMeetings.length} of ${totalMeetingCount}`
                : "0 Meetings"
            }
          >
            {latestThreeMeetings.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-none p-6 text-center text-[13px] text-slate-600 font-medium">
                No previous meeting records available.
              </div>
            ) : (
              <div className="space-y-3.5">
                {latestThreeMeetings.map((meeting, idx) => (
                  <div
                    key={meeting.id}
                    className="border border-slate-200 rounded-none p-4 bg-slate-50/40"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5 pb-2 border-b border-slate-200/70">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11.5px] font-bold px-2.5 py-0.5 rounded-none bg-black text-white">
                          Meeting #{meeting.meetingNumber}
                        </span>
                        <span className="text-[13px] font-bold text-black">
                          {meeting.formattedDate}
                        </span>
                        {idx === 0 && (
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-none bg-[#F5D958]/60 border border-[#D59D1C] text-black">
                            Latest
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-300 text-slate-800">
                          {meeting.mode}
                        </span>
                        {meeting.meetingType && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
                            {meeting.meetingType}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Original Meeting Notes preserved verbatim */}
                    <div className="mb-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                        Meeting Notes
                      </span>
                      <div className="text-[12.5px] text-slate-900 bg-white border border-slate-200 rounded-none p-3 whitespace-pre-line leading-relaxed font-medium">
                        {meeting.notes || "No notes recorded."}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                      {meeting.outcome && (
                        <div className="bg-white border border-slate-200 rounded-none p-2.5">
                          <span className="font-bold text-slate-600 block text-[11px] uppercase mb-0.5">
                            Outcome / Summary
                          </span>
                          <span className="text-slate-800">{meeting.outcome}</span>
                        </div>
                      )}

                      {meeting.followUpActions.length > 0 && (
                        <div className="bg-white border border-slate-200 rounded-none p-2.5">
                          <span className="font-bold text-slate-600 block text-[11px] uppercase mb-0.5">
                            Follow-up Actions
                          </span>
                          <ul className="space-y-0.5 text-slate-800">
                            {meeting.followUpActions.map((act, aIdx) => (
                              <li key={aIdx}>• {act}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {meeting.nextMeetingDate && (
                        <div className="bg-amber-50/70 border border-amber-200 rounded-none p-2.5 sm:col-span-2 flex items-center gap-1.5 text-amber-950 font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-[#D59D1C] shrink-0" />
                          <span>Next meeting date: {meeting.nextMeetingDate}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* 6. DECISIONS & COMMITMENTS */}
          <SectionCard
            id="brief-commitments"
            number="6"
            title="Decisions & Commitments"
            icon={CheckCircle2}
            badge={`${insights.decisions.length + insights.commitments.length} Identified`}
          >
            {insights.decisions.length === 0 && insights.commitments.length === 0 ? (
              <p className="text-[13px] text-slate-600">
                No explicit decisions or promises were identified from the current notes. Review the
                original meeting notes above for full context.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
                <div className="border border-slate-200 rounded-none p-3.5 bg-slate-50/40">
                  <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Decisions Made
                  </h4>
                  {insights.decisions.length === 0 ? (
                    <p className="text-slate-500">No explicit decisions detected in notes.</p>
                  ) : (
                    <ul className="space-y-2">
                      {insights.decisions.map((d, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-slate-900">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          <span>
                            {d.text}{" "}
                            <span className="text-[11px] text-slate-500">({d.source})</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border border-slate-200 rounded-none p-3.5 bg-[#FFFDF5]">
                  <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Commitments & Promises
                  </h4>
                  {insights.commitments.length === 0 ? (
                    <p className="text-slate-500">No explicit commitments detected in notes.</p>
                  ) : (
                    <ul className="space-y-2">
                      {insights.commitments.map((c, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-slate-900">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none bg-[#F5D958]/60 border border-[#D59D1C] text-black shrink-0 mt-0.5">
                            {c.owner}
                          </span>
                          <span>
                            {c.text}{" "}
                            <span className="text-[11px] text-slate-500">({c.source})</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </SectionCard>

          {/* 7. PENDING FOLLOW-UPS */}
          <SectionCard
            id="brief-followups"
            number="7"
            title="Pending Follow-ups"
            icon={Clock}
            badge={`${totalPendingCount} Pending`}
          >
            {totalPendingCount === 0 ? (
              <p className="text-[13px] text-slate-600">
                No pending CRM tasks or additional follow-up reminders found.
              </p>
            ) : (
              <div className="space-y-3 text-[12.5px]">
                {insights.openTasks.map((task, idx) => (
                  <div
                    key={task.id || `task-${idx}`}
                    className={`border rounded-none p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      task.isOverdue
                        ? "bg-red-50/50 border-red-200"
                        : "bg-slate-50/50 border-slate-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-black">{task.title}</span>
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-none bg-[#F5D958]/50 border border-[#E0B12D] text-black">
                          {task.owner}
                        </span>
                        {task.category && (
                          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-none bg-white border border-slate-200 text-slate-700">
                            {task.category}
                          </span>
                        )}
                      </div>
                      {task.description && (
                        <p className="text-slate-700 mt-0.5">{task.description}</p>
                      )}
                    </div>
                    <span
                      className={`text-[11.5px] font-bold shrink-0 ${
                        task.isOverdue ? "text-red-700" : "text-slate-700"
                      }`}
                    >
                      {task.dueLabel}
                    </span>
                  </div>
                ))}

                {insights.noteFollowUps.map((f, idx) => (
                  <div
                    key={`note-fu-${idx}`}
                    className="border border-slate-200 rounded-none p-3 bg-[#FFFDF5] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-none bg-amber-100 border border-amber-300 text-amber-950 shrink-0 mt-0.5">
                        {f.owner}
                      </span>
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900">{f.text}</span>
                        <span className="text-[11px] text-slate-500 ml-1.5">
                          ({f.source})
                        </span>
                      </div>
                    </div>
                    {f.due && (
                      <span className="text-[11.5px] font-semibold text-slate-700 shrink-0">
                        {f.due}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* 8. RECOMMENDED NEXT MEETING AGENDA */}
          <SectionCard
            id="brief-agenda"
            number="8"
            title="Recommended Next Meeting Agenda"
            icon={ListChecks}
            badge={`${insights.agenda.length} Topics`}
          >
            <ol className="space-y-2.5">
              {insights.agenda.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-none bg-[#FFFDF5] border border-[#E0B12D]/35 text-[13px]"
                >
                  <span className="w-5 h-5 rounded-full bg-[#E0B12D] text-black text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-none bg-white border border-slate-300 text-slate-800 mr-2">
                      {item.priority}
                    </span>
                    <span className="font-medium text-slate-900">{item.topic}</span>
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>
        </div>

        {/* ── Modal Footer ────────────────────────────────────────────────── */}
        <div className="px-5 py-3.5 sm:px-7 sm:py-4 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap bg-white shrink-0">
          <button
            type="button"
            onClick={() => handleCopyValue(plainTextBrief, "fullBrief")}
            className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            {copiedKey === "fullBrief" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Copied brief!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-black" />
                <span>Copy brief</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            {onOpenLogNotes && (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenLogNotes();
                }}
                className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-4 py-1.5 rounded-none text-[13px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              >
                <NotebookText className="w-4 h-4" />
                <span>Log notes</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onClose?.()}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-3.5 py-1.5 rounded-none text-[13px] font-semibold cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MeetingBrief;
export { MeetingBrief };
