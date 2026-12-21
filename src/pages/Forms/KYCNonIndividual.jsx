import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { PDFViewer } from "@embedpdf/viewer-react";
import { fillCamskraNonIndividualPdfForm } from "./kycnonindividualPdfFiller";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const KYC_NON_INDIVIDUAL_PDF_URL = "/forms/ckyc-non-individual.pdf";
const OUTPUT_PDF_FILENAME = "CAMSKRA_Non_Individual_KYC_Completed.pdf";

const ENTITY_CONSTITUTION_OPTIONS = [
  { code: "A", label: "A — Sole Proprietorship" },
  { code: "B", label: "B — Partnership Firm" },
  { code: "C", label: "C — HUF" },
  { code: "D", label: "D — Private Limited Company" },
  { code: "E", label: "E — Public Limited Company" },
  { code: "F", label: "F — Society" },
  { code: "G", label: "G — Association of Persons (AOP) / Body of Individuals (BOI)" },
  { code: "H", label: "H — Trust" },
  { code: "I", label: "I — Liquidator" },
  { code: "J", label: "J — Limited Liability Partnership" },
  { code: "K", label: "K — Artificial Liability Partnership" },
  { code: "L", label: "L — Public Sector Banks" },
  { code: "M", label: "M — Central/State Government Department or Agency" },
  { code: "N", label: "N — Section 8 Companies (Companies Act, 2013)" },
  { code: "O", label: "O — Artificial Juridical Person" },
  {
    code: "P",
    label: "P — International Organisation / Foreign Embassy / Consular Office, etc.",
  },
  { code: "Q", label: "Q — Not Categorized" },
  { code: "R", label: "R — Others (Specify)" },
  { code: "S", label: "S — Foreign Portfolio Investors" },
];

const ENTITY_POI_OPTIONS = [
  {
    key: "officiallyValidDoc",
    label: "Officially valid document(s) in respect of person authorised to transact",
  },
  { key: "certIncorporation", label: "Certificate of Incorporation/Formation" },
  { key: "registrationCertificate", label: "Registration Certificate" },
  { key: "memorandumArticles", label: "Memorandum and Articles of Association" },
  { key: "partnershipDeed", label: "Partnership Deed" },
  { key: "trustDeed", label: "Trust Deed" },
  { key: "boardResolution", label: "Resolution of Board/Managing Committee" },
  {
    key: "powerOfAttorney",
    label: "Power of Attorney granted to its manager, officers or employees to transact on its behalf",
  },
  { key: "activityProof1", label: "Activity proof – 1 (For Sole Proprietorship Only)" },
  { key: "activityProof2", label: "Activity proof – 2 (For Sole Proprietorship Only)" },
];

const RELATED_PERSON_TYPES = [
  { key: "director", label: "Director" },
  { key: "promoter", label: "Promoter" },
  { key: "karta", label: "Karta" },
  { key: "trustee", label: "Trustee" },
  { key: "partner", label: "Partner" },
  { key: "courtAppointmentOfficial", label: "Court Appointment Official" },
  { key: "proprietor", label: "Proprietor" },
  { key: "beneficiary", label: "Beneficiary" },
  { key: "authorisedSignatory", label: "Authorised Signatory" },
  { key: "beneficialOwner", label: "Beneficial Owner" },
  { key: "poaHolder", label: "Power of Attorney Holder" },
  { key: "other", label: "Other (Please specify)" },
];

const RP_OVD_OPTIONS = [
  { value: "A", label: "A — Passport Number" },
  { value: "B", label: "B — Voter ID Card" },
  { value: "C", label: "C — Driving Licence" },
  { value: "D", label: "D — NREGA Job Card" },
  { value: "E", label: "E — National Population Register Letter" },
  { value: "F", label: "F — Proof of Possession of Aadhaar" },
  { value: "EKYC", label: "E-KYC Authentication" },
  { value: "OFFLINE_AADHAAR", label: "Offline verification of Aadhaar" },
];

const RP_CURRENT_OVD_OPTIONS = [
  ...RP_OVD_OPTIONS,
  { value: "DEEMED_POA", label: "IV — Deemed PoA" },
  { value: "SELF_DECLARATION", label: "V — Self-Declaration" },
];

const AADHAAR_MASK_INSTRUCTION =
  "Provide only the last 4 digits of Aadhaar (first 8 digits are redacted per CKYCR guidelines).";

const inputCls =
  "w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black bg-white placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D] transition-colors shadow-2xs disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const labelCls = "block text-[12px] font-semibold text-black mb-1";
const errorCls = "text-[11px] text-red-600 font-medium mt-1";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

const getTodayIsoDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const isNonEmpty = (val) => Boolean(String(val ?? "").trim());
const isValidPin = (val) => /^[A-Za-z0-9]{4,6}$/.test(String(val ?? "").trim());
const isValidTwoLetterCode = (val) => /^[A-Za-z]{2}$/.test(String(val ?? "").trim());
const isValidPanFormat = (val) =>
  /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(val ?? "").trim().toUpperCase());
const isValidEmailFormat = (val) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val ?? "").trim());

const isValidPastOrTodayDate = (val) => {
  if (!val) return false;
  const d = new Date(val);
  return !isNaN(d.getTime()) && d <= new Date();
};

const computeNonIndividualRequiredProgress = (values = {}) => {
  const regAddr = values.regAddress || {};
  const localAddr = values.localAddress || {};
  const entityPoi = values.entityPoi || {};
  const localSame = Boolean(values.localSameAsRegistered);

  // 1. Entity Details
  const sec1Checks = [
    { label: "Application Type", done: isNonEmpty(values.applicationType) },
    { label: "Entity Name", done: isNonEmpty(values.entityName) },
    { label: "Entity Constitution Type", done: isNonEmpty(values.entityConstitutionType) },
    {
      label: "Date of Incorporation/Formation",
      done: isValidPastOrTodayDate(values.dateOfIncorporation),
    },
    { label: "Place of Incorporation/Formation", done: isNonEmpty(values.placeOfIncorporation) },
    {
      label: "Country of Incorporation/Formation",
      done: isValidTwoLetterCode(values.countryOfIncorporation),
    },
    { label: "Entity PAN", done: isValidPanFormat(values.pan) },
  ];
  if (values.applicationType === "Update") {
    sec1Checks.push({ label: "Entity KYC Number", done: isNonEmpty(values.kycNumber) });
  }
  if (values.entityConstitutionType === "R") {
    sec1Checks.push({
      label: "Other Constitution Type",
      done: isNonEmpty(values.entityConstitutionOthers),
    });
  }

  // 2. Entity Proof of Identity
  const hasAnyEntityPoi = ENTITY_POI_OPTIONS.some((o) => Boolean(entityPoi[o.key]));
  const sec2Checks = [{ label: "Entity Proof of Identity (POI)", done: hasAnyEntityPoi }];
  if (entityPoi.registrationCertificate) {
    sec2Checks.push({
      label: "Registration Certificate No.",
      done: isNonEmpty(values.poiRegnCertificateNo),
    });
  }

  // 3.1 Registered Office Address
  const sec31Checks = [
    { label: "Registered Proof of Address", done: isNonEmpty(values.regPoaType) },
    { label: "Registered Address Line 1", done: isNonEmpty(regAddr.line1) },
    { label: "Registered City/Town/Village", done: isNonEmpty(regAddr.city) },
    { label: "Registered District", done: isNonEmpty(regAddr.district) },
    { label: "Registered Pin/Post Code", done: isValidPin(regAddr.pinCode) },
    { label: "Registered State/U.T Code", done: isValidTwoLetterCode(regAddr.stateCode) },
    { label: "Registered Country Code", done: isValidTwoLetterCode(regAddr.countryCode) },
  ];
  if (values.regPoaType === "OTHER") {
    sec31Checks.push({
      label: "Other Proof of Address Name",
      done: isNonEmpty(values.poaOtherDocumentText),
    });
  }

  // 3.2 Local Address in India
  const sec32Checks = [];
  if (!localSame) {
    sec32Checks.push(
      { label: "Local Address Line 1", done: isNonEmpty(localAddr.line1) },
      { label: "Local City/Town/Village", done: isNonEmpty(localAddr.city) },
      { label: "Local District", done: isNonEmpty(localAddr.district) },
      { label: "Local Pin/Post Code", done: isValidPin(localAddr.pinCode) },
      { label: "Local State/U.T Code", done: isValidTwoLetterCode(localAddr.stateCode) },
      { label: "Local Country Code", done: isValidTwoLetterCode(localAddr.countryCode) }
    );
  }

  // 4. Entity Contact Details
  const mobile1Digits = String(values.mobile1 ?? "").replace(/\D/g, "");
  const sec4Checks = [
    {
      label: "Primary Mobile Number",
      done: mobile1Digits.length >= 10 && mobile1Digits.length <= 13,
    },
    { label: "Primary Email ID", done: isValidEmailFormat(values.email1) },
  ];

  // 5 & 7. Related Persons Count & Entity Declaration
  const sec5And7Checks = [
    { label: "Number of Related Persons", done: Number(values.relatedPersonsCount) >= 1 },
    { label: "True & Correct Declaration", done: Boolean(values.declTrueAndCorrect) },
    { label: "Statutory Compliance Declaration", done: Boolean(values.declCompliance) },
    { label: "CKYCR SMS/Email Consent", done: Boolean(values.declConsent) },
    { label: "Declaration Date", done: isNonEmpty(values.declarationDate) },
    { label: "Declaration Place", done: isNonEmpty(values.declarationPlace) },
  ];

  // Annexure A2 — Related Person
  const rp = values.relatedPerson || {};
  const rpTypes = rp.types || {};
  const hasRpType = RELATED_PERSON_TYPES.some((t) => Boolean(rpTypes[t.key]));
  const hasRpKyc = isNonEmpty(rp.kycNumber);

  const a2Checks = [
    { label: "Related Person Action", done: isNonEmpty(rp.actionType) },
    { label: "Related Person Type", done: hasRpType },
    { label: "Related Person First Name", done: isNonEmpty(rp.firstName) },
  ];
  if (rpTypes.director) {
    a2Checks.push({ label: "Director DIN", done: isNonEmpty(rp.din) });
  }
  if (!hasRpKyc) {
    const rpPoiAddr = rp.poiAddress || {};
    const rpMobileDigits = String(rp.mobile ?? "").replace(/\D/g, "");
    a2Checks.push(
      { label: "Related Person Father/Spouse First Name", done: isNonEmpty(rp.fatherFirstName) },
      { label: "Related Person DOB", done: isValidPastOrTodayDate(rp.dateOfBirth) },
      { label: "Related Person Gender", done: isNonEmpty(rp.gender) },
      { label: "Related Person Nationality", done: isNonEmpty(rp.nationality) },
      { label: "Related Person PAN", done: isValidPanFormat(rp.pan) },
      { label: "Related Person POI Document", done: isNonEmpty(rp.poiDocType) },
      { label: "Related Person POI Address Line 1", done: isNonEmpty(rpPoiAddr.line1) },
      { label: "Related Person POI City", done: isNonEmpty(rpPoiAddr.city) },
      { label: "Related Person POI District", done: isNonEmpty(rpPoiAddr.district) },
      { label: "Related Person POI Pin Code", done: isValidPin(rpPoiAddr.pinCode) },
      { label: "Related Person POI State Code", done: isValidTwoLetterCode(rpPoiAddr.stateCode) },
      { label: "Related Person POI Country Code", done: isValidTwoLetterCode(rpPoiAddr.countryCode) },
      {
        label: "Related Person Mobile",
        done: rpMobileDigits.length >= 10 && rpMobileDigits.length <= 13,
      },
      { label: "Related Person Email", done: isValidEmailFormat(rp.email) }
    );
  }

  const sections = [
    { id: "sec1", label: "1. Entity Details", checks: sec1Checks },
    { id: "sec2", label: "2. Entity POI", checks: sec2Checks },
    { id: "sec31", label: "3.1 Registered Address", checks: sec31Checks },
    {
      id: "sec32",
      label: "3.2 Local Address",
      checks: sec32Checks,
      skipped: localSame,
    },
    { id: "sec4", label: "4. Contact Details", checks: sec4Checks },
    { id: "sec57", label: "5 & 7. Related & Decl.", checks: sec5And7Checks },
    { id: "a2", label: "Annexure A2: Related Person", checks: a2Checks },
  ].map((sec) => {
    const total = sec.checks.length;
    const completed = sec.checks.filter((c) => c.done).length;
    return { ...sec, total, completed };
  });

  const allChecks = sections.flatMap((s) => s.checks);
  const total = allChecks.length;
  const completed = allChecks.filter((c) => c.done).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  const missingLabels = allChecks.filter((c) => !c.done).map((c) => c.label);

  return { total, completed, percentage, sections, missingLabels };
};

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE SUB-COMPONENTS (Address Grid, Name Row, OVD Block)
// ─────────────────────────────────────────────────────────────────────────────

