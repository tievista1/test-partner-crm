import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { PDFViewer } from "@embedpdf/viewer-react";
import { fillCamskraPdfForm } from "./kycPdfFiller";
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
} from "lucide-react";

const KYC_PDF_TEMPLATE_URL = "/forms/ckyck-individual.pdf";
const OUTPUT_PDF_FILENAME = "CAMSKRA_Individual_KYC_Completed.pdf";

const OVD_DOCUMENT_OPTIONS = [
  { value: "A", label: "A — Passport Number" },
  { value: "B", label: "B — Voter ID Card" },
  { value: "C", label: "C — Driving Licence" },
  { value: "D", label: "D — NREGA Job Card" },
  { value: "E", label: "E — National Population Register Letter" },
  { value: "F", label: "F — Proof of Possession of Aadhaar" },
  { value: "EKYC", label: "E-KYC Authentication" },
  { value: "OFFLINE_AADHAAR", label: "Offline verification of Aadhaar" },
];

const CURRENT_OVD_DOCUMENT_OPTIONS = [
  ...OVD_DOCUMENT_OPTIONS,
  { value: "DEEMED_POA", label: "Deemed Proof of Address — Document Type code" },
];

const DEEMED_POA_CODES = [
  { code: "01", label: "01 — Utility bill (<= 2 months old)" },
  { code: "02", label: "02 — Property or Municipal tax receipt" },
  { code: "03", label: "03 — Pension / Family pension payment order (PPO)" },
  { code: "04", label: "04 — Employer accommodation allotment / lease agreement" },
];

const AADHAAR_MASK_INSTRUCTION =
  "No need to attach Aadhaar card. If submitted, Aadhaar Number to be masked by the customer.";

const inputCls =
  "w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black bg-white placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D] transition-colors shadow-2xs disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const labelCls = "block text-[12px] font-semibold text-black mb-1";
const errorCls = "text-[11px] text-red-600 font-medium mt-1";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER FUNCTIONS FOR PREFILL, FORMATTING & PDF FIELD MAPPING
// ─────────────────────────────────────────────────────────────────────────────

const splitNameParts = (fullName = "") => {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return { first: "", middle: "", last: "" };
  if (parts.length === 1) return { first: parts[0], middle: "", last: "" };
  if (parts.length === 2) return { first: parts[0], middle: "", last: parts[1] };
  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(" "),
    last: parts[parts.length - 1],
  };
};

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

