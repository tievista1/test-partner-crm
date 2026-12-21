import { PDFDocument } from "pdf-lib";

export const formatDateToDDMMYYYY = (isoDate) => {
  if (!isoDate || typeof isoDate !== "string") return "";
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate.trim();
  return `${match[3]}-${match[2]}-${match[1]}`;
};

const formatPhoneForComb = (raw, maxLen = 13) => {
  const cleaned = String(raw || "").replace(/[^\d-]/g, "").trim();
  return cleaned.slice(0, maxLen);
};

const formatMobileForPdf = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) {
    return `91-  ${digits}`;
  }
  if (digits.length > 10) {
    const cc = digits.slice(0, digits.length - 10).slice(-2).padStart(2, "0");
    const ten = digits.slice(-10);
    return `${cc}-  ${ten}`;
  }
  return digits.slice(0, 15);
};

const splitRemarksLines = (text = "", lineLen = 54, maxLines = 3) => {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return ["", "", ""];
  const words = normalized.replace(/\n+/g, " ").split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word.slice(0, lineLen);
    } else if (current.length + 1 + word.length <= lineLen) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) break;
      current = word.slice(0, lineLen);
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  while (lines.length < maxLines) lines.push("");
  return lines;
};

const safeSetTextField = (form, fieldName, value, uppercase = true) => {
  if (value === undefined || value === null || value === "") return;
  try {
    const field = form.getTextField(fieldName);
    const maxLen = field.getMaxLength();
    let text = String(value).trim();
    if (uppercase) text = text.toUpperCase();
    if (typeof maxLen === "number" && maxLen > 0) {
      text = text.slice(0, maxLen);
    }
    field.setText(text);
  } catch (err) {
    console.warn(`PDF text field "${fieldName}" could not be set:`, err?.message);
  }
};

const safeSetCheckBox = (form, fieldName, shouldCheck) => {
  try {
    const cb = form.getCheckBox(fieldName);
    if (shouldCheck) {
      cb.check();
    } else {
      cb.uncheck();
    }
  } catch (err) {
    console.warn(`PDF checkbox "${fieldName}" could not be updated:`, err?.message);
  }
};

/**
 * Populates the existing CAMSKRA Individual KYC AcroForm PDF in memory
 * using the submitted react-hook-form values while preserving editability.
 */