const getNestedError = (obj, path) =>
  path.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);

const AddressFieldsGrid = ({
  fieldPrefix,
  labelPrefix = "",
  required = true,
  disabled = false,
  line1Max = 46,
  register,
  errors,
}) => {
  const errLine1 = getNestedError(errors, `${fieldPrefix}.line1`);
  const errCity = getNestedError(errors, `${fieldPrefix}.city`);
  const errDistrict = getNestedError(errors, `${fieldPrefix}.district`);
  const errPin = getNestedError(errors, `${fieldPrefix}.pinCode`);
  const errState = getNestedError(errors, `${fieldPrefix}.stateCode`);
  const errCountry = getNestedError(errors, `${fieldPrefix}.countryCode`);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div className="sm:col-span-2 lg:col-span-4">
        <label className={labelCls}>
          Line 1 {required && <span className="text-red-600">*</span>}
        </label>
        <input
          type="text"
          maxLength={line1Max}
          disabled={disabled}
          placeholder="Building / Street / Premise"
          {...register(`${fieldPrefix}.line1`, {
            validate: (v) =>
              !required || disabled || isNonEmpty(v) || `${labelPrefix}Address Line 1 is required`,
          })}
          className={`${inputCls} uppercase`}
        />
        {errLine1 && <p className={errorCls}>{errLine1.message}</p>}
      </div>

      <div className="sm:col-span-2 lg:col-span-2">
        <label className={labelCls}>Line 2</label>
        <input
          type="text"
          maxLength={line1Max}
          disabled={disabled}
          placeholder="Area / Locality"
          {...register(`${fieldPrefix}.line2`)}
          className={`${inputCls} uppercase`}
        />
      </div>

      <div className="sm:col-span-2 lg:col-span-2">
        <label className={labelCls}>Line 3</label>
        <input
          type="text"
          maxLength={30}
          disabled={disabled}
          placeholder="Landmark"
          {...register(`${fieldPrefix}.line3`)}
          className={`${inputCls} uppercase`}
        />
      </div>

      <div>
        <label className={labelCls}>
          City/Town/Village {required && <span className="text-red-600">*</span>}
        </label>
        <input
          type="text"
          maxLength={10}
          disabled={disabled}
          placeholder="e.g. Mumbai"
          {...register(`${fieldPrefix}.city`, {
            validate: (v) =>
              !required || disabled || isNonEmpty(v) || `${labelPrefix}City is required`,
          })}
          className={`${inputCls} uppercase`}
        />
        {errCity && <p className={errorCls}>{errCity.message}</p>}
      </div>

      <div>
        <label className={labelCls}>
          District {required && <span className="text-red-600">*</span>}
        </label>
        <input
          type="text"
          maxLength={12}
          disabled={disabled}
          placeholder="e.g. Mumbai"
          {...register(`${fieldPrefix}.district`, {
            validate: (v) =>
              !required || disabled || isNonEmpty(v) || `${labelPrefix}District is required`,
          })}
          className={`${inputCls} uppercase`}
        />
        {errDistrict && <p className={errorCls}>{errDistrict.message}</p>}
      </div>

      <div>
        <label className={labelCls}>
          Pin/Post Code {required && <span className="text-red-600">*</span>}
        </label>
        <input
          type="text"
          maxLength={6}
          disabled={disabled}
          placeholder="e.g. 400001"
          {...register(`${fieldPrefix}.pinCode`, {
            validate: (v) => {
              if (!required || disabled) return true;
              if (!isNonEmpty(v)) return `${labelPrefix}Pin/Post Code is required`;
              if (!isValidPin(v)) return "Enter 4–6 character Pin/Post Code";
              return true;
            },
          })}
          className={`${inputCls} uppercase`}
        />
        {errPin && <p className={errorCls}>{errPin.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>
            State/U.T Code {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={2}
            disabled={disabled}
            placeholder="e.g. MH"
            {...register(`${fieldPrefix}.stateCode`, {
              validate: (v) => {
                if (!required || disabled) return true;
                if (!isNonEmpty(v)) return "State code required";
                if (!isValidTwoLetterCode(v)) return "Use 2-letter code";
                return true;
              },
            })}
            className={`${inputCls} uppercase`}
          />
          {errState && <p className={errorCls}>{errState.message}</p>}
        </div>

        <div>
          <label className={labelCls}>
            ISO 3166 Country {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={2}
            disabled={disabled}
            placeholder="e.g. IN"
            {...register(`${fieldPrefix}.countryCode`, {
              validate: (v) => {
                if (!required || disabled) return true;
                if (!isNonEmpty(v)) return "Country required";
                if (!isValidTwoLetterCode(v)) return "Use 2-letter code";
                return true;
              },
            })}
            className={`${inputCls} uppercase`}
          />
          {errCountry && <p className={errorCls}>{errCountry.message}</p>}
        </div>
      </div>
    </div>
  );
};

const NamePartsRow = ({
  title,
  fieldPrefix,
  firstKey,
  middleKey,
  lastKey,
  prefixKey,
  required = false,
  register,
  errors,
}) => {
  const errFirst = getNestedError(errors, `${fieldPrefix}.${firstKey}`);
  return (
    <div>
      <label className={labelCls}>
        {title} {required && <span className="text-red-600">*</span>}
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <input
          type="text"
          maxLength={3}
          placeholder="Prefix"
          {...register(`${fieldPrefix}.${prefixKey}`)}
          className={`${inputCls} uppercase`}
        />
        <div>
          <input
            type="text"
            maxLength={12}
            placeholder={`First Name${required ? " *" : ""}`}
            {...register(`${fieldPrefix}.${firstKey}`, {
              validate: (v) => !required || isNonEmpty(v) || `${title} First Name is required`,
            })}
            className={`${inputCls} uppercase`}
          />
          {errFirst && <p className={errorCls}>{errFirst.message}</p>}
        </div>
        <input
          type="text"
          maxLength={12}
          placeholder="Middle Name"
          {...register(`${fieldPrefix}.${middleKey}`)}
          className={`${inputCls} uppercase`}
        />
        <input
          type="text"
          maxLength={12}
          placeholder="Last Name"
          {...register(`${fieldPrefix}.${lastKey}`)}
          className={`${inputCls} uppercase`}
        />
      </div>
    </div>
  );
};

const RpOvdSection = ({
  options,
  radioField,
  selectedDocType,
  disabled = false,
  required = false,
  prefix,
  withDlExpiry = false,
  register,
  errors,
}) => {
  const isAadhaar =
    selectedDocType === "F" ||
    selectedDocType === "EKYC" ||
    selectedDocType === "OFFLINE_AADHAAR";

  const passportErr = getNestedError(errors, `${prefix}PassportNumber`);
  const voterErr = getNestedError(errors, `${prefix}VoterId`);
  const dlErr = getNestedError(errors, `${prefix}DrivingLicence`);
  const dlExpErr = getNestedError(errors, `${prefix}DrivingLicenceExpiry`);
  const nregaErr = getNestedError(errors, `${prefix}NregaNumber`);
  const nprErr = getNestedError(errors, `${prefix}NprNumber`);
  const aadhaarErr = getNestedError(errors, `${prefix}AadhaarLast4`);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((opt) => (
          <label
            key={opt.value}
            className={`flex items-center gap-2 border rounded-none px-3 py-2 text-[12.5px] cursor-pointer transition-colors ${
              disabled
                ? "opacity-55 cursor-not-allowed border-slate-200 bg-slate-50"
                : selectedDocType === opt.value
                  ? "border-[#E0B12D] bg-[#F3D34F]/10 font-semibold text-black"
                  : "border-slate-200 hover:border-slate-300 text-slate-800"
            }`}
          >
            <input
              type="radio"
              value={opt.value}
              disabled={disabled}
              {...register(radioField)}
              className="w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>

      {!disabled && selectedDocType === "A" && (
        <div className="max-w-xs">
          <label className={labelCls}>
            Passport Number {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={8}
            placeholder="Enter Passport Number"
            {...register(`${prefix}PassportNumber`, {
              validate: (v) =>
                !required || selectedDocType !== "A" || isNonEmpty(v) || "Passport No. required",
            })}
            className={`${inputCls} uppercase`}
          />
          {passportErr && <p className={errorCls}>{passportErr.message}</p>}
        </div>
      )}

      {!disabled && selectedDocType === "B" && (
        <div className="max-w-xs">
          <label className={labelCls}>
            Voter ID Card Number {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={14}
            placeholder="Enter Voter ID Card"
            {...register(`${prefix}VoterId`, {
              validate: (v) =>
                !required || selectedDocType !== "B" || isNonEmpty(v) || "Voter ID required",
            })}
            className={`${inputCls} uppercase`}
          />
          {voterErr && <p className={errorCls}>{voterErr.message}</p>}
        </div>
      )}

      {!disabled && selectedDocType === "C" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl">
          <div>
            <label className={labelCls}>
              Driving Licence Number {required && <span className="text-red-600">*</span>}
            </label>
            <input
              type="text"
              maxLength={15}
              placeholder="Enter Driving Licence"
              {...register(`${prefix}DrivingLicence`, {
                validate: (v) =>
                  !required || selectedDocType !== "C" || isNonEmpty(v) || "DL Number required",
              })}
              className={`${inputCls} uppercase`}
            />
            {dlErr && <p className={errorCls}>{dlErr.message}</p>}
          </div>

          {withDlExpiry && (
            <div>
              <label className={labelCls}>
                Driving Licence Expiry Date {required && <span className="text-red-600">*</span>}
              </label>
              <input
                type="date"
                {...register(`${prefix}DrivingLicenceExpiry`, {
                  validate: (v) =>
                    !required ||
                    selectedDocType !== "C" ||
                    Boolean(v) ||
                    "Driving Licence Expiry Date is required",
                })}
                className={inputCls}
              />
              {dlExpErr && <p className={errorCls}>{dlExpErr.message}</p>}
            </div>
          )}
        </div>
      )}

      {!disabled && selectedDocType === "D" && (
        <div className="max-w-sm">
          <label className={labelCls}>
            NREGA Job Card Number {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={25}
            placeholder="Enter NREGA Job Card"
            {...register(`${prefix}NregaNumber`, {
              validate: (v) =>
                !required || selectedDocType !== "D" || isNonEmpty(v) || "NREGA Number required",
            })}
            className={`${inputCls} uppercase`}
          />
          {nregaErr && <p className={errorCls}>{nregaErr.message}</p>}
        </div>
      )}

      {!disabled && selectedDocType === "E" && (
        <div className="max-w-sm">
          <label className={labelCls}>
            NPR Letter Number {required && <span className="text-red-600">*</span>}
          </label>
          <input
            type="text"
            maxLength={23}
            placeholder="Enter NPR Letter Number"
            {...register(`${prefix}NprNumber`, {
              validate: (v) =>
                !required || selectedDocType !== "E" || isNonEmpty(v) || "NPR Number required",
            })}
            className={`${inputCls} uppercase`}
          />
          {nprErr && <p className={errorCls}>{nprErr.message}</p>}
        </div>
      )}

      {!disabled && isAadhaar && (
        <div className="space-y-2.5">
          <div className="max-w-xs">
            <label className={labelCls}>Aadhaar Last 4 Digits</label>
            <input
              type="text"
              maxLength={4}
              placeholder="e.g. 1234"
              {...register(`${prefix}AadhaarLast4`, {
                validate: (v) =>
                  !isNonEmpty(v) ||
                  /^\d{4}$/.test(String(v).trim()) ||
                  "Enter last 4 digits only",
              })}
              className={inputCls}
            />
            {aadhaarErr && <p className={errorCls}>{aadhaarErr.message}</p>}
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-none px-3.5 py-2.5 text-[12px] text-amber-950 flex items-start gap-2">
            <Info className="w-4 h-4 text-[#D59D1C] shrink-0 mt-0.5" />
            <span>{AADHAAR_MASK_INSTRUCTION}</span>
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

const KYCNonIndividual = ({
  lead = null,
  onBack = null,
  currentStep = null,
  onStepChange = null,
}) => {
  const [internalStep, setInternalStep] = useState(2);
  const activeStep = currentStep ?? internalStep;
  const [entitySigPreview, setEntitySigPreview] = useState(null);
  const [rpPhotoPreview, setRpPhotoPreview] = useState(null);
  const [rpSigPreview, setRpSigPreview] = useState(null);
  const [showEntityAttestation, setShowEntityAttestation] = useState(false);
  const [showRpAttestation, setShowRpAttestation] = useState(false);

  const [previewPdfUrl, setPreviewPdfUrl] = useState("");
  const [previewPdfBytes, setPreviewPdfBytes] = useState(null);
  const [previewPdfFile, setPreviewPdfFile] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [pendingProceedValues, setPendingProceedValues] = useState(null);
  const [warningMissingFields, setWarningMissingFields] = useState([]);
  const [proceededWithWarnings, setProceededWithWarnings] = useState([]);

  const goToStep = (nextStep) => {
    if (typeof onStepChange === "function") {
      onStepChange(nextStep);
    } else {
      setInternalStep(nextStep);
    }
  };

  useEffect(() => {
    return () => {
      if (previewPdfUrl) {
        URL.revokeObjectURL(previewPdfUrl);
      }
    };
  }, [previewPdfUrl]);

  const {
    register,
    control,
    setValue,
    getValues,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      // Header & Entity Details (Section 1)
      applicationType: "",
      kycNumber: "",
      entityName: lead?.lead_name || "",
      entityConstitutionType: "D",
      entityConstitutionOthers: "",
      dateOfIncorporation: "",
      dateOfCommencement: "",
      placeOfIncorporation: "",
      countryOfIncorporation: "IN",
      tinIssuingCountry: "",
      pan: "",
      tinGstNumber: "",

      // Section 2: Proof of Identity (POI)
      entityPoi: {
        officiallyValidDoc: false,
        certIncorporation: true,
        registrationCertificate: false,
        memorandumArticles: false,
        partnershipDeed: false,
        trustDeed: false,
        boardResolution: false,
        powerOfAttorney: false,
        activityProof1: false,
        activityProof2: false,
      },
      poiCertIncorporationText: "",
      poiRegnCertificateNo: "",

      // Section 3.1: Registered Office Address
      regPoaType: "CERT_INC",
      poaOtherDocumentText: "",
      regAddress: {
        line1: lead?.address || "",
        line2: "",
        line3: "",
        city: "",
        district: "",
        pinCode: "",
        stateCode: "",
        countryCode: "IN",
      },

      // Section 3.2: Local Address in India
      localSameAsRegistered: false,
      localAddress: {
        line1: "",
        line2: "",
        line3: "",
        city: "",
        district: "",
        pinCode: "",
        stateCode: "",
        countryCode: "IN",
      },

      // Section 4: Entity Contact Details
      telOff: "",
      fax: "",
      mobile1: lead?.contact_no || "",
      email1: lead?.email || "",
      mobile2: "",
      email2: "",

      // Section 5: Number of Related Persons
      relatedPersonsCount: "01",

      // Section 6: Remarks
      remarks: "",

      // Section 7: Entity Applicant Declaration
      declTrueAndCorrect: false,
      declCompliance: false,
      declConsent: false,
      declarationDate: getTodayIsoDate(),
      declarationPlace: "",

      // Section 8: Attestation / Office Use
      attestation: {
        certifiedCopies: false,
        equivalentEDocument: false,
        identityVerificationDone: false,
        date: "",
        empName: "",
        empCode: "",
        empDesignation: "",
        empBranch: "",
        institutionName: "",
        institutionCode: "",
      },

      // Annexure A2 — Related Person (Pages 3 & 4)
      relatedPerson: {
        applicationType: "",
        headerKycNumber: "",
        actionType: "Addition",
        kycNumber: "",
        types: {
          director: false,
          promoter: false,
          karta: false,
          trustee: false,
          partner: false,
          courtAppointmentOfficial: false,
          proprietor: false,
          beneficiary: false,
          authorisedSignatory: true,
          beneficialOwner: false,
          poaHolder: false,
          other: false,
        },
        din: "",
        otherTypeSpecify: "",

        namePrefix: "",
        firstName: "",
        middleName: "",
        lastName: "",
        maidenPrefix: "",
        maidenFirstName: "",
        maidenMiddleName: "",
        maidenLastName: "",
        fatherPrefix: "",
        fatherFirstName: "",
        fatherMiddleName: "",
        fatherLastName: "",
        motherPrefix: "",
        motherFirstName: "",
        motherMiddleName: "",
        motherLastName: "",
        dateOfBirth: "",
        gender: "",
        nationality: "IN",
        nationalityCountryCode: "IN",
        pan: "",

        poiDocType: "A",
        poiPassportNumber: "",
        poiVoterId: "",
        poiDrivingLicence: "",
        poiDrivingLicenceExpiry: "",
        poiNregaNumber: "",
        poiNprNumber: "",
        poiAadhaarLast4: "",
        poiAddress: {
          line1: "",
          line2: "",
          line3: "",
          city: "",
          district: "",
          pinCode: "",
          stateCode: "",
          countryCode: "IN",
        },

        curSameAsAbove: false,
        curDocType: "A",
        curPassportNumber: "",
        curVoterId: "",
        curDrivingLicence: "",
        curNregaNumber: "",
        curNprNumber: "",
        curAadhaarLast4: "",
        curAddress: {
          line1: "",
          line2: "",
          line3: "",
          city: "",
          district: "",
          pinCode: "",
          stateCode: "",
          countryCode: "IN",
        },

        telOff: "",
        telRes: "",
        mobile: "",
        email: "",

        declarationDate: getTodayIsoDate(),
        declarationPlace: "",
        attestation: {
          certifiedCopies: false,
          ekycUidai: false,
          offlineVerification: false,
          digitalKyc: false,
          equivalentEDocument: false,
          date: "",
          empName: "",
          empCode: "",
          empDesignation: "",
          empBranch: "",
          institutionName: "",
          institutionCode: "",
        },
      },
    },
  });

  // Sync prefilled lead fields if lead changes
  useEffect(() => {
    if (!lead) return;
    reset((prev) => ({
      ...prev,
      entityName: lead.lead_name || prev.entityName,
      mobile1: lead.contact_no || prev.mobile1,
      email1: lead.email || prev.email1,
      regAddress: {
        ...prev.regAddress,
        line1: lead.address || prev.regAddress.line1,
      },
    }));
  }, [lead, reset]);

  const watchedValues = useWatch({ control });
  const applicationType = watchedValues?.applicationType;
  const entityConstitutionType = watchedValues?.entityConstitutionType;
  const entityPoi = watchedValues?.entityPoi || {};
  const regPoaType = watchedValues?.regPoaType;
  const localSameAsRegistered = watchedValues?.localSameAsRegistered;
  const regAddress = watchedValues?.regAddress;

  const rp = watchedValues?.relatedPerson || {};
  const rpTypes = rp.types || {};
  const rpNationality = rp.nationality;
  const rpPoiDocType = rp.poiDocType;
  const rpCurSameAsAbove = rp.curSameAsAbove;
  const rpCurDocType = rp.curDocType;
  const rpPoiAddress = rp.poiAddress;
  const rpHasKycNumber = isNonEmpty(rp.kycNumber);

  const requiredProgress = useMemo(
    () => computeNonIndividualRequiredProgress(watchedValues),
    [watchedValues]
  );

  // Sync Local Address UI fields when "Same as Registered Office Address" is checked
  useEffect(() => {
    if (localSameAsRegistered && regAddress) {
      setValue("localAddress.line1", regAddress.line1 || "", { shouldValidate: true });
      setValue("localAddress.line2", regAddress.line2 || "");
      setValue("localAddress.line3", regAddress.line3 || "");
      setValue("localAddress.city", regAddress.city || "", { shouldValidate: true });
      setValue("localAddress.district", regAddress.district || "", { shouldValidate: true });
      setValue("localAddress.pinCode", regAddress.pinCode || "", { shouldValidate: true });
      setValue("localAddress.stateCode", regAddress.stateCode || "", { shouldValidate: true });
      setValue("localAddress.countryCode", regAddress.countryCode || "", { shouldValidate: true });
    }
  }, [localSameAsRegistered, regAddress, setValue]);

  // Sync Annexure A2 Current Address UI fields when "Same as above mentioned address" is checked
  useEffect(() => {
    if (rpCurSameAsAbove && rpPoiAddress) {
      setValue("relatedPerson.curAddress.line1", rpPoiAddress.line1 || "");
      setValue("relatedPerson.curAddress.line2", rpPoiAddress.line2 || "");
      setValue("relatedPerson.curAddress.line3", rpPoiAddress.line3 || "");
      setValue("relatedPerson.curAddress.city", rpPoiAddress.city || "");
      setValue("relatedPerson.curAddress.district", rpPoiAddress.district || "");
      setValue("relatedPerson.curAddress.pinCode", rpPoiAddress.pinCode || "");
      setValue("relatedPerson.curAddress.stateCode", rpPoiAddress.stateCode || "");
      setValue("relatedPerson.curAddress.countryCode", rpPoiAddress.countryCode || "");
    }
  }, [rpCurSameAsAbove, rpPoiAddress, setValue]);

  const handleImageSelection = (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsDataURL(file);
  };

  const generatePdfAndGoToReview = async (values, acceptedMissing = []) => {
    setPdfError("");
    setPdfSuccess(false);
    setIsGeneratingPdf(true);

    try {
      const response = await fetch(KYC_NON_INDIVIDUAL_PDF_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load Non-Individual KYC PDF (HTTP ${response.status}).`);
      }

      const templateBytes = await response.arrayBuffer();
      const completedPdfBytes = await fillCamskraNonIndividualPdfForm(templateBytes, values);

      const pdfFile = new File([completedPdfBytes], OUTPUT_PDF_FILENAME, {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(pdfFile);

      setPreviewPdfBytes(completedPdfBytes);
      setPreviewPdfFile(pdfFile);
      setPreviewPdfUrl(url);
      setProceededWithWarnings(acceptedMissing);
      setWarningMissingFields([]);
      setPendingProceedValues(null);
      goToStep(3);
    } catch (err) {
      console.error("Failed to generate Non-Individual KYC PDF preview:", err);
      setPdfError(err?.message || "Failed to generate the pre-filled Non-Individual KYC PDF.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const onSubmitGeneratePreview = async (values) => {
    const { missingLabels } = computeNonIndividualRequiredProgress(values);
    if (missingLabels.length > 0) {
      setPdfError("");
      setPendingProceedValues(values);
      setWarningMissingFields(missingLabels);
      return;
    }
    await generatePdfAndGoToReview(values, []);
  };

  const onInvalidForm = () => {
    const currentValues = getValues();
    const { missingLabels } = computeNonIndividualRequiredProgress(currentValues);
    const warnings = missingLabels.length > 0 ? missingLabels : ["Some required fields"];
    setPdfError("");
    setPendingProceedValues(currentValues);
    setWarningMissingFields(warnings);
  };

  const handleAcceptWarningAndProceed = async () => {
    const valuesToUse = pendingProceedValues || getValues();
    await generatePdfAndGoToReview(valuesToUse, warningMissingFields);
  };

  const handleDismissWarningModal = () => {
    setWarningMissingFields([]);
    setPendingProceedValues(null);
    goToStep(2);
  };

  const handleDownloadPreviewPdf = () => {
    if (!previewPdfBytes && !previewPdfUrl) return;
    setPdfError("");

    const blob = previewPdfBytes
      ? new Blob([previewPdfBytes], { type: "application/pdf" })
      : null;
    const downloadUrl = blob ? URL.createObjectURL(blob) : previewPdfUrl;

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = OUTPUT_PDF_FILENAME;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (blob) {
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    }
    setPdfSuccess(true);
  };

  const warningModal =
    warningMissingFields.length > 0 ? (
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="non-ind-missing-warning-title"
      >
        <div className="bg-white rounded-none border border-amber-200 max-w-lg w-full p-5 sm:p-6 shadow-xl space-y-4 poppins-sans text-black">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-[#D59D1C] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="non-ind-missing-warning-title"
                  className="pt-serif font-bold text-[18px] text-black leading-snug"
                >
                  Incomplete Required Fields
                </h3>
                <p className="text-[12.5px] text-slate-600 mt-0.5">
                  {warningMissingFields.length === 1
                    ? `"${warningMissingFields[0]}" field is not filled in.`
                    : `${warningMissingFields.length} required fields are not filled in.`}{" "}
                  You can still proceed to Review &amp; Download with the entered information. Please
                  take note of required fields before proceeding.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismissWarningModal}
              className="text-slate-400 hover:text-black p-1 rounded-none transition-colors cursor-pointer"
              aria-label="Close warning"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto bg-amber-50/70 border border-amber-200 rounded-none p-3 space-y-1.5 text-[12px] text-amber-950">
            {warningMissingFields.map((fieldLabel) => (
              <div key={fieldLabel} className="flex items-start gap-2">
                <span className="text-[#D59D1C] font-bold">•</span>
                <span>
                  <strong className="text-black">{fieldLabel}</strong> is not filled in
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 flex-wrap">
            <button
              type="button"
              onClick={handleDismissWarningModal}
              className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Go Back &amp; Fill
            </button>
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleAcceptWarningAndProceed}
              className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-4 py-2 rounded-none shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>
                {isGeneratingPdf ? "Generating Preview..." : "Accept & Proceed to Review"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    ) : null;

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 3: REVIEW & DOWNLOAD KYC PDF
  // ───────────────────────────────────────────────────────────────────────────
  if (activeStep === 3) {
    return (
      <>
        <div className="flex flex-col w-full gap-5 poppins-sans text-black">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D59D1C] shrink-0" />
                <h2 className="pt-serif font-bold text-[20px] text-black leading-snug">
                  Review &amp; Download Non-Individual KYC PDF
                </h2>
              </div>
              <p className="text-[13px] text-slate-600 mt-0.5">
                {lead?.lead_name ? (
                  <>
                    Review the pre-filled CAMSKRA Legal Entity KYC form for{" "}
                    <strong className="text-black">{lead.lead_name}</strong> before downloading.
                  </>
                ) : (
                  "Review the pre-filled CAMSKRA Legal Entity KYC PDF below before downloading."
                )}
              </p>
            </div>

            <img
              src="/camskra.png"
              alt="CAMSKRA"
              className="h-8 w-auto object-contain self-start sm:self-center"
            />
          </div>

          {previewPdfFile ? (
            <div className="rounded-none border border-slate-200 bg-slate-100 overflow-hidden shadow-2xs">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between text-[12px] text-slate-600">
                <span>
                  Pre-filled PDF Preview:{" "}
                  <strong className="text-black">{OUTPUT_PDF_FILENAME}</strong>
                </span>
                <span className="text-slate-500">Original CAMSKRA AcroForm Preserved</span>
              </div>
              <div style={{ height: "800px" }}>
                <PDFViewer
                  src={previewPdfFile}
                  layout={(layout) =>
                    layout.removeBar("annotate").removeBar("shapes").removeBar("insert")
                  }
                  style={{ height: "100%", width: "100%" }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-none p-6 text-center space-y-3">
              <p className="text-[13.5px] text-slate-700 font-medium">
                Complete and submit the Non-Individual KYC details form to preview the pre-filled
                PDF here.
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="px-4 py-2 border border-slate-200 bg-white rounded-none text-[13px] font-semibold text-black hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to edit details</span>
                </button>
                <button
                  type="button"
                  disabled={isGeneratingPdf}
                  onClick={() => handleSubmit(onSubmitGeneratePreview, onInvalidForm)()}
                  className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-4 py-2 rounded-none shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isGeneratingPdf ? "Generating Preview..." : "Generate Pre-filled PDF"}
                </button>
              </div>
            </div>
          )}

          {proceededWithWarnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-none px-4 py-3 text-[12.5px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D59D1C] shrink-0 mt-0.5" />
              <span>
                Notice: The following required fields were not filled in:{" "}
                <strong>{proceededWithWarnings.join(", ")}</strong>. You can still review/download
                this PDF or go back to edit details.
              </span>
            </div>
          )}

          {pdfError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-none px-4 py-3 text-[13px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{pdfError}</span>
            </div>
          )}

          {pdfSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-none px-4 py-3 text-[13px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Completed Non-Individual KYC PDF downloaded as{" "}
                <strong>{OUTPUT_PDF_FILENAME}</strong>.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setPdfSuccess(false);
                setPdfError("");
                goToStep(2);
              }}
              className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to edit details</span>
            </button>

            {previewPdfUrl && (
              <button
                type="button"
                onClick={handleDownloadPreviewPdf}
                className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13.5px] px-5 py-2.5 rounded-none shadow-2xs flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Completed KYC PDF</span>
              </button>
            )}
          </div>
        </div>
        {warningModal}
      </>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STEP 2: FILLABLE FORM + STICKY DONUT TRACKER
  // ───────────────────────────────────────────────────────────────────────────
  const donutRadius = 30;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutDashOffset = donutCircumference * (1 - requiredProgress.percentage / 100);
  const remainingCount = requiredProgress.total - requiredProgress.completed;

  return (
    <>
      <form
        onSubmit={handleSubmit(onSubmitGeneratePreview, onInvalidForm)}
        noValidate
        className="flex flex-col w-full gap-6 poppins-sans text-black"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D59D1C] shrink-0" />
              <h2 className="pt-serif font-bold text-[20px] text-black leading-snug">
                KYC application (Legal Entity / Non-Individual)
              </h2>
            </div>
            <p className="text-[13px] text-slate-600 mt-0.5">
              {lead?.lead_name ? (
                <>
                  Completing details for <strong className="text-black">{lead.lead_name}</strong>
                  {remainingCount > 0 && (
                    <span className="text-slate-500"> · {remainingCount} required left</span>
                  )}
                </>
              ) : (
                "Complete all mandatory fields to generate your filled CAMSKRA Non-Individual KYC PDF."
              )}
            </p>
          </div>

          <img
            src="/camskra.png"
            alt="CAMSKRA"
            className="h-8 w-auto object-contain self-start sm:self-center"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_295px] gap-6 items-start">
          <div className="min-w-0 flex flex-col gap-6">
            {/* ═══════════════════════════════════════════════════════════════
                APPLICATION TYPE & SECTION 1 — ENTITY DETAILS
            ═══════════════════════════════════════════════════════════════ */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="pt-serif font-bold text-[16.5px] text-black">
                    1. Entity Details*
                  </h3>
                  <p className="text-[12px] text-slate-500 mt-0.5">
                    Central KYC Registry | Legal Entity / Other than Individuals
                  </p>
                </div>
              </div>

              {/* Entity Name */}
              <div>
                <label className={labelCls}>
                  Entity Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={82}
                  placeholder="Enter full registered name of the entity"
                  {...register("entityName", { required: "Entity Name is required" })}
                  className={`${inputCls} uppercase`}
                />
                {errors.entityName && <p className={errorCls}>{errors.entityName.message}</p>}
              </div>

              {/* Constitution Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>
                    Entity Constitution Type <span className="text-red-600">*</span>
                  </label>
                  <select
                    {...register("entityConstitutionType", {
                      required: "Entity Constitution Type is required",
                    })}
                    className={inputCls}
                  >
                    {ENTITY_CONSTITUTION_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {errors.entityConstitutionType && (
                    <p className={errorCls}>{errors.entityConstitutionType.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Constitution Details / Specify{" "}
                    {entityConstitutionType === "R" && <span className="text-red-600">*</span>}
                  </label>
                  <input
                    type="text"
                    maxLength={35}
                    placeholder={
                      entityConstitutionType === "R"
                        ? "Specify constitution type *"
                        : "Optional additional constitution detail"
                    }
                    {...register("entityConstitutionOthers", {
                      validate: (v) =>
                        entityConstitutionType !== "R" ||
                        isNonEmpty(v) ||
                        "Please specify entity constitution type",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.entityConstitutionOthers && (
                    <p className={errorCls}>{errors.entityConstitutionOthers.message}</p>
                  )}
                </div>
              </div>

              {/* Incorporation / Commencement / Place / Country */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className={labelCls}>
                    Date of Incorporation/Formation <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("dateOfIncorporation", {
                      required: "Date of Incorporation/Formation is required",
                      validate: (v) =>
                        isValidPastOrTodayDate(v) || "Enter a valid past/present date",
                    })}
                    className={inputCls}
                  />
                  {errors.dateOfIncorporation && (
                    <p className={errorCls}>{errors.dateOfIncorporation.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>Date of Commencement of Business</label>
                  <input type="date" {...register("dateOfCommencement")} className={inputCls} />
                </div>

                <div>
                  <label className={labelCls}>
                    Place of Incorporation/Formation <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="e.g. Mumbai"
                    {...register("placeOfIncorporation", {
                      required: "Place of Incorporation/Formation is required",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.placeOfIncorporation && (
                    <p className={errorCls}>{errors.placeOfIncorporation.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Country of Incorporation/Formation (ISO){" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. IN"
                    {...register("countryOfIncorporation", {
                      required: "Country code is required",
                      validate: (v) =>
                        isValidTwoLetterCode(v) || "Use 2-letter ISO country code",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.countryOfIncorporation && (
                    <p className={errorCls}>{errors.countryOfIncorporation.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>TIN or Equivalent Issuing Country (ISO)</label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. IN"
                    {...register("tinIssuingCountry", {
                      validate: (v) =>
                        !isNonEmpty(v) ||
                        isValidTwoLetterCode(v) ||
                        "Use 2-letter ISO country code",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.tinIssuingCountry && (
                    <p className={errorCls}>{errors.tinIssuingCountry.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    PAN <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="ABCDE1234F"
                    {...register("pan", {
                      required: "Entity PAN is required",
                      validate: (v) =>
                        isValidPanFormat(v) || "Invalid PAN format (e.g. ABCDE1234F)",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.pan && <p className={errorCls}>{errors.pan.message}</p>}
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={labelCls}>TIN / GST Registration Number</label>
                  <input
                    type="text"
                    maxLength={25}
                    placeholder="Optional TIN or GSTIN"
                    {...register("tinGstNumber")}
                    className={`${inputCls} uppercase`}
                  />
                </div>
              </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════
                SECTION 2 — PROOF OF IDENTITY (POI)*
            ═══════════════════════════════════════════════════════════════ */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  2. PROOF OF IDENTITY (POI)*
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  Select one or more applicable entity identity documents (Please refer instruction
                  B at the end).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ENTITY_POI_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    className={`flex items-start gap-2.5 border rounded-none px-3 py-2.5 text-[12.5px] cursor-pointer transition-colors ${
                      entityPoi[opt.key]
                        ? "border-[#E0B12D] bg-[#F3D34F]/10 font-semibold text-black"
                        : "border-slate-200 hover:border-slate-300 text-slate-800"
                    }`}
                  >
                    <input
                      type="checkbox"
                      {...register(`entityPoi.${opt.key}`)}
                      className="mt-0.5 w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              {(entityPoi.certIncorporation || entityPoi.registrationCertificate) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  {entityPoi.certIncorporation && (
                    <div>
                      <label className={labelCls}>
                        Certificate of Incorporation / Others (Specify)
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        placeholder="CIN / Incorporation Ref"
                        {...register("poiCertIncorporationText")}
                        className={`${inputCls} uppercase`}
                      />
                    </div>
                  )}

                  {entityPoi.registrationCertificate && (
                    <div>
                      <label className={labelCls}>
                        Regn Certificate No. <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        placeholder="Enter Registration Certificate Number"
                        {...register("poiRegnCertificateNo", {
                          validate: (v) =>
                            !entityPoi.registrationCertificate ||
                            isNonEmpty(v) ||
                            "Registration Certificate No. is required",
                        })}
                        className={`${inputCls} uppercase`}
                      />
                      {errors.poiRegnCertificateNo && (
                        <p className={errorCls}>{errors.poiRegnCertificateNo.message}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* ═══════════════════════════════════════════════════════════════
                SECTION 3 — ADDRESS (3.1 REGISTERED OFFICE + 3.2 LOCAL ADDRESS)
            ═══════════════════════════════════════════════════════════════ */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  3. ADDRESS (Please see instruction C at the end)
                </h3>
              </div>

              {/* 3.1 Registered Office Address */}
              <div className="space-y-4">
                <h4 className="text-[13.5px] font-bold text-black">
                  3.1 Registered Office Address / Place of Business*
                </h4>

                <div>
                  <label className={labelCls}>
                    Proof of Address <span className="text-red-600">*</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    {[
                      { value: "CERT_INC", label: "Certificate of Incorporation/Formation" },
                      { value: "REGN_CERT", label: "Registration Certificate" },
                      { value: "OTHER", label: "Other Document" },
                    ].map((opt) => (
                      <label
                        key={opt.value}
                        className="inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                      >
                        <input
                          type="radio"
                          value={opt.value}
                          {...register("regPoaType", {
                            required: "Proof of Address is required",
                          })}
                          className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {regPoaType === "OTHER" && (
                  <div className="max-w-md">
                    <label className={labelCls}>
                      Specify Other Document <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      placeholder="e.g. Utility Bill / Lease Agreement"
                      {...register("poaOtherDocumentText", {
                        validate: (v) =>
                          regPoaType !== "OTHER" ||
                          isNonEmpty(v) ||
                          "Please specify the other Proof of Address document",
                      })}
                      className={`${inputCls} uppercase`}
                    />
                    {errors.poaOtherDocumentText && (
                      <p className={errorCls}>{errors.poaOtherDocumentText.message}</p>
                    )}
                  </div>
                )}

                <AddressFieldsGrid
                  fieldPrefix="regAddress"
                  labelPrefix="Registered "
                  required
                  line1Max={46}
                  register={register}
                  errors={errors}
                />
              </div>

              {/* 3.2 Local Address in India */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[13.5px] font-bold text-black">
                    3.2 Local Address in India (If different from above)*
                  </h4>

                  <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-black cursor-pointer">
                    <input
                      type="checkbox"
                      {...register("localSameAsRegistered")}
                      className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                    />
                    <span>Same as Registered Office Address</span>
                  </label>
                </div>

                {localSameAsRegistered ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-none px-4 py-3 text-[12.5px] text-slate-600">
                    Local Address matches Registered Office Address above.
                  </div>
                ) : (
                  <AddressFieldsGrid
                    fieldPrefix="localAddress"
                    labelPrefix="Local "
                    required={!localSameAsRegistered}
                    disabled={localSameAsRegistered}
                    line1Max={46}
                    register={register}
                    errors={errors}
                  />
                )}
              </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════
                SECTION 4 — CONTACT DETAILS
            ═══════════════════════════════════════════════════════════════ */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  4. Contact Details
                </h3>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  All communications will be sent to Mobile number / Email-ID provided (Instruction D).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Tel. (Off)</label>
                  <input
                    type="tel"
                    maxLength={13}
                    placeholder="e.g. 022-22001100"
                    {...register("telOff")}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Fax</label>
                  <input
                    type="tel"
                    maxLength={13}
                    placeholder="e.g. 022-22001199"
                    {...register("fax")}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    Primary Mobile <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={15}
                    placeholder="e.g. +919876543210"
                    {...register("mobile1", {
                      required: "Primary Mobile number is required",
                      validate: (val) => {
                        const digits = String(val || "").replace(/\D/g, "");
                        return (
                          (digits.length >= 10 && digits.length <= 13) ||
                          "Enter a valid 10–12 digit mobile number"
                        );
                      },
                    })}
                    className={inputCls}
                  />
                  {errors.mobile1 && <p className={errorCls}>{errors.mobile1.message}</p>}
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label className={labelCls}>
                    Primary Email ID <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    maxLength={31}
                    placeholder="entity@example.com"
                    {...register("email1", {
                      required: "Primary Email ID is required",
                      validate: (v) => isValidEmailFormat(v) || "Enter a valid email address",
                    })}
                    className={inputCls}
                  />
                  {errors.email1 && <p className={errorCls}>{errors.email1.message}</p>}
                </div>

                <div>
                  <label className={labelCls}>Alternate Mobile</label>
                  <input
                    type="tel"
                    maxLength={15}
                    placeholder="Optional alternate mobile"
                    {...register("mobile2")}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Alternate Email ID</label>
                  <input
                    type="email"
                    maxLength={31}
                    placeholder="Optional alternate email"
                    {...register("email2", {
                      validate: (v) =>
                        !isNonEmpty(v) || isValidEmailFormat(v) || "Enter a valid email address",
                    })}
                    className={inputCls}
                  />
                  {errors.email2 && <p className={errorCls}>{errors.email2.message}</p>}
                </div>
              </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════
                SECTION 5 — NUMBER OF RELATED PERSONS & SECTION 6 — REMARKS
            ═══════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4">
              <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="pt-serif font-bold text-[15.5px] text-black">
                    5. Number of Related Persons
                  </h3>
                </div>
                <div>
                  <label className={labelCls}>
                    Count <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. 01"
                    {...register("relatedPersonsCount", {
                      required: "Number of Related Persons is required",
                      validate: (v) => Number(v) >= 1 || "Enter at least 1 related person",
                    })}
                    className={inputCls}
                  />
                  {errors.relatedPersonsCount && (
                    <p className={errorCls}>{errors.relatedPersonsCount.message}</p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">
                    Fill Annexure A-2 below for the related person.
                  </p>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="pt-serif font-bold text-[15.5px] text-black">
                    6. Remarks (If any)
                  </h3>
                </div>
                <Controller
                  name="remarks"
                  control={control}
                  render={({ field }) => (
                    <textarea
                      rows={3}
                      maxLength={162}
                      placeholder="Optional remarks (up to 3 lines of 54 characters in PDF)"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      className={`${inputCls} resize-y`}
                    />
                  )}
                />
              </section>
            </div>

            {/* ═══════════════════════════════════════════════════════════════
                SECTION 7 — APPLICANT DECLARATION & 8 — ATTESTATION
            ═══════════════════════════════════════════════════════════════ */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  7. Applicant Declaration
                </h3>
              </div>

              <div className="space-y-3 text-[12.5px] text-slate-800 leading-relaxed">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("declTrueAndCorrect", {
                      required: "You must confirm all declaration statements",
                    })}
                    className="mt-1 w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                  />
                  <span>
                    I hereby declare that the details furnished above are true and correct to the
                    best of my knowledge and belief and I undertake to inform you of any changes
                    therein, immediately. <span className="text-red-600">*</span>
                  </span>
                </label>
                {errors.declTrueAndCorrect && (
                  <p className={errorCls}>{errors.declTrueAndCorrect.message}</p>
                )}

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("declCompliance", {
                      required: "You must accept the statutory compliance declaration",
                    })}
                    className="mt-1 w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                  />
                  <span>
                    I hereby declare that I am not making this application for the purpose of
                    contravention of any Act, Rules, Regulations or any statute of legislation.{" "}
                    <span className="text-red-600">*</span>
                  </span>
                </label>
                {errors.declCompliance && (
                  <p className={errorCls}>{errors.declCompliance.message}</p>
                )}

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("declConsent", {
                      required: "You must provide consent to receive CKYCR updates",
                    })}
                    className="mt-1 w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                  />
                  <span>
                    I hereby consent to receiving information from Central KYC Registry through
                    SMS/Email on the above registered number/email address and sharing KYC data with
                    CKYCR / KRA / intermediaries. <span className="text-red-600">*</span>
                  </span>
                </label>
                {errors.declConsent && <p className={errorCls}>{errors.declConsent.message}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 items-start">
                <div>
                  <label className={labelCls}>
                    Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("declarationDate", {
                      required: "Declaration Date is required",
                    })}
                    className={inputCls}
                  />
                  {errors.declarationDate && (
                    <p className={errorCls}>{errors.declarationDate.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Place <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="e.g. Mumbai"
                    {...register("declarationPlace", {
                      required: "Declaration Place is required",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.declarationPlace && (
                    <p className={errorCls}>{errors.declarationPlace.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>Authorised Person Signature</label>
                  <label className="w-full h-[64px] border-2 border-dashed border-slate-300 hover:border-[#E0B12D] rounded-none bg-slate-50 flex items-center justify-center overflow-hidden cursor-pointer transition-colors px-3">
                    {entitySigPreview ? (
                      <img
                        src={entitySigPreview}
                        alt="Authorised Signature"
                        className="max-h-full w-auto object-contain"
                      />
                    ) : (
                      <span className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Attach signature (preview)</span>
                      </span>
                    )}
                  </label>
                </div>
              </div>

              {/* Section 8 Attestation (Collapsible Office Use) */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEntityAttestation((p) => !p)}
                  className="flex items-center justify-between w-full text-left text-[13px] font-semibold text-slate-700 hover:text-black cursor-pointer py-1"
                >
                  <span>8. Attestation / For Office Use only (Optional)</span>
                  {showEntityAttestation ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showEntityAttestation && (
                  <div className="mt-3 space-y-4 bg-slate-50 border border-slate-200/80 rounded-none p-4">
                    <div className="flex flex-wrap gap-5">
                      <label className="inline-flex items-center gap-2 text-[12.5px] cursor-pointer">
                        <input
                          type="checkbox"
                          {...register("attestation.certifiedCopies")}
                          className="w-4 h-4 accent-[#E0B12D]"
                        />
                        <span>Certified Copies</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-[12.5px] cursor-pointer">
                        <input
                          type="checkbox"
                          {...register("attestation.equivalentEDocument")}
                          className="w-4 h-4 accent-[#E0B12D]"
                        />
                        <span>Equivalent e-document</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-[12.5px] cursor-pointer">
                        <input
                          type="checkbox"
                          {...register("attestation.identityVerificationDone")}
                          className="w-4 h-4 accent-[#E0B12D]"
                        />
                        <span>Identity Verification Done</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Verification Date</label>
                        <input type="date" {...register("attestation.date")} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Emp. Name</label>
                        <input
                          type="text"
                          maxLength={17}
                          {...register("attestation.empName")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Emp. Code</label>
                        <input
                          type="text"
                          maxLength={17}
                          {...register("attestation.empCode")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Emp. Designation</label>
                        <input
                          type="text"
                          maxLength={17}
                          {...register("attestation.empDesignation")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Emp. Branch</label>
                        <input
                          type="text"
                          maxLength={17}
                          {...register("attestation.empBranch")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Institution Name</label>
                        <input
                          type="text"
                          maxLength={23}
                          {...register("attestation.institutionName")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Institution Code</label>
                        <input
                          type="text"
                          maxLength={23}
                          {...register("attestation.institutionCode")}
                          className={`${inputCls} uppercase`}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ═══════════════════════════════════════════════════════════════
                ANNEXURE A2 BANNER — RELATED PERSON (Pages 3 & 4)
            ═══════════════════════════════════════════════════════════════ */}
            <div className="bg-[#0f2942] text-white rounded-none px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
              <div>
                <h3 className="pt-serif font-bold text-[16px]">
                  Annexure A2 — Related Person Details
                </h3>
                <p className="text-[11.5px] text-white/80">
                  Pages 3 &amp; 4 of the CKYC Non-Individual Form
                </p>
              </div>
            </div>

            {/* A2 Section 1: Related Person Role & KYC No. */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  A2 — 1. Details of Related Person*
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50 border border-slate-200/80 rounded-none p-3.5">
                <div>
                  <label className={labelCls}>A2 Application Type</label>
                </div>

                <div>
                  <label className={labelCls}>Related Person Action *</label>
                  <div className="flex items-center flex-wrap gap-3 pt-1">
                    {["Addition", "Deletion", "Update"].map((action) => (
                      <label
                        key={action}
                        className="inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                      >
                        <input
                          type="radio"
                          value={action}
                          {...register("relatedPerson.actionType")}
                          className="w-4 h-4 accent-[#E0B12D]"
                        />
                        <span>{action}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Related Person KYC Number (if available)</label>
                  <input
                    type="text"
                    maxLength={14}
                    placeholder="14-digit CKYC Number"
                    {...register("relatedPerson.kycNumber")}
                    className={`${inputCls} uppercase`}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    If provided, only Type &amp; Name are required.
                  </p>
                </div>
              </div>

              {/* Related Person Type checkboxes */}
              <div>
                <label className={labelCls}>
                  Related Person Type <span className="text-red-600">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-1">
                  {RELATED_PERSON_TYPES.map((t) => (
                    <label
                      key={t.key}
                      className={`flex items-center gap-2 border rounded-none px-2.5 py-2 text-[12px] cursor-pointer transition-colors ${
                        rpTypes[t.key]
                          ? "border-[#E0B12D] bg-[#F3D34F]/10 font-semibold text-black"
                          : "border-slate-200 hover:border-slate-300 text-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        {...register(`relatedPerson.types.${t.key}`)}
                        className="w-3.5 h-3.5 accent-[#E0B12D] cursor-pointer shrink-0"
                      />
                      <span>{t.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {(rpTypes.director || rpTypes.other) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {rpTypes.director && (
                    <div>
                      <label className={labelCls}>
                        DIN (Director Identification Number){" "}
                        <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        placeholder="Mandatory if Director"
                        {...register("relatedPerson.din", {
                          validate: (v) =>
                            !rpTypes.director || isNonEmpty(v) || "DIN is mandatory for Director",
                        })}
                        className={`${inputCls} uppercase`}
                      />
                      {errors.relatedPerson?.din && (
                        <p className={errorCls}>{errors.relatedPerson.din.message}</p>
                      )}
                    </div>
                  )}

                  {rpTypes.other && (
                    <div>
                      <label className={labelCls}>Other Related Person Type (Specify)</label>
                      <input
                        type="text"
                        maxLength={20}
                        placeholder="Specify role"
                        {...register("relatedPerson.otherTypeSpecify")}
                        className={`${inputCls} uppercase`}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* A2 1.1 Personal Details */}
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <h4 className="text-[14px] font-bold text-black">
                  A2 — 1.1 Personal Details (Related Person)
                </h4>

                <NamePartsRow
                  title="Name (Same as ID proof)"
                  fieldPrefix="relatedPerson"
                  prefixKey="namePrefix"
                  firstKey="firstName"
                  middleKey="middleName"
                  lastKey="lastName"
                  required
                  register={register}
                  errors={errors}
                />

                <NamePartsRow
                  title="Maiden Name"
                  fieldPrefix="relatedPerson"
                  prefixKey="maidenPrefix"
                  firstKey="maidenFirstName"
                  middleKey="maidenMiddleName"
                  lastKey="maidenLastName"
                  register={register}
                  errors={errors}
                />

                <NamePartsRow
                  title="Father / Spouse Name"
                  fieldPrefix="relatedPerson"
                  prefixKey="fatherPrefix"
                  firstKey="fatherFirstName"
                  middleKey="fatherMiddleName"
                  lastKey="fatherLastName"
                  required={!rpHasKycNumber}
                  register={register}
                  errors={errors}
                />

                <NamePartsRow
                  title="Mother Name"
                  fieldPrefix="relatedPerson"
                  prefixKey="motherPrefix"
                  firstKey="motherFirstName"
                  middleKey="motherMiddleName"
                  lastKey="motherLastName"
                  register={register}
                  errors={errors}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className={labelCls}>
                      Date of Birth {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type="date"
                      {...register("relatedPerson.dateOfBirth", {
                        validate: (v) =>
                          rpHasKycNumber ||
                          isValidPastOrTodayDate(v) ||
                          "Valid Date of Birth is required",
                      })}
                      className={inputCls}
                    />
                    {errors.relatedPerson?.dateOfBirth && (
                      <p className={errorCls}>{errors.relatedPerson.dateOfBirth.message}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelCls}>
                      Gender {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <div className="flex items-center flex-wrap gap-3 pt-2">
                      {[
                        { value: "M", label: "Male" },
                        { value: "F", label: "Female" },
                        { value: "T", label: "Transgender" },
                      ].map((g) => (
                        <label
                          key={g.value}
                          className="inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                        >
                          <input
                            type="radio"
                            value={g.value}
                            {...register("relatedPerson.gender", {
                              validate: (v) =>
                                rpHasKycNumber || isNonEmpty(v) || "Gender is required",
                            })}
                            className="w-4 h-4 accent-[#E0B12D]"
                          />
                          <span>{g.label}</span>
                        </label>
                      ))}
                    </div>
                    {errors.relatedPerson?.gender && (
                      <p className={errorCls}>{errors.relatedPerson.gender.message}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelCls}>
                      Nationality {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <div className="flex items-center gap-4 pt-2">
                      {[
                        { value: "IN", label: "IN — Indian" },
                        { value: "Others", label: "Others" },
                      ].map((n) => (
                        <label
                          key={n.value}
                          className="inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                        >
                          <input
                            type="radio"
                            value={n.value}
                            {...register("relatedPerson.nationality")}
                            onChange={(e) => {
                              setValue("relatedPerson.nationality", e.target.value);
                              setValue(
                                "relatedPerson.nationalityCountryCode",
                                e.target.value === "IN" ? "IN" : ""
                              );
                            }}
                            className="w-4 h-4 accent-[#E0B12D]"
                          />
                          <span>{n.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {rpNationality === "Others" && (
                    <div>
                      <label className={labelCls}>
                        ISO Country Code <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        placeholder="e.g. SG"
                        {...register("relatedPerson.nationalityCountryCode", {
                          validate: (v) =>
                            rpNationality !== "Others" ||
                            isValidTwoLetterCode(v) ||
                            "2-letter country code required",
                        })}
                        className={`${inputCls} uppercase`}
                      />
                      {errors.relatedPerson?.nationalityCountryCode && (
                        <p className={errorCls}>
                          {errors.relatedPerson.nationalityCountryCode.message}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className={labelCls}>
                      PAN {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      placeholder="ABCDE1234F"
                      {...register("relatedPerson.pan", {
                        validate: (v) =>
                          rpHasKycNumber ||
                          isValidPanFormat(v) ||
                          "Invalid PAN format (e.g. ABCDE1234F)",
                      })}
                      className={`${inputCls} uppercase`}
                    />
                    {errors.relatedPerson?.pan && (
                      <p className={errorCls}>{errors.relatedPerson.pan.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* A2 Section 1.2: Proof of Identity & Address + Photo */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  A2 — 1.2 Proof of Identity and Address*
                </h3>
              </div>

              <div className="flex flex-col md:flex-row gap-5 items-start justify-between">
                <div className="flex-1 w-full">
                  <RpOvdSection
                    options={RP_OVD_OPTIONS}
                    radioField="relatedPerson.poiDocType"
                    selectedDocType={rpPoiDocType}
                    required={!rpHasKycNumber}
                    prefix="relatedPerson.poi"
                    withDlExpiry
                    register={register}
                    errors={errors}
                  />
                </div>

                {/* PHOTO* Preview */}
                <div className="w-full md:w-[155px] shrink-0 flex flex-col items-center">
                  <span className="text-[12px] font-bold text-black mb-1">PHOTO*</span>
                  <label className="w-[140px] h-[160px] border-2 border-dashed border-slate-300 hover:border-[#E0B12D] rounded-none bg-slate-50 flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-colors p-2 text-center">
                    {rpPhotoPreview ? (
                      <img
                        src={rpPhotoPreview}
                        alt="Related Person"
                        className="w-full h-full object-cover rounded-none"
                      />
                    ) : (
                      <>
                        <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                        <span className="text-[11px] text-slate-500 leading-snug">
                          Attach photo (preview)
                        </span>
                      </>
                    )}
                  </label>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-[13px] font-bold text-black mb-3">
                  Related Person Permanent / POI Address
                </h4>
                <AddressFieldsGrid
                  fieldPrefix="relatedPerson.poiAddress"
                  labelPrefix="RP POI "
                  required={!rpHasKycNumber}
                  line1Max={49}
                  register={register}
                  errors={errors}
                />
              </div>
            </section>

            {/* A2 Section 1.3 Current Address + Section 1.4 Contact + Declaration */}
            <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
              <div className="border-b border-slate-100 pb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="pt-serif font-bold text-[16.5px] text-black">
                  A2 — 1.3 Current Address Details
                </h3>
                <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-black cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("relatedPerson.curSameAsAbove")}
                    className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                  />
                  <span>Same as above mentioned address</span>
                </label>
              </div>

              <RpOvdSection
                options={RP_CURRENT_OVD_OPTIONS}
                radioField="relatedPerson.curDocType"
                selectedDocType={rpCurDocType}
                disabled={rpCurSameAsAbove}
                required={false}
                prefix="relatedPerson.cur"
                register={register}
                errors={errors}
              />

              <AddressFieldsGrid
                fieldPrefix="relatedPerson.curAddress"
                labelPrefix="RP Current "
                required={false}
                disabled={rpCurSameAsAbove}
                line1Max={49}
                register={register}
                errors={errors}
              />

              {/* A2 1.4 Contact Details */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h4 className="text-[14px] font-bold text-black">
                  A2 — 1.4 Contact Details (Related Person)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Tel. (Off)</label>
                    <input
                      type="tel"
                      maxLength={13}
                      placeholder="e.g. 022-22001100"
                      {...register("relatedPerson.telOff")}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tel. (Res)</label>
                    <input
                      type="tel"
                      maxLength={13}
                      placeholder="e.g. 022-22001100"
                      {...register("relatedPerson.telRes")}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>
                      Mobile {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type="tel"
                      maxLength={15}
                      placeholder="e.g. +919876543210"
                      {...register("relatedPerson.mobile", {
                        validate: (val) => {
                          if (rpHasKycNumber && !isNonEmpty(val)) return true;
                          const digits = String(val || "").replace(/\D/g, "");
                          return (
                            (digits.length >= 10 && digits.length <= 13) ||
                            "Enter a valid 10–12 digit mobile number"
                          );
                        },
                      })}
                      className={inputCls}
                    />
                    {errors.relatedPerson?.mobile && (
                      <p className={errorCls}>{errors.relatedPerson.mobile.message}</p>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>
                      Email ID {!rpHasKycNumber && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type="email"
                      maxLength={33}
                      placeholder="person@example.com"
                      {...register("relatedPerson.email", {
                        validate: (v) =>
                          (rpHasKycNumber && !isNonEmpty(v)) ||
                          isValidEmailFormat(v) ||
                          "Enter a valid email address",
                      })}
                      className={inputCls}
                    />
                    {errors.relatedPerson?.email && (
                      <p className={errorCls}>{errors.relatedPerson.email.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* A2 Declaration & Attestation */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h4 className="text-[14px] font-bold text-black">A2 — 2. Applicant Declaration</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                  <div>
                    <label className={labelCls}>Declaration Date</label>
                    <input
                      type="date"
                      {...register("relatedPerson.declarationDate")}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Declaration Place</label>
                    <input
                      type="text"
                      maxLength={12}
                      placeholder="e.g. Mumbai"
                      {...register("relatedPerson.declarationPlace")}
                      className={`${inputCls} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Related Person Signature</label>
                    <label className="w-full h-[64px] border-2 border-dashed border-slate-300 hover:border-[#E0B12D] rounded-none bg-slate-50 flex items-center justify-center overflow-hidden cursor-pointer transition-colors px-3">
                      {rpSigPreview ? (
                        <img
                          src={rpSigPreview}
                          alt="Related Person Signature"
                          className="max-h-full w-auto object-contain"
                        />
                      ) : (
                        <span className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Attach signature (preview)</span>
                        </span>
                      )}
                     
                    </label>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowRpAttestation((p) => !p)}
                    className="flex items-center justify-between w-full text-left text-[13px] font-semibold text-slate-700 hover:text-black cursor-pointer py-1"
                  >
                    <span>A2 — 6. Attestation / For Office Use only (Optional)</span>
                    {showRpAttestation ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showRpAttestation && (
                    <div className="mt-3 space-y-4 bg-slate-50 border border-slate-200/80 rounded-none p-4">
                      <div className="flex flex-wrap gap-4">
                        {[
                          { key: "certifiedCopies", label: "Certified Copies" },
                          { key: "ekycUidai", label: "E-KYC data from UIDAI" },
                          { key: "offlineVerification", label: "Offline verification" },
                          { key: "digitalKyc", label: "Digital KYC Process" },
                          { key: "equivalentEDocument", label: "Equivalent e-document" },
                        ].map((item) => (
                          <label
                            key={item.key}
                            className="inline-flex items-center gap-2 text-[12.5px] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              {...register(`relatedPerson.attestation.${item.key}`)}
                              className="w-4 h-4 accent-[#E0B12D]"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div>
                          <label className={labelCls}>Verification Date</label>
                          <input
                            type="date"
                            {...register("relatedPerson.attestation.date")}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Emp. Name</label>
                          <input
                            type="text"
                            maxLength={17}
                            {...register("relatedPerson.attestation.empName")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Emp. Code</label>
                          <input
                            type="text"
                            maxLength={17}
                            {...register("relatedPerson.attestation.empCode")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Emp. Designation</label>
                          <input
                            type="text"
                            maxLength={17}
                            {...register("relatedPerson.attestation.empDesignation")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Emp. Branch</label>
                          <input
                            type="text"
                            maxLength={17}
                            {...register("relatedPerson.attestation.empBranch")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Institution Name</label>
                          <input
                            type="text"
                            maxLength={23}
                            {...register("relatedPerson.attestation.institutionName")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Institution Code</label>
                          <input
                            type="text"
                            maxLength={23}
                            {...register("relatedPerson.attestation.institutionCode")}
                            className={`${inputCls} uppercase`}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Feedback & Footer Buttons */}
            {pdfError && (
              <div className="bg-red-50 border border-red-200 text-red-800 rounded-none px-4 py-3 text-[13px] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{pdfError}</span>
              </div>
            )}

            {pdfSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-none px-4 py-3 text-[13px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Completed Non-Individual KYC PDF downloaded as{" "}
                  <strong>{OUTPUT_PDF_FILENAME}</strong>.
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-3">
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  ← Back to choose form
                </button>
              ) : (
                <div />
              )}

              <button
                type="submit"
                disabled={isGeneratingPdf}
                className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13.5px] px-5 py-2.5 rounded-none shadow-2xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{isGeneratingPdf ? "Generating Preview..." : "Review & Download"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── Right Sticky Sidebar: Required Fields Donut Graph Tracker ─── */}
          <aside className="w-full lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto bg-white border border-slate-200 rounded-none p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center">
                <svg
                  width="76"
                  height="76"
                  viewBox="0 0 76 76"
                  role="img"
                  aria-label={`${requiredProgress.percentage}% of required Non-Individual KYC details ready`}
                >
                  <circle
                    cx="38"
                    cy="38"
                    r={donutRadius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="8"
                  />
                  <circle
                    cx="38"
                    cy="38"
                    r={donutRadius}
                    fill="none"
                    stroke={requiredProgress.percentage === 100 ? "#059669" : "#E0B12D"}
                    strokeWidth="8"
                    strokeLinecap="butt"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={donutDashOffset}
                    transform="rotate(-90 38 38)"
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute text-[14px] font-bold text-black">
                  {requiredProgress.percentage}%
                </span>
              </div>

              <div className="min-w-0">
                <div className="text-[20px] font-bold text-black leading-tight">
                  {requiredProgress.completed} of {requiredProgress.total}
                </div>
                <div className="text-[12.5px] text-slate-500 mt-0.5">required details ready</div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              {requiredProgress.sections.map((sec) => {
                const secPct =
                  sec.total > 0 ? Math.round((sec.completed / sec.total) * 100) : 100;
                const isDone = sec.skipped || sec.completed === sec.total;
                return (
                  <div key={sec.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-medium text-black truncate pr-2">{sec.label}</span>
                      <span className={`font-semibold shrink-0 ${isDone ? "text-emerald-700" : ""}`}>
                        {sec.skipped ? "Same" : `${sec.completed}/${sec.total}`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDone ? "bg-emerald-500" : "bg-[#E0B12D]"
                        }`}
                        style={{ width: `${secPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {requiredProgress.missingLabels.length > 0 && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-none px-3 py-2.5 text-[11.5px] text-black">
                <span className="font-semibold text-black">Next required: </span>
                <span>
                  {requiredProgress.missingLabels.slice(0, 3).join(", ")}
                  {requiredProgress.missingLabels.length > 3
                    ? ` (+${requiredProgress.missingLabels.length - 3} more)`
                    : ""}
                </span>
              </div>
            )}

            <div className="flex gap-3 bg-slate-50 border border-slate-200/80 rounded-none px-3 py-2.5 text-[11.5px] text-black">
              <span className="text-[#E0B12D]">
                <Info />
              </span>
              <span>Fields remain editable after downloading the PDF.</span>
            </div>

            <button
              type="submit"
              disabled={isGeneratingPdf}
              className="w-full bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold text-[13px] px-4 py-2.5 rounded-none shadow-2xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>{isGeneratingPdf ? "Generating Preview..." : "Review & Download"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </aside>
        </div>
      </form>
      {warningModal}
    </>
  );
};

export default KYCNonIndividual;