const computeKycRequiredProgress = (values = {}) => {
  const addr = values.address || {};
  const currAddr = values.currentAddress || {};
  const sameAsAbove = Boolean(values.sameAsAbove);
  const form60Furnished = Boolean(values.form60Furnished);
  const citizenship = values.citizenship;
  const poiDocType = values.poiDocType;
  const currDocType = values.currDocType;

  const isValidDob = (() => {
    if (!values.dateOfBirth) return false;
    const dob = new Date(values.dateOfBirth);
    return !isNaN(dob.getTime()) && dob <= new Date();
  })();

  const isValidPan =
    form60Furnished ||
    /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(values.pan ?? "").trim().toUpperCase());

  const sec1Checks = [
    { label: "First Name", done: isNonEmpty(values.firstName) },
    { label: "Father / Spouse First Name", done: isNonEmpty(values.fatherFirstName) },
    { label: "Date of Birth", done: isValidDob },
    { label: "Gender", done: isNonEmpty(values.gender) },
    { label: form60Furnished ? "Form 60" : "PAN", done: isValidPan },
    { label: "Marital Status", done: isNonEmpty(values.maritalStatus) },
    { label: "Residential Status", done: isNonEmpty(values.residentialStatus) },
    { label: "Citizenship", done: isNonEmpty(citizenship) },
  ];
  if (citizenship === "Others") {
    sec1Checks.push(
      { label: "Citizenship Country", done: isNonEmpty(values.citizenshipOtherCountry) },
      { label: "Citizenship Country Code", done: isValidTwoLetterCode(values.citizenshipCountryCode) }
    );
  }

  const sec2Checks = [{ label: "Identity Proof Document", done: isNonEmpty(poiDocType) }];
  if (poiDocType === "A") {
    sec2Checks.push(
      { label: "Passport Number", done: isNonEmpty(values.poiPassportNumber) },
      { label: "Passport Expiry Date", done: isNonEmpty(values.passportExpiryDate) }
    );
  } else if (poiDocType === "B") {
    sec2Checks.push({ label: "Voter ID Card Number", done: isNonEmpty(values.poiVoterId) });
  } else if (poiDocType === "C") {
    sec2Checks.push(
      { label: "Driving Licence Number", done: isNonEmpty(values.poiDrivingLicence) },
      { label: "Driving Licence Expiry Date", done: isNonEmpty(values.drivingLicenceExpiryDate) }
    );
  } else if (poiDocType === "D") {
    sec2Checks.push({ label: "NREGA Job Card Number", done: isNonEmpty(values.poiNregaNumber) });
  } else if (poiDocType === "E") {
    sec2Checks.push({ label: "NPR Letter Number", done: isNonEmpty(values.poiNprNumber) });
  }
  sec2Checks.push(
    { label: "Address Line 1", done: isNonEmpty(addr.line1) },
    { label: "City/Town/Village", done: isNonEmpty(addr.city) },
    { label: "District", done: isNonEmpty(addr.district) },
    { label: "Pin/Post Code", done: isValidPin(addr.pinCode) },
    { label: "State/U.T Code", done: isValidTwoLetterCode(addr.stateCode) },
    { label: "Country Code", done: isValidTwoLetterCode(addr.countryCode) }
  );

  const sec3Checks = [];
  if (!sameAsAbove) {
    if (currDocType === "A") {
      sec3Checks.push({ label: "Current Passport Number", done: isNonEmpty(values.currPassportNumber) });
    } else if (currDocType === "B") {
      sec3Checks.push({ label: "Current Voter ID", done: isNonEmpty(values.currVoterId) });
    } else if (currDocType === "C") {
      sec3Checks.push({ label: "Current Driving Licence", done: isNonEmpty(values.currDrivingLicence) });
    } else if (currDocType === "D") {
      sec3Checks.push({ label: "Current NREGA Number", done: isNonEmpty(values.currNregaNumber) });
    } else if (currDocType === "E") {
      sec3Checks.push({ label: "Current NPR Number", done: isNonEmpty(values.currNprNumber) });
    } else if (currDocType === "DEEMED_POA") {
      sec3Checks.push({ label: "Deemed PoA Code", done: isNonEmpty(values.currDeemedPoaCode) });
    }
    sec3Checks.push(
      { label: "Current Address Line 1", done: isNonEmpty(currAddr.line1) },
      { label: "Current City/Town/Village", done: isNonEmpty(currAddr.city) },
      { label: "Current District", done: isNonEmpty(currAddr.district) },
      { label: "Current Pin/Post Code", done: isValidPin(currAddr.pinCode) },
      { label: "Current State/U.T Code", done: isValidTwoLetterCode(currAddr.stateCode) },
      { label: "Current Country Code", done: isValidTwoLetterCode(currAddr.countryCode) }
    );
  }

  const mobileDigits = String(values.mobile ?? "").replace(/\D/g, "");
  const sec4Checks = [
    { label: "Mobile Number", done: mobileDigits.length >= 10 && mobileDigits.length <= 13 },
    { label: "Email ID", done: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.email ?? "").trim()) },
  ];

  const sec6Checks = [
    { label: "True & Correct Declaration", done: Boolean(values.declTrueAndCorrect) },
    { label: "Statutory Compliance Declaration", done: Boolean(values.declCompliance) },
    { label: "CKYCR SMS/Email Consent", done: Boolean(values.declConsent) },
    { label: "Declaration Date", done: isNonEmpty(values.declarationDate) },
    { label: "Declaration Place", done: isNonEmpty(values.declarationPlace) },
  ];

  const sections = [
    { id: "sec1", label: "1. Personal Details", checks: sec1Checks },
    { id: "sec2", label: "2. Proof of Identity & Address", checks: sec2Checks },
    {
      id: "sec3",
      label: "3. Current Address",
      checks: sec3Checks,
      skipped: sameAsAbove,
    },
    { id: "sec4", label: "4. Contact Details", checks: sec4Checks },
    { id: "sec6", label: "6. Applicant Declaration", checks: sec6Checks },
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
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

const KYCIndividual = ({
  lead = null,
  onBack = null,
  currentStep = null,
  onStepChange = null,
}) => {
  const [internalStep, setInternalStep] = useState(2);
  const activeStep = currentStep ?? internalStep;
  const [photoPreview, setPhotoPreview] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState(null);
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

  const nameParts = splitNameParts(lead?.lead_name);
  const leadTypeLower = String(lead?.lead_type || "").toLowerCase();
  const defaultResidential =
    leadTypeLower === "nri"
      ? "Non Resident Indian"
      : leadTypeLower === "resident"
        ? "Resident Individual"
        : "Resident Individual";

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
      // Section 1: Personal Details
      applicationType: "",
      kycNumber: "",
      accountType: "",
      namePrefix: "",
      firstName: nameParts.first,
      middleName: nameParts.middle,
      lastName: nameParts.last,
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
      pan: "",
      form60Furnished: false,
      maritalStatus: "",
      citizenship: "IN",
      citizenshipOtherCountry: "",
      citizenshipCountryCode: "IN",
      residentialStatus: defaultResidential,
      passportExpiryDate: "",
      drivingLicenceExpiryDate: "",

      // Section 2: Proof of Identity and Address
      poiDocType: "A",
      poiPassportNumber: "",
      poiVoterId: "",
      poiDrivingLicence: "",
      poiNregaNumber: "",
      poiNprNumber: "",
      address: {
        line1: lead?.address || "",
        line2: "",
        line3: "",
        city: "",
        district: "",
        pinCode: "",
        stateCode: "",
        countryCode: leadTypeLower === "resident" ? "IN" : "",
      },

      // Section 3: Current Address Details
      sameAsAbove: false,
      currDocType: "A",
      currPassportNumber: "",
      currVoterId: "",
      currDrivingLicence: "",
      currNregaNumber: "",
      currNprNumber: "",
      currDeemedPoaCode: "01",
      currentAddress: {
        line1: "",
        line2: "",
        line3: "",
        city: "",
        district: "",
        pinCode: "",
        stateCode: "",
        countryCode: "",
      },

      // Section 4: Contact Details
      telOff: "",
      telRes: "",
      mobile: lead?.contact_no || "",
      email: lead?.email || "",

      // Section 5: Remarks
      remarks: "",

      // Section 6: Applicant Declaration
      declTrueAndCorrect: false,
      declCompliance: false,
      declConsent: false,
      declarationDate: getTodayIsoDate(),
      declarationPlace: "",
    },
  });

  // Sync prefilled lead details if lead changes
  useEffect(() => {
    if (!lead) return;
    const parts = splitNameParts(lead.lead_name);
    const lType = String(lead.lead_type || "").toLowerCase();
    reset((prev) => ({
      ...prev,
      firstName: parts.first || prev.firstName,
      middleName: parts.middle || prev.middleName,
      lastName: parts.last || prev.lastName,
      mobile: lead.contact_no || prev.mobile,
      email: lead.email || prev.email,
      residentialStatus:
        lType === "nri"
          ? "Non Resident Indian"
          : lType === "resident"
            ? "Resident Individual"
            : prev.residentialStatus,
      address: {
        ...prev.address,
        line1: lead.address || prev.address.line1,
        countryCode: lType === "resident" ? "IN" : prev.address.countryCode,
      },
    }));
  }, [lead, reset]);

  // Observe live form values for conditional UI, address sync, and progress tracker
  const watchedValues = useWatch({ control });
  const form60Furnished = watchedValues?.form60Furnished;
  const citizenship = watchedValues?.citizenship;
  const poiDocType = watchedValues?.poiDocType;
  const currDocType = watchedValues?.currDocType;
  const sameAsAbove = watchedValues?.sameAsAbove;
  const permAddrLine1 = watchedValues?.address?.line1;
  const permAddrLine2 = watchedValues?.address?.line2;
  const permAddrLine3 = watchedValues?.address?.line3;
  const permAddrCity = watchedValues?.address?.city;
  const permAddrDistrict = watchedValues?.address?.district;
  const permAddrPinCode = watchedValues?.address?.pinCode;
  const permAddrStateCode = watchedValues?.address?.stateCode;
  const permAddrCountryCode = watchedValues?.address?.countryCode;

  const requiredProgress = useMemo(
    () => computeKycRequiredProgress(watchedValues),
    [watchedValues]
  );

  // Automatically copy Section 2 address into Section 3 when "Same as above" is checked
  useEffect(() => {
    if (sameAsAbove) {
      setValue("currentAddress.line1", permAddrLine1 || "", { shouldValidate: true });
      setValue("currentAddress.line2", permAddrLine2 || "");
      setValue("currentAddress.line3", permAddrLine3 || "");
      setValue("currentAddress.city", permAddrCity || "", { shouldValidate: true });
      setValue("currentAddress.district", permAddrDistrict || "", { shouldValidate: true });
      setValue("currentAddress.pinCode", permAddrPinCode || "", { shouldValidate: true });
      setValue("currentAddress.stateCode", permAddrStateCode || "", { shouldValidate: true });
      setValue("currentAddress.countryCode", permAddrCountryCode || "", {
        shouldValidate: true,
      });
    }
  }, [
    sameAsAbove,
    permAddrLine1,
    permAddrLine2,
    permAddrLine3,
    permAddrCity,
    permAddrDistrict,
    permAddrPinCode,
    permAddrStateCode,
    permAddrCountryCode,
    setValue,
  ]);

  const handleImageSelection = (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsDataURL(file);
  };

  // Fetch original PDF, populate AcroForm fields via pdf-lib, and show embedded preview in Step 3
  const generatePdfAndGoToReview = async (values, acceptedMissing = []) => {
    setPdfError("");
    setPdfSuccess(false);
    setIsGeneratingPdf(true);

    try {
      const response = await fetch(KYC_PDF_TEMPLATE_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load KYC PDF template (HTTP ${response.status}).`);
      }

      const templateBytes = await response.arrayBuffer();
      const completedPdfBytes = await fillCamskraPdfForm(templateBytes, values);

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
      console.error("Failed to generate KYC PDF preview:", err);
      setPdfError(err?.message || "Failed to generate the pre-filled KYC PDF preview.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const onSubmitGeneratePreview = async (values) => {
    const { missingLabels } = computeKycRequiredProgress(values);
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
    const { missingLabels } = computeKycRequiredProgress(currentValues);
    const warnings =
      missingLabels.length > 0 ? missingLabels : ["Some required fields"];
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
        aria-labelledby="kyc-missing-warning-title"
      >
        <div className="bg-white rounded-none border border-amber-200 max-w-lg w-full p-5 sm:p-6 shadow-xl space-y-4 poppins-sans text-black">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-[#D59D1C] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="kyc-missing-warning-title"
                  className="pt-serif font-bold text-[18px] text-black leading-snug"
                >
                  Incomplete Required Fields
                </h3>
                <p className="text-[12.5px] text-slate-600 mt-0.5">
                  {warningMissingFields.length === 1
                    ? `"${warningMissingFields[0]}" field is not filled in.`
                    : `${warningMissingFields.length} required fields are not filled in.`}{" "}
                  You can still proceed to Review &amp; Download with the entered information. Please take note of required fields before procceding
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

  if (activeStep === 3) {
    return (
      <>
      <div className="flex flex-col w-full gap-5 poppins-sans text-black">
        {/* ── Step 3 Header: Review & Download ───────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D59D1C] shrink-0" />
              <h2 className="pt-serif font-bold text-[20px] text-black leading-snug">
                Review &amp; Download KYC PDF
              </h2>
            </div>
            <p className="text-[13px] text-slate-600 mt-0.5">
              {lead?.lead_name ? (
                <>
                  Review the pre-filled CAMSKRA Individual KYC form for{" "}
                  <strong className="text-black">{lead.lead_name}</strong> before downloading.
                </>
              ) : (
                "Review the pre-filled CAMSKRA Individual KYC PDF below before downloading."
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            
            <img
              src="/camskra.png"
              alt="CAMSKRA"
              className="h-8 w-auto object-contain"
            />
          </div>
        </div>

        {/* ── Embedded Pre-filled PDF Viewer ──────────────────────────────── */}
        {previewPdfFile ? (
          <div className="rounded-none border border-slate-200 bg-slate-100 overflow-hidden shadow-2xs">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between text-[12px] text-slate-600">
              <span>
                Pre-filled PDF Preview: <strong className="text-black">{OUTPUT_PDF_FILENAME}</strong>
              </span>
              <span className="text-slate-500">Original CAMSKRA AcroForm Preserved</span>
            </div>
            <div style={{ height: "800px" }}>
              <PDFViewer
                src={previewPdfFile}
                layout={(layout) =>
                  layout
                    .removeBar("annotate")
                    .removeBar("shapes")
                    .removeBar("insert")
                }
                style={{ height: "100%", width: "100%" }}
              />
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-200 rounded-none p-6 text-center space-y-3">
            <p className="text-[13.5px] text-slate-700 font-medium">
              Complete and submit the KYC details form to preview the pre-filled PDF here.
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

        {/* ── Feedback Banners ────────────────────────────────────────────── */}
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
              Completed KYC PDF downloaded as <strong>{OUTPUT_PDF_FILENAME}</strong>.
            </span>
          </div>
        )}

        {/* ── Step 3 Action Footer ────────────────────────────────────────── */}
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

  const donutRadius = 30;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutDashOffset =
    donutCircumference * (1 - requiredProgress.percentage / 100);
  const remainingCount = requiredProgress.total - requiredProgress.completed;

  return (
    <>
    <form
      onSubmit={handleSubmit(onSubmitGeneratePreview, onInvalidForm)}
      noValidate
      className="flex flex-col w-full gap-6 poppins-sans text-black"
    >
      {/* ── Form Title Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#D59D1C] shrink-0" />
            <h2 className="pt-serif font-bold text-[20px] text-black leading-snug">
              KYC application (individual)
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
              "Complete all mandatory fields to generate your filled CAMSKRA Individual KYC PDF."
            )}
          </p>
        </div>

        <img
          src="/camskra.png"
          alt="CAMSKRA"
          className="h-8 w-auto object-contain self-start sm:self-center"
        />
      </div>

      {/* ── Two-Column Layout: Form Sections + Required Progress Graph Card ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_295px] gap-6 items-start">
        <div className="min-w-0 flex flex-col gap-6">

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 1 — PERSONAL DETAILS
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            1. Personal Details
          </h3>
          <p className="text-[12px] text-slate-500 mt-0.5">
            (To be filled by financial institution)
          </p>
        </div>

        {/* Applicant Name */}
        <div className="space-y-3">
          <h4 className="text-[13px] font-bold text-black">Applicant name</h4>

          {/* Name* (Same as ID proof) */}
          <div>
            <label className={labelCls}>
              Name (Same as ID proof) <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <input
                  type="text"
                  maxLength={3}
                  placeholder="Prefix (Mr/Ms)"
                  {...register("namePrefix")}
                  className={`${inputCls} uppercase`}
                />
              </div>
              <div>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="First Name *"
                  {...register("firstName", { required: "First Name is required" })}
                  className={`${inputCls} uppercase`}
                />
                {errors.firstName && (
                  <p className={errorCls}>{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="Middle Name"
                  {...register("middleName")}
                  className={`${inputCls} uppercase`}
                />
              </div>
              <div>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="Last Name"
                  {...register("lastName")}
                  className={`${inputCls} uppercase`}
                />
              </div>
            </div>
          </div>

          {/* Maiden Name */}
          <div>
            <label className={labelCls}>Maiden Name</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="text"
                maxLength={3}
                placeholder="Prefix"
                {...register("maidenPrefix")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="First Name"
                {...register("maidenFirstName")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="Middle Name"
                {...register("maidenMiddleName")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="Last Name"
                {...register("maidenLastName")}
                className={`${inputCls} uppercase`}
              />
            </div>
          </div>

          {/* Father / Spouse Name* */}
          <div>
            <label className={labelCls}>
              Father / Spouse Name <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="text"
                maxLength={3}
                placeholder="Prefix"
                {...register("fatherPrefix")}
                className={`${inputCls} uppercase`}
              />
              <div>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="First Name *"
                  {...register("fatherFirstName", {
                    required: "Father / Spouse First Name is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.fatherFirstName && (
                  <p className={errorCls}>{errors.fatherFirstName.message}</p>
                )}
              </div>
              <input
                type="text"
                maxLength={12}
                placeholder="Middle Name"
                {...register("fatherMiddleName")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="Last Name"
                {...register("fatherLastName")}
                className={`${inputCls} uppercase`}
              />
            </div>
          </div>

          {/* Mother Name */}
          <div>
            <label className={labelCls}>Mother Name</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="text"
                maxLength={3}
                placeholder="Prefix"
                {...register("motherPrefix")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="First Name"
                {...register("motherFirstName")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="Middle Name"
                {...register("motherMiddleName")}
                className={`${inputCls} uppercase`}
              />
              <input
                type="text"
                maxLength={12}
                placeholder="Last Name"
                {...register("motherLastName")}
                className={`${inputCls} uppercase`}
              />
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          {/* Date of Birth* */}
          <div>
            <label className={labelCls}>
              Date of Birth <span className="text-red-600">*</span>
            </label>
            <input
              type="date"
              {...register("dateOfBirth", {
                required: "Date of Birth is required",
                validate: (val) => {
                  const dob = new Date(val);
                  if (isNaN(dob.getTime())) return "Enter a valid Date of Birth";
                  if (dob > new Date()) return "Date of Birth cannot be in the future";
                  return true;
                },
              })}
              className={inputCls}
            />
            {errors.dateOfBirth && (
              <p className={errorCls}>{errors.dateOfBirth.message}</p>
            )}
          </div>

          {/* Gender* */}
          <div>
            <label className={labelCls}>
              Gender <span className="text-red-600">*</span>
            </label>
            <div className="flex items-center flex-wrap gap-4 pt-2">
              {[
                { value: "M", label: "M — Male" },
                { value: "F", label: "F — Female" },
                { value: "T", label: "T — Transgender" },
              ].map((g) => (
                <label
                  key={g.value}
                  className="inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                >
                  <input
                    type="radio"
                    value={g.value}
                    {...register("gender", { required: "Gender is required" })}
                    className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                  />
                  <span>{g.label}</span>
                </label>
              ))}
            </div>
            {errors.gender && <p className={errorCls}>{errors.gender.message}</p>}
          </div>

          {/* PAN* + FORM 60 furnished */}
          <div>
            <label className={labelCls}>
              PAN {!form60Furnished && <span className="text-red-600">*</span>}
            </label>
            <input
              type="text"
              maxLength={10}
              disabled={form60Furnished}
              placeholder="ABCDE1234F"
              {...register("pan", {
                validate: (val) => {
                  if (form60Furnished) return true;
                  const clean = String(val || "").trim().toUpperCase();
                  if (!clean) return "PAN is required unless Form 60 is furnished";
                  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean)) {
                    return "Invalid PAN format (e.g. ABCDE1234F)";
                  }
                  return true;
                },
              })}
              className={`${inputCls} uppercase`}
            />
            <label className="inline-flex items-center gap-2 text-[12px] text-slate-700 mt-1.5 cursor-pointer">
              <input
                type="checkbox"
                {...register("form60Furnished")}
                className="w-3.5 h-3.5 accent-[#E0B12D] cursor-pointer"
              />
              <span>FORM 60 furnished</span>
            </label>
            {errors.pan && <p className={errorCls}>{errors.pan.message}</p>}
          </div>
        </div>

        {/* Additional Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          {/* Marital Status* */}
          <div>
            <label className={labelCls}>
              Marital Status <span className="text-red-600">*</span>
            </label>
            <div className="flex items-center flex-wrap gap-5 pt-1.5">
              {["Married", "Unmarried", "Others"].map((status) => (
                <label
                  key={status}
                  className="inline-flex items-center gap-1.5 text-[13px] cursor-pointer"
                >
                  <input
                    type="radio"
                    value={status}
                    {...register("maritalStatus", {
                      required: "Marital Status is required",
                    })}
                    className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                  />
                  <span>{status}</span>
                </label>
              ))}
            </div>
            {errors.maritalStatus && (
              <p className={errorCls}>{errors.maritalStatus.message}</p>
            )}
          </div>

          {/* Residential Status* */}
          <div>
            <label className={labelCls}>
              Residential Status <span className="text-red-600">*</span>
            </label>
            <select
              {...register("residentialStatus", {
                required: "Residential Status is required",
              })}
              className={inputCls}
            >
              <option value="Resident Individual">Resident Individual</option>
              <option value="Non Resident Indian">Non Resident Indian</option>
              <option value="Foreign National">Foreign National</option>
              <option value="Person of Indian Origin">Person of Indian Origin</option>
            </select>
            {errors.residentialStatus && (
              <p className={errorCls}>{errors.residentialStatus.message}</p>
            )}
          </div>

          {/* Citizenship* + Conditional Country/Code */}
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>
                Citizenship <span className="text-red-600">*</span>
              </label>
              <div className="flex items-center gap-5 pt-1.5">
                {[
                  { value: "IN", label: "IN — Indian" },
                  { value: "Others", label: "Others — Country" },
                ].map((c) => (
                  <label
                    key={c.value}
                    className="inline-flex items-center gap-1.5 text-[13px] cursor-pointer"
                  >
                    <input
                      type="radio"
                      value={c.value}
                      {...register("citizenship", {
                        required: "Citizenship is required",
                      })}
                      onChange={(e) => {
                        setValue("citizenship", e.target.value, { shouldValidate: true });
                        if (e.target.value === "IN") {
                          setValue("citizenshipCountryCode", "IN");
                          setValue("citizenshipOtherCountry", "");
                        } else {
                          setValue("citizenshipCountryCode", "");
                        }
                      }}
                      className="w-4 h-4 accent-[#E0B12D] cursor-pointer"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
              {errors.citizenship && (
                <p className={errorCls}>{errors.citizenship.message}</p>
              )}
            </div>

            {citizenship === "Others" && (
              <>
                <div>
                  <label className={labelCls}>
                    Others — Country <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Singapore"
                    {...register("citizenshipOtherCountry", {
                      validate: (v) =>
                        citizenship !== "Others" ||
                        Boolean(v?.trim()) ||
                        "Country name is required",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.citizenshipOtherCountry && (
                    <p className={errorCls}>{errors.citizenshipOtherCountry.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Country Code (ISO 3166) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. SG"
                    {...register("citizenshipCountryCode", {
                      validate: (v) => {
                        if (citizenship !== "Others") return true;
                        const clean = String(v || "").trim().toUpperCase();
                        if (!/^[A-Z]{2}$/.test(clean)) {
                          return "2-letter ISO country code required";
                        }
                        return true;
                      },
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.citizenshipCountryCode && (
                    <p className={errorCls}>{errors.citizenshipCountryCode.message}</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 2 — PROOF OF IDENTITY AND ADDRESS*
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-5 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            2. PROOF OF IDENTITY AND ADDRESS*
          </h3>
          <p className="text-[12px] text-slate-500 mt-0.5">
            (Please refer instruction B at the end)
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-5 items-start justify-between">
          <div className="flex-1 w-full space-y-3">
            <p className="text-[12.5px] text-slate-700 leading-relaxed">
              Certified copy of OVD or equivalent e-document of OVD or OVD obtained through
              digital KYC process needs to be submitted (anyone of the following OVDs).
            </p>

            {/* Identity Document Selection */}
            <div>
              <label className={labelCls}>
                Select Proof of Identity &amp; Address Document{" "}
                <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {OVD_DOCUMENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 border rounded-none px-3 py-2 text-[12.5px] cursor-pointer transition-colors ${poiDocType === opt.value
                        ? "border-[#E0B12D] bg-[#F3D34F]/10 font-semibold text-black"
                        : "border-slate-200 hover:border-slate-300 text-slate-800"
                      }`}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register("poiDocType", {
                        required: "Please select a Proof of Identity document",
                      })}
                      className="w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
              {errors.poiDocType && (
                <p className={errorCls}>{errors.poiDocType.message}</p>
              )}
            </div>

            {/* Conditional Document Number Inputs */}
            {poiDocType === "A" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl">
                <div>
                  <label className={labelCls}>
                    Passport Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="Enter Passport Number"
                    {...register("poiPassportNumber", {
                      validate: (v) =>
                        poiDocType !== "A" ||
                        Boolean(v?.trim()) ||
                        "Passport Number is required",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.poiPassportNumber && (
                    <p className={errorCls}>{errors.poiPassportNumber.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Passport Expiry Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("passportExpiryDate", {
                      validate: (val) => {
                        if (poiDocType === "A" && !val) {
                          return "Passport Expiry Date is required when Passport is selected";
                        }
                        return true;
                      },
                    })}
                    className={inputCls}
                  />
                  {errors.passportExpiryDate && (
                    <p className={errorCls}>{errors.passportExpiryDate.message}</p>
                  )}
                </div>
              </div>
            )}

            {poiDocType === "B" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Voter ID Card Number <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={14}
                  placeholder="Enter Voter ID Card Number"
                  {...register("poiVoterId", {
                    validate: (v) =>
                      poiDocType !== "B" ||
                      Boolean(v?.trim()) ||
                      "Voter ID Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.poiVoterId && (
                  <p className={errorCls}>{errors.poiVoterId.message}</p>
                )}
              </div>
            )}

            {poiDocType === "C" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl">
                <div>
                  <label className={labelCls}>
                    Driving Licence Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="Enter Driving Licence Number"
                    {...register("poiDrivingLicence", {
                      validate: (v) =>
                        poiDocType !== "C" ||
                        Boolean(v?.trim()) ||
                        "Driving Licence Number is required",
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.poiDrivingLicence && (
                    <p className={errorCls}>{errors.poiDrivingLicence.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Driving Licence Expiry Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("drivingLicenceExpiryDate", {
                      validate: (val) => {
                        if (poiDocType === "C" && !val) {
                          return "Driving Licence Expiry Date is required when Driving Licence is selected";
                        }
                        return true;
                      },
                    })}
                    className={inputCls}
                  />
                  {errors.drivingLicenceExpiryDate && (
                    <p className={errorCls}>{errors.drivingLicenceExpiryDate.message}</p>
                  )}
                </div>
              </div>
            )}

            {poiDocType === "D" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  NREGA Job Card Number <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={25}
                  placeholder="Enter NREGA Job Card Number"
                  {...register("poiNregaNumber", {
                    validate: (v) =>
                      poiDocType !== "D" ||
                      Boolean(v?.trim()) ||
                      "NREGA Job Card Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.poiNregaNumber && (
                  <p className={errorCls}>{errors.poiNregaNumber.message}</p>
                )}
              </div>
            )}



            {poiDocType === "E" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  National Population Register Letter Number{" "}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={23}
                  placeholder="Enter NPR Letter Number"
                  {...register("poiNprNumber", {
                    validate: (v) =>
                      poiDocType !== "E" ||
                      Boolean(v?.trim()) ||
                      "NPR Letter Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.poiNprNumber && (
                  <p className={errorCls}>{errors.poiNprNumber.message}</p>
                )}
              </div>
            )}

            {(poiDocType === "F" ||
              poiDocType === "EKYC" ||
              poiDocType === "OFFLINE_AADHAAR") && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-none px-3.5 py-2.5 text-[12px] text-amber-950 flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#D59D1C] shrink-0 mt-0.5" />
                  <span>{AADHAAR_MASK_INSTRUCTION}</span>
                </div>
              )}
          </div>

          {/* PHOTO* Box */}
          <div className="w-full md:w-[155px] shrink-0 flex flex-col items-center">
            <span className="text-[12px] font-bold text-black mb-1">
              PHOTO <span className="text-red-600">*</span>
            </span>
            <label className="w-[140px] h-[160px] border-2 border-dashed border-slate-300 hover:border-[#E0B12D] rounded-none bg-slate-50 flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-colors p-2 text-center">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Applicant Photograph"
                  className="w-full h-full object-cover rounded-none"
                />
              ) : (
                <>
                  <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                  <span className="text-[11px] font-semibold text-slate-600">
                    Select Photo
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    Preview only
                  </span>
                </>
              )}
            </label>
            <p className="text-[10.5px] text-slate-500 text-center mt-1.5 leading-tight">
              Signature/Thumb Impression across photo without covering the face
            </p>
          </div>
        </div>



        {/* Section 2 Address */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="text-[13px] font-bold text-black">
            Address{" "}
            <span className="font-normal italic text-slate-600">
              [For other than resident Individual, please mention Overseas Address]
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className={labelCls}>
                Line 1 <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                maxLength={49}
                placeholder="House / Flat No., Building Name, Street"
                {...register("address.line1", {
                  required: "Address Line 1 is required",
                })}
                className={`${inputCls} uppercase`}
              />
              {errors.address?.line1 && (
                <p className={errorCls}>{errors.address.line1.message}</p>
              )}
            </div>

            <div>
              <label className={labelCls}>Line 2</label>
              <input
                type="text"
                maxLength={49}
                placeholder="Locality / Area"
                {...register("address.line2")}
                className={`${inputCls} uppercase`}
              />
            </div>

            <div>
              <label className={labelCls}>Line 3</label>
              <input
                type="text"
                maxLength={30}
                placeholder="Landmark / Sub-locality"
                {...register("address.line3")}
                className={`${inputCls} uppercase`}
              />
            </div>

            <div>
              <label className={labelCls}>
                City/Town/Village <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                maxLength={10}
                placeholder="City / Town"
                {...register("address.city", {
                  required: "City/Town/Village is required",
                })}
                className={`${inputCls} uppercase`}
              />
              {errors.address?.city && (
                <p className={errorCls}>{errors.address.city.message}</p>
              )}
            </div>

            <div>
              <label className={labelCls}>
                District <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                maxLength={12}
                placeholder="District"
                {...register("address.district", {
                  required: "District is required",
                })}
                className={`${inputCls} uppercase`}
              />
              {errors.address?.district && (
                <p className={errorCls}>{errors.address.district.message}</p>
              )}
            </div>

            <div>
              <label className={labelCls}>
                Pin/Post Code <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                maxLength={6}
                placeholder="e.g. 400001"
                {...register("address.pinCode", {
                  required: "Pin/Post Code is required",
                  pattern: {
                    value: /^[A-Za-z0-9]{4,6}$/,
                    message: "Enter a valid 4–6 character Pin/Post Code",
                  },
                })}
                className={`${inputCls} uppercase`}
              />
              {errors.address?.pinCode && (
                <p className={errorCls}>{errors.address.pinCode.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>
                  State/U.T Code <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={2}
                  placeholder="e.g. MH"
                  {...register("address.stateCode", {
                    required: "State/U.T Code is required",
                    pattern: {
                      value: /^[A-Za-z]{2}$/,
                      message: "Use 2-letter code",
                    },
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.address?.stateCode && (
                  <p className={errorCls}>{errors.address.stateCode.message}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  ISO 3166 Country Code <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={2}
                  placeholder="e.g. IN"
                  {...register("address.countryCode", {
                    required: "Country Code is required",
                    pattern: {
                      value: /^[A-Za-z]{2}$/,
                      message: "Use 2-letter code",
                    },
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.address?.countryCode && (
                  <p className={errorCls}>{errors.address.countryCode.message}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 3 — CURRENT ADDRESS DETAILS
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            3. CURRENT ADDRESS DETAILS
          </h3>
          <p className="text-[12px] text-slate-500 mt-0.5">
            (Please refer instruction B at the end)
          </p>
        </div>

        {/* Same as above checkbox */}
        <div className="bg-[#F3D34F]/10 border border-[#E0B12D]/40 rounded-none px-3.5 py-2.5">
          <label className="inline-flex items-start gap-2.5 text-[13px] font-semibold text-black cursor-pointer">
            <input
              type="checkbox"
              {...register("sameAsAbove")}
              className="mt-0.5 w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
            />
            <span>
              Same as above mentioned address{" "}
              <span className="font-normal text-slate-600">
                — In such cases address details as below need not be provided.
              </span>
            </span>
          </label>
        </div>

        {!sameAsAbove && (
          <div className="space-y-4">
            {/* Current Address OVD options */}
            <div>
              <label className={labelCls}>
                Current Address Proof Document{" "}
                <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {CURRENT_OVD_DOCUMENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 border rounded-none px-3 py-2 text-[12.5px] cursor-pointer transition-colors ${currDocType === opt.value
                        ? "border-[#E0B12D] bg-[#F3D34F]/10 font-semibold text-black"
                        : "border-slate-200 hover:border-slate-300 text-slate-800"
                      }`}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register("currDocType")}
                      className="w-4 h-4 accent-[#E0B12D] cursor-pointer shrink-0"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {currDocType === "A" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Current Address Passport Number <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="Enter Passport Number"
                  {...register("currPassportNumber", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "A" ||
                      Boolean(v?.trim()) ||
                      "Passport Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currPassportNumber && (
                  <p className={errorCls}>{errors.currPassportNumber.message}</p>
                )}
              </div>
            )}

            {currDocType === "B" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Current Address Voter ID Card <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={14}
                  placeholder="Enter Voter ID Number"
                  {...register("currVoterId", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "B" ||
                      Boolean(v?.trim()) ||
                      "Voter ID Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currVoterId && (
                  <p className={errorCls}>{errors.currVoterId.message}</p>
                )}
              </div>
            )}

            {currDocType === "C" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Current Address Driving Licence <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="Enter Driving Licence Number"
                  {...register("currDrivingLicence", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "C" ||
                      Boolean(v?.trim()) ||
                      "Driving Licence Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currDrivingLicence && (
                  <p className={errorCls}>{errors.currDrivingLicence.message}</p>
                )}
              </div>
            )}

            {currDocType === "D" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Current Address NREGA Job Card <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={25}
                  placeholder="Enter NREGA Job Card Number"
                  {...register("currNregaNumber", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "D" ||
                      Boolean(v?.trim()) ||
                      "NREGA Job Card Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currNregaNumber && (
                  <p className={errorCls}>{errors.currNregaNumber.message}</p>
                )}
              </div>
            )}

            {currDocType === "E" && (
              <div className="max-w-sm">
                <label className={labelCls}>
                  Current Address NPR Letter Number <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={23}
                  placeholder="Enter NPR Letter Number"
                  {...register("currNprNumber", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "E" ||
                      Boolean(v?.trim()) ||
                      "NPR Letter Number is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currNprNumber && (
                  <p className={errorCls}>{errors.currNprNumber.message}</p>
                )}
              </div>
            )}

            {currDocType === "DEEMED_POA" && (
              <div className="max-w-md">
                <label className={labelCls}>
                  Deemed Proof of Address — Document Type code{" "}
                  <span className="text-red-600">*</span>
                </label>
                <select
                  {...register("currDeemedPoaCode", {
                    validate: (v) =>
                      sameAsAbove ||
                      currDocType !== "DEEMED_POA" ||
                      Boolean(v) ||
                      "Document Type code is required",
                  })}
                  className={inputCls}
                >
                  {DEEMED_POA_CODES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {errors.currDeemedPoaCode && (
                  <p className={errorCls}>{errors.currDeemedPoaCode.message}</p>
                )}
              </div>
            )}

            {(currDocType === "F" ||
              currDocType === "EKYC" ||
              currDocType === "OFFLINE_AADHAAR") && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-none px-3.5 py-2.5 text-[12px] text-amber-950 flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#D59D1C] shrink-0 mt-0.5" />
                  <span>{AADHAAR_MASK_INSTRUCTION}</span>
                </div>
              )}

            {/* Current Address Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  Line 1 <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={49}
                  placeholder="Current Address Line 1"
                  {...register("currentAddress.line1", {
                    validate: (v) =>
                      sameAsAbove ||
                      Boolean(v?.trim()) ||
                      "Current Address Line 1 is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currentAddress?.line1 && (
                  <p className={errorCls}>{errors.currentAddress.line1.message}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>Line 2</label>
                <input
                  type="text"
                  maxLength={49}
                  placeholder="Current Address Line 2"
                  {...register("currentAddress.line2")}
                  className={`${inputCls} uppercase`}
                />
              </div>

              <div>
                <label className={labelCls}>Line 3</label>
                <input
                  type="text"
                  maxLength={30}
                  placeholder="Current Address Line 3"
                  {...register("currentAddress.line3")}
                  className={`${inputCls} uppercase`}
                />
              </div>

              <div>
                <label className={labelCls}>
                  City/Town/Village <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="City / Town / Village"
                  {...register("currentAddress.city", {
                    validate: (v) =>
                      sameAsAbove ||
                      Boolean(v?.trim()) ||
                      "City/Town/Village is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currentAddress?.city && (
                  <p className={errorCls}>{errors.currentAddress.city.message}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  District <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="District"
                  {...register("currentAddress.district", {
                    validate: (v) =>
                      sameAsAbove || Boolean(v?.trim()) || "District is required",
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currentAddress?.district && (
                  <p className={errorCls}>{errors.currentAddress.district.message}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  Pin/Post Code <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 400001"
                  {...register("currentAddress.pinCode", {
                    validate: (v) => {
                      if (sameAsAbove) return true;
                      if (!v?.trim()) return "Pin/Post Code is required";
                      if (!/^[A-Za-z0-9]{4,6}$/.test(v.trim())) {
                        return "Enter a valid 4–6 character Pin/Post Code";
                      }
                      return true;
                    },
                  })}
                  className={`${inputCls} uppercase`}
                />
                {errors.currentAddress?.pinCode && (
                  <p className={errorCls}>{errors.currentAddress.pinCode.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    State/U.T Code <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. MH"
                    {...register("currentAddress.stateCode", {
                      validate: (v) => {
                        if (sameAsAbove) return true;
                        if (!v?.trim()) return "State/U.T Code is required";
                        if (!/^[A-Za-z]{2}$/.test(v.trim())) return "Use 2-letter code";
                        return true;
                      },
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.currentAddress?.stateCode && (
                    <p className={errorCls}>{errors.currentAddress.stateCode.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    ISO 3166 Country Code <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="e.g. IN"
                    {...register("currentAddress.countryCode", {
                      validate: (v) => {
                        if (sameAsAbove) return true;
                        if (!v?.trim()) return "Country Code is required";
                        if (!/^[A-Za-z]{2}$/.test(v.trim())) return "Use 2-letter code";
                        return true;
                      },
                    })}
                    className={`${inputCls} uppercase`}
                  />
                  {errors.currentAddress?.countryCode && (
                    <p className={errorCls}>
                      {errors.currentAddress.countryCode.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 4 — CONTACT DETAILS
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            4. Contact Details
          </h3>
          <p className="text-[12px] text-slate-500 mt-0.5">
            (All communications will be sent to Mobile number/Email-ID provided) (Please refer
            instruction C at the end)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <label className={labelCls}>Tel. (Res)</label>
            <input
              type="tel"
              maxLength={13}
              placeholder="e.g. 022-22001100"
              {...register("telRes")}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>
              Mobile <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              maxLength={15}
              placeholder="e.g. +919876543210"
              {...register("mobile", {
                required: "Mobile number is required",
                validate: (val) => {
                  const digits = String(val || "").replace(/\D/g, "");
                  if (digits.length < 10 || digits.length > 13) {
                    return "Enter a valid 10–12 digit mobile number";
                  }
                  return true;
                },
              })}
              className={inputCls}
            />
            {errors.mobile && <p className={errorCls}>{errors.mobile.message}</p>}
          </div>

          <div>
            <label className={labelCls}>
              Email ID <span className="text-red-600">*</span>
            </label>
            <input
              type="email"
              maxLength={33}
              placeholder="name@example.com"
              {...register("email", {
                required: "Email ID is required",
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Enter a valid email address",
                },
              })}
              className={inputCls}
            />
            {errors.email && <p className={errorCls}>{errors.email.message}</p>}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 5 — REMARKS
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            5. Remarks (If any)
          </h3>
        </div>

        <Controller
          name="remarks"
          control={control}
          render={({ field }) => (
            <textarea
              rows={3}
              maxLength={162}
              placeholder="Enter any remarks (optional, up to 3 lines of 54 characters in PDF)"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              className={`${inputCls} resize-y`}
            />
          )}
        />
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SECTION 6 — APPLICANT DECLARATION
      ════════════════════════════════════════════════════════════════════ */}
      <section className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="pt-serif font-bold text-[16.5px] text-black">
            6. Applicant Declaration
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
              I hereby declare that the details furnished above are true and correct to the best of
              my knowledge and belief and I undertake to inform you of any changes therein,
              immediately. Incase any of the above information is found to be false or untrue or
              misleading or misrepresenting. I am aware that I may be held liable for it.{" "}
              <span className="text-red-600">*</span>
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
              I hereby declare that I am not making this application for the purpose contravention
              of any Act, Rules, Regulations or any statute of legislation or any
              notifications/directions issued by any governmental or statutory authority from time
              to time. <span className="text-red-600">*</span>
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
              I hereby consent to receiving information from Central KYC Registry through SMS/Email
              on the above registered number/email address.{" "}
              <span className="text-red-600">*</span>
            </span>
          </label>
          {errors.declConsent && (
            <p className={errorCls}>{errors.declConsent.message}</p>
          )}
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
                required: "Place is required",
              })}
              className={`${inputCls} uppercase`}
            />
            {errors.declarationPlace && (
              <p className={errorCls}>{errors.declarationPlace.message}</p>
            )}
          </div>

          <div>
            <label className={labelCls}>Signature/Thumb Impression of Applicant</label>
            <label className="w-full h-[64px] border-2 border-dashed border-slate-300 hover:border-[#E0B12D] rounded-none bg-slate-50 flex items-center justify-center overflow-hidden cursor-pointer transition-colors px-3">
              {signaturePreview ? (
                <img
                  src={signaturePreview}
                  alt="Applicant Signature"
                  className="max-h-full w-auto object-contain"
                />
              ) : (
                <span className="text-[11.5px] text-slate-500 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Attach signature image (preview)</span>
                </span>
              )}
            </label>
          </div>
        </div>
      </section>

      {/* ── Feedback Banners ──────────────────────────────────────────────── */}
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
            Completed KYC PDF generated and downloaded as <strong>{OUTPUT_PDF_FILENAME}</strong>.
          </span>
        </div>
      )}

      {/* ── Action Footer ─────────────────────────────────────────────────── */}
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
          <span>
            {isGeneratingPdf ? "Generating Preview..." : "Review & Download"}
          </span>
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
                aria-label={`${requiredProgress.percentage}% of required KYC details ready`}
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
              <div className="text-[12.5px] text-slate-500 mt-0.5">
                required details ready
              </div>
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
                    <span className="font-medium text-black truncate pr-2">
                      {sec.label}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        isDone ? "text-emerald-700" : ""
                      }`}
                    >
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
          <div className=" flex gap-3 bg-slate-50 border border-slate-200/80 rounded-none px-3 py-2.5 text-[11.5px] text-black">
              <span className="text-[#E0B12D]"><Info /> </span>
              <span>
                Fields remain editable after downloading the PDF.
              </span>
            </div>
          <button
            type="submit"
            disabled={isGeneratingPdf}
            className="w-full bg-[#E0B12D] hover:bg-[#D59D1C] text-white font-bold text-[13px] px-4 py-2.5 rounded-none shadow-2xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>
              {isGeneratingPdf ? "Generating Preview..." : "Review & Download"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </form>
    {warningModal}
    </>
  );
};

export default KYCIndividual;