export const fillCamskraPdfForm = async (templateBytes, values) => {
  const pdfDoc = await PDFDocument.load(templateBytes);
  const form = pdfDoc.getForm();

  // ── 1. Personal Details & Application Info ────────────────────────────────
  const isUpdate = values.applicationType === "Update";
  safeSetCheckBox(form, "app_type_new", values.applicationType === "New");
  safeSetCheckBox(form, "app_type_update", isUpdate);
  safeSetTextField(form, "kyc_number", values.kycNumber);

  safeSetCheckBox(form, "account_type_normal", values.accountType === "Normal");
  safeSetCheckBox(form, "account_type_minor", values.accountType === "Minor");
  safeSetCheckBox(
    form,
    "account_type_aadhaar_otp",
    values.accountType === "Aadhaar OTP based E-KYC"
  );

  // Section update ticks when Application Type is Update
  safeSetCheckBox(form, "sec1_tick", isUpdate);
  safeSetCheckBox(form, "name_tick", isUpdate);
  safeSetCheckBox(form, "sec2_tick", isUpdate);
  safeSetCheckBox(form, "sec3_tick", isUpdate);
  safeSetCheckBox(form, "sec4_tick", isUpdate);
  safeSetCheckBox(form, "sec5_tick", isUpdate && Boolean(values.remarks?.trim()));

  // Applicant Name
  safeSetTextField(form, "name_prefix", values.namePrefix);
  safeSetTextField(form, "name_first", values.firstName);
  safeSetTextField(form, "name_middle", values.middleName);
  safeSetTextField(form, "name_last", values.lastName);

  // Maiden Name
  safeSetTextField(form, "maiden_name_prefix", values.maidenPrefix);
  safeSetTextField(form, "maiden_name_first", values.maidenFirstName);
  safeSetTextField(form, "maiden_name_middle", values.maidenMiddleName);
  safeSetTextField(form, "maiden_name_last", values.maidenLastName);

  // Father / Spouse Name
  safeSetTextField(form, "father_spouse_name_prefix", values.fatherPrefix);
  safeSetTextField(form, "father_spouse_name_first", values.fatherFirstName);
  safeSetTextField(form, "father_spouse_name_middle", values.fatherMiddleName);
  safeSetTextField(form, "father_spouse_name_last", values.fatherLastName);

  // Mother Name
  safeSetTextField(form, "mother_name_prefix", values.motherPrefix);
  safeSetTextField(form, "mother_name_first", values.motherFirstName);
  safeSetTextField(form, "mother_name_middle", values.motherMiddleName);
  safeSetTextField(form, "mother_name_last", values.motherLastName);

  // Personal Info
  safeSetTextField(form, "dob", formatDateToDDMMYYYY(values.dateOfBirth));
  safeSetCheckBox(form, "gender_male", values.gender === "M");
  safeSetCheckBox(form, "gender_female", values.gender === "F");
  safeSetCheckBox(form, "gender_transgender", values.gender === "T");

  safeSetTextField(form, "pan", values.form60Furnished ? "" : values.pan);
  safeSetCheckBox(form, "form60_furnished", Boolean(values.form60Furnished));

  // Marital Status
  safeSetCheckBox(form, "marital_married", values.maritalStatus === "Married");
  safeSetCheckBox(form, "marital_unmarried", values.maritalStatus === "Unmarried");
  safeSetCheckBox(form, "marital_others", values.maritalStatus === "Others");

  // Citizenship
  const isIndian = values.citizenship === "IN";
  safeSetCheckBox(form, "citizenship_indian", isIndian);
  safeSetCheckBox(form, "citizenship_others", values.citizenship === "Others");
  safeSetTextField(
    form,
    "citizenship_country",
    values.citizenship === "Others" ? values.citizenshipOtherCountry : ""
  );
  safeSetTextField(
    form,
    "citizenship_country_code",
    isIndian ? "IN" : values.citizenshipCountryCode
  );

  // Residential Status
  safeSetCheckBox(
    form,
    "residential_resident",
    values.residentialStatus === "Resident Individual"
  );
  safeSetCheckBox(
    form,
    "residential_nri",
    values.residentialStatus === "Non Resident Indian"
  );
  safeSetCheckBox(
    form,
    "residential_foreign_national",
    values.residentialStatus === "Foreign National"
  );
  safeSetCheckBox(
    form,
    "residential_pio",
    values.residentialStatus === "Person of Indian Origin"
  );

  // ── 2. Proof of Identity & Address ────────────────────────────────────────
  const poi = values.poiDocType;
  safeSetCheckBox(form, "poi_passport_chk", poi === "A");
  safeSetCheckBox(form, "poi_voter_chk", poi === "B");
  safeSetCheckBox(form, "poi_dl_chk", poi === "C");
  safeSetCheckBox(form, "poi_nrega_chk", poi === "D");
  safeSetCheckBox(form, "poi_npr_chk", poi === "E");
  safeSetCheckBox(form, "poi_aadhaar_possession_chk", poi === "F");
  safeSetCheckBox(form, "poi_ekyc_auth_chk", poi === "EKYC");
  safeSetCheckBox(form, "poi_offline_aadhaar_chk", poi === "OFFLINE_AADHAAR");

  safeSetTextField(form, "poi_passport_no", poi === "A" ? values.poiPassportNumber : "");
  safeSetTextField(
    form,
    "poi_passport_expiry",
    poi === "A" ? formatDateToDDMMYYYY(values.passportExpiryDate) : ""
  );
  safeSetTextField(form, "poi_voter_no", poi === "B" ? values.poiVoterId : "");
  safeSetTextField(form, "poi_dl_no", poi === "C" ? values.poiDrivingLicence : "");
  safeSetTextField(
    form,
    "poi_dl_expiry",
    poi === "C" ? formatDateToDDMMYYYY(values.drivingLicenceExpiryDate) : ""
  );
  safeSetTextField(form, "poi_nrega_no", poi === "D" ? values.poiNregaNumber : "");
  safeSetTextField(form, "poi_npr_no", poi === "E" ? values.poiNprNumber : "");

  // Permanent / Overseas Address
  const addr = values.address || {};
  safeSetTextField(form, "addr_line1", addr.line1);
  safeSetTextField(form, "addr_line2", addr.line2);
  safeSetTextField(form, "addr_line3", addr.line3);
  safeSetTextField(form, "addr_city", addr.city);
  safeSetTextField(form, "addr_district", addr.district);
  safeSetTextField(form, "addr_pin", addr.pinCode);
  safeSetTextField(form, "addr_state", addr.stateCode);
  safeSetTextField(form, "addr_country", addr.countryCode);

  // ── 3. Current Address Details ────────────────────────────────────────────
  const sameAddr = Boolean(values.sameAsAbove);
  safeSetCheckBox(form, "curr_same_as_above", sameAddr);

  const currDoc = sameAddr ? "" : values.currDocType;
  safeSetCheckBox(form, "curr_passport_chk", currDoc === "A");
  safeSetCheckBox(form, "curr_voter_chk", currDoc === "B");
  safeSetCheckBox(form, "curr_dl_chk", currDoc === "C");
  safeSetCheckBox(form, "curr_nrega_chk", currDoc === "D");
  safeSetCheckBox(form, "curr_npr_chk", currDoc === "E");
  safeSetCheckBox(form, "curr_aadhaar_possession_chk", currDoc === "F");
  safeSetCheckBox(form, "curr_ekyc_auth_chk", currDoc === "EKYC");
  safeSetCheckBox(form, "curr_offline_aadhaar_chk", currDoc === "OFFLINE_AADHAAR");
  safeSetCheckBox(form, "curr_deemed_poa_chk", currDoc === "DEEMED_POA");

  safeSetTextField(form, "curr_passport_no", currDoc === "A" ? values.currPassportNumber : "");
  safeSetTextField(form, "curr_voter_no", currDoc === "B" ? values.currVoterId : "");
  safeSetTextField(form, "curr_dl_no", currDoc === "C" ? values.currDrivingLicence : "");
  safeSetTextField(form, "curr_nrega_no", currDoc === "D" ? values.currNregaNumber : "");
  safeSetTextField(form, "curr_npr_no", currDoc === "E" ? values.currNprNumber : "");
  safeSetTextField(
    form,
    "curr_deemed_poa_code",
    currDoc === "DEEMED_POA" ? values.currDeemedPoaCode : ""
  );

  // Fill Current Address PDF fields with copied address when sameAsAbove is true
  const effectiveCurrAddr = sameAddr ? addr : values.currentAddress || {};
  safeSetTextField(form, "curr_addr_line1", effectiveCurrAddr.line1);
  safeSetTextField(form, "curr_addr_line2", effectiveCurrAddr.line2);
  safeSetTextField(form, "curr_addr_line3", effectiveCurrAddr.line3);
  safeSetTextField(form, "curr_addr_city", effectiveCurrAddr.city);
  safeSetTextField(form, "curr_addr_district", effectiveCurrAddr.district);
  safeSetTextField(form, "curr_addr_pin", effectiveCurrAddr.pinCode);
  safeSetTextField(form, "curr_addr_state", effectiveCurrAddr.stateCode);
  safeSetTextField(form, "curr_addr_country", effectiveCurrAddr.countryCode);

  // ── 4. Contact Details ────────────────────────────────────────────────────
  safeSetTextField(form, "tel_off", formatPhoneForComb(values.telOff, 13));
  safeSetTextField(form, "tel_res", formatPhoneForComb(values.telRes, 13));
  safeSetTextField(form, "mobile", formatMobileForPdf(values.mobile));
  safeSetTextField(form, "email", values.email, false);

  // ── 5. Remarks ────────────────────────────────────────────────────────────
  const [rem1, rem2, rem3] = splitRemarksLines(values.remarks);
  safeSetTextField(form, "remarks_1", rem1, false);
  safeSetTextField(form, "remarks_2", rem2, false);
  safeSetTextField(form, "remarks_3", rem3, false);

  // ── 6. Applicant Declaration ──────────────────────────────────────────────
  safeSetTextField(form, "decl_date", formatDateToDDMMYYYY(values.declarationDate));
  safeSetTextField(form, "decl_place", values.declarationPlace);

  // Preserve AcroForm editability (do not flatten)
  return pdfDoc.save();
};
