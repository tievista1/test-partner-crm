import { PDFDocument } from "pdf-lib";

export const formatDateToDDMMYYYY = (isoDate) => {
  if (!isoDate || typeof isoDate !== "string") return "";
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate.trim();
  return `${match[3]}-${match[2]}-${match[1]}`;
};

const splitTextIntoLines = (text = "", lineLen = 54, maxLines = 3) => {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return Array(maxLines).fill("");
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

const splitStdAndNumber = (raw) => {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return { std: "", number: "" };
  if (cleaned.includes("-")) {
    const [stdPart, ...rest] = cleaned.split("-");
    return {
      std: stdPart.replace(/\D/g, "").slice(0, 4),
      number: rest.join("").replace(/\D/g, "").slice(0, 8),
    };
  }
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length > 8) {
    return {
      std: digits.slice(0, digits.length - 8).slice(0, 4),
      number: digits.slice(-8),
    };
  }
  return { std: "", number: digits.slice(0, 8) };
};

const splitMobileNumber = (raw) => {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return { countryCode: "", extra: "", number: "" };
  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return { countryCode: "", extra: "", number: "" };
  if (digits.length <= 10) {
    return {
      countryCode: digits.length === 10 ? "91" : "",
      extra: "",
      number: digits.slice(0, 10),
    };
  }
  const prefix = digits.slice(0, digits.length - 10);
  const number = digits.slice(-10);
  if (prefix.length <= 2) {
    return { countryCode: prefix, extra: "", number };
  }
  return {
    countryCode: prefix.slice(0, 2),
    extra: prefix.slice(2, 3),
    number,
  };
};

const extractLast4Digits = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.slice(-4);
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
 * Populates the CAMSKRA Legal Entity / Non-Individual KYC + Annexure A2 AcroForm PDF
 * in memory using react-hook-form values while preserving AcroForm editability.
 */
export const fillCamskraNonIndividualPdfForm = async (templateBytes, values = {}) => {
  const pdfDoc = await PDFDocument.load(templateBytes);
  const form = pdfDoc.getForm();

  // ── Header / Application Info ─────────────────────────────────────────────
  const isUpdate = values.applicationType === "Update";
  safeSetCheckBox(form, "app_type_new", values.applicationType === "New");
  safeSetCheckBox(form, "app_type_update", isUpdate);
  safeSetTextField(form, "kyc_number", values.kycNumber);

  // Section update ticks when Application Type is Update
  safeSetCheckBox(form, "section1_update", isUpdate);
  safeSetCheckBox(form, "name_update", isUpdate);
  safeSetCheckBox(form, "section2_update", isUpdate);
  safeSetCheckBox(form, "section3_update", isUpdate);
  safeSetCheckBox(form, "section31_update", isUpdate);
  safeSetCheckBox(form, "section32_update", isUpdate && !values.localSameAsRegistered);
  safeSetCheckBox(form, "section4_update", isUpdate);
  safeSetCheckBox(form, "section5_update", isUpdate);
  safeSetCheckBox(form, "section6_update", isUpdate && Boolean(values.remarks?.trim()));

  // ── 1. Entity Details ─────────────────────────────────────────────────────
  const [entityName1, entityName2] = splitTextIntoLines(values.entityName, 41, 2);
  safeSetTextField(form, "entity_name_line1", entityName1);
  safeSetTextField(form, "entity_name_line2", entityName2);

  safeSetTextField(form, "entity_constitution_type", values.entityConstitutionType);
  safeSetTextField(form, "entity_constitution_others", values.entityConstitutionOthers);
  safeSetTextField(
    form,
    "date_of_incorporation",
    formatDateToDDMMYYYY(values.dateOfIncorporation)
  );
  safeSetTextField(
    form,
    "date_of_commencement",
    formatDateToDDMMYYYY(values.dateOfCommencement)
  );
  safeSetTextField(form, "place_of_incorporation", values.placeOfIncorporation);
  safeSetTextField(form, "country_of_incorporation", values.countryOfIncorporation);
  safeSetTextField(form, "tin_issuing_country", values.tinIssuingCountry);
  safeSetTextField(form, "pan", values.pan);
  safeSetTextField(form, "tin_gst_number", values.tinGstNumber);

  // ── 2. Proof of Identity (POI) ────────────────────────────────────────────
  const entityPoi = values.entityPoi || {};
  safeSetCheckBox(form, "poi_officially_valid_doc", Boolean(entityPoi.officiallyValidDoc));
  safeSetCheckBox(form, "poi_cert_incorporation", Boolean(entityPoi.certIncorporation));
  safeSetTextField(
    form,
    "poi_cert_incorporation_text",
    entityPoi.certIncorporation ? values.poiCertIncorporationText : ""
  );
  safeSetCheckBox(
    form,
    "poi_registration_certificate",
    Boolean(entityPoi.registrationCertificate)
  );
  safeSetTextField(
    form,
    "poi_regn_certificate_no",
    entityPoi.registrationCertificate ? values.poiRegnCertificateNo : ""
  );
  safeSetCheckBox(form, "poi_memorandum_articles", Boolean(entityPoi.memorandumArticles));
  safeSetCheckBox(form, "poi_partnership_deed", Boolean(entityPoi.partnershipDeed));
  safeSetCheckBox(form, "poi_trust_deed", Boolean(entityPoi.trustDeed));
  safeSetCheckBox(form, "poi_board_resolution", Boolean(entityPoi.boardResolution));
  safeSetCheckBox(form, "poi_power_of_attorney", Boolean(entityPoi.powerOfAttorney));
  safeSetCheckBox(form, "poi_activity_proof_1", Boolean(entityPoi.activityProof1));
  safeSetCheckBox(form, "poi_activity_proof_2", Boolean(entityPoi.activityProof2));

  // ── 3.1 Registered Office Address ─────────────────────────────────────────
  const regPoa = values.regPoaType;
  safeSetCheckBox(form, "poa_cert_incorporation", regPoa === "CERT_INC");
  safeSetCheckBox(form, "poa_registration_certificate", regPoa === "REGN_CERT");
  safeSetCheckBox(form, "poa_other_document", regPoa === "OTHER");
  safeSetTextField(
    form,
    "poa_other_document_text",
    regPoa === "OTHER" ? values.poaOtherDocumentText : ""
  );

  const regAddr = values.regAddress || {};
  safeSetTextField(form, "reg_addr_line1", regAddr.line1);
  safeSetTextField(form, "reg_addr_line2", regAddr.line2);
  safeSetTextField(form, "reg_addr_line3", regAddr.line3);
  safeSetTextField(form, "reg_addr_city", regAddr.city);
  safeSetTextField(form, "reg_addr_district", regAddr.district);
  safeSetTextField(form, "reg_addr_pincode", regAddr.pinCode);
  safeSetTextField(form, "reg_addr_state_code", regAddr.stateCode);
  safeSetTextField(form, "reg_addr_country_code", regAddr.countryCode);

  // ── 3.2 Local Address in India (If different from above) ──────────────────
  if (!values.localSameAsRegistered) {
    const localAddr = values.localAddress || {};
    safeSetTextField(form, "local_addr_line1", localAddr.line1);
    safeSetTextField(form, "local_addr_line2", localAddr.line2);
    safeSetTextField(form, "local_addr_line3", localAddr.line3);
    safeSetTextField(form, "local_addr_city", localAddr.city);
    safeSetTextField(form, "local_addr_district", localAddr.district);
    safeSetTextField(form, "local_addr_pincode", localAddr.pinCode);
    safeSetTextField(form, "local_addr_state_code", localAddr.stateCode);
    safeSetTextField(form, "local_addr_country_code", localAddr.countryCode);
  }

  // ── 4. Entity Contact Details ─────────────────────────────────────────────
  const entityTel = splitStdAndNumber(values.telOff);
  safeSetTextField(form, "tel_off_std", entityTel.std);
  safeSetTextField(form, "tel_off_number", entityTel.number);

  const entityFax = splitStdAndNumber(values.fax);
  safeSetTextField(form, "fax_std", entityFax.std);
  safeSetTextField(form, "fax_number", entityFax.number);

  const m1 = splitMobileNumber(values.mobile1);
  safeSetTextField(form, "mobile1_country_code", m1.countryCode);
  safeSetTextField(form, "mobile1_extra", m1.extra);
  safeSetTextField(form, "mobile1_number", m1.number);
  safeSetTextField(form, "email1", values.email1, false);

  const m2 = splitMobileNumber(values.mobile2);
  safeSetTextField(form, "mobile2_country_code", m2.countryCode);
  safeSetTextField(form, "mobile2_extra", m2.extra);
  safeSetTextField(form, "mobile2_number", m2.number);
  safeSetTextField(form, "email2", values.email2, false);

  // ── 5. Number of Related Persons ──────────────────────────────────────────
  const rpCount = String(values.relatedPersonsCount ?? "").replace(/\D/g, "");
  safeSetTextField(form, "related_persons_count", rpCount ? rpCount.padStart(2, "0") : "");

  // ── 6. Remarks (Page 2) ───────────────────────────────────────────────────
  const [rem1, rem2, rem3] = splitTextIntoLines(values.remarks, 54, 3);
  safeSetTextField(form, "remarks_line1", rem1, false);
  safeSetTextField(form, "remarks_line2", rem2, false);
  safeSetTextField(form, "remarks_line3", rem3, false);

  // ── 7. Applicant Declaration (Page 2) ─────────────────────────────────────
  safeSetTextField(form, "declaration_date", formatDateToDDMMYYYY(values.declarationDate));
  safeSetTextField(form, "declaration_place", values.declarationPlace);

  // ── 8. Attestation / For Office Use only (Page 2) ─────────────────────────
  const att = values.attestation || {};
  safeSetCheckBox(form, "att_certified_copies", Boolean(att.certifiedCopies));
  safeSetCheckBox(form, "att_equivalent_edocument", Boolean(att.equivalentEDocument));
  safeSetCheckBox(
    form,
    "att_identity_verification_done",
    Boolean(att.identityVerificationDone)
  );
  safeSetTextField(form, "att_date", formatDateToDDMMYYYY(att.date));
  safeSetTextField(form, "att_emp_name", att.empName);
  safeSetTextField(form, "att_emp_code", att.empCode);
  safeSetTextField(form, "att_emp_designation", att.empDesignation);
  safeSetTextField(form, "att_emp_branch", att.empBranch);
  safeSetTextField(form, "att_institution_name", att.institutionName);
  safeSetTextField(form, "att_institution_code", att.institutionCode);

  // ══════════════════════════════════════════════════════════════════════════
  // ANNEXURE A2 — RELATED PERSON (Pages 3 & 4)
  // ══════════════════════════════════════════════════════════════════════════
  const rp = values.relatedPerson || {};

  safeSetCheckBox(form, "a2_app_type_new", rp.applicationType === "New");
  safeSetCheckBox(form, "a2_app_type_update", rp.applicationType === "Update");
  safeSetCheckBox(form, "a2_app_type_delete", rp.applicationType === "Delete");
  safeSetTextField(form, "a2_kyc_number", rp.headerKycNumber);

  safeSetCheckBox(form, "rp_addition", rp.actionType === "Addition");
  safeSetCheckBox(form, "rp_deletion", rp.actionType === "Deletion");
  safeSetCheckBox(form, "rp_update", rp.actionType === "Update");
  safeSetTextField(form, "rp_kyc_number", rp.kycNumber);

  const rpTypes = rp.types || {};
  safeSetCheckBox(form, "rp_type_director", Boolean(rpTypes.director));
  safeSetCheckBox(form, "rp_type_promoter", Boolean(rpTypes.promoter));
  safeSetCheckBox(form, "rp_type_karta", Boolean(rpTypes.karta));
  safeSetCheckBox(form, "rp_type_trustee", Boolean(rpTypes.trustee));
  safeSetCheckBox(form, "rp_type_partner", Boolean(rpTypes.partner));
  safeSetCheckBox(
    form,
    "rp_type_court_appointment_official",
    Boolean(rpTypes.courtAppointmentOfficial)
  );
  safeSetCheckBox(form, "rp_type_proprietor", Boolean(rpTypes.proprietor));
  safeSetCheckBox(form, "rp_type_beneficiary", Boolean(rpTypes.beneficiary));
  safeSetCheckBox(form, "rp_type_authorised_signatory", Boolean(rpTypes.authorisedSignatory));
  safeSetCheckBox(form, "rp_type_beneficial_owner", Boolean(rpTypes.beneficialOwner));
  safeSetCheckBox(form, "rp_type_power_of_attorney_holder", Boolean(rpTypes.poaHolder));
  safeSetCheckBox(form, "rp_type_other", Boolean(rpTypes.other));
  safeSetTextField(form, "rp_din", rp.din);
  safeSetTextField(
    form,
    "rp_type_other_specify",
    rpTypes.other ? rp.otherTypeSpecify : ""
  );

  // 1.1 Related Person Personal Details
  safeSetTextField(form, "rp_name_prefix", rp.namePrefix);
  safeSetTextField(form, "rp_name_first", rp.firstName);
  safeSetTextField(form, "rp_name_middle", rp.middleName);
  safeSetTextField(form, "rp_name_last", rp.lastName);

  safeSetTextField(form, "rp_maiden_prefix", rp.maidenPrefix);
  safeSetTextField(form, "rp_maiden_first", rp.maidenFirstName);
  safeSetTextField(form, "rp_maiden_middle", rp.maidenMiddleName);
  safeSetTextField(form, "rp_maiden_last", rp.maidenLastName);

  safeSetTextField(form, "rp_father_spouse_prefix", rp.fatherPrefix);
  safeSetTextField(form, "rp_father_spouse_first", rp.fatherFirstName);
  safeSetTextField(form, "rp_father_spouse_middle", rp.fatherMiddleName);
  safeSetTextField(form, "rp_father_spouse_last", rp.fatherLastName);

  safeSetTextField(form, "rp_mother_prefix", rp.motherPrefix);
  safeSetTextField(form, "rp_mother_first", rp.motherFirstName);
  safeSetTextField(form, "rp_mother_middle", rp.motherMiddleName);
  safeSetTextField(form, "rp_mother_last", rp.motherLastName);

  safeSetTextField(form, "rp_dob", formatDateToDDMMYYYY(rp.dateOfBirth));
  safeSetCheckBox(form, "rp_gender_male", rp.gender === "M");
  safeSetCheckBox(form, "rp_gender_female", rp.gender === "F");
  safeSetCheckBox(form, "rp_gender_transgender", rp.gender === "T");

  const rpIsIndian = rp.nationality === "IN";
  safeSetCheckBox(form, "rp_nationality_indian", rpIsIndian);
  safeSetCheckBox(form, "rp_nationality_others", rp.nationality === "Others");
  safeSetTextField(
    form,
    "rp_nationality_country_code",
    rp.nationality === "Others" ? rp.nationalityCountryCode : ""
  );
  safeSetTextField(form, "rp_pan", rp.pan);

  // 1.2 Related Person POI & Address
  const rpPoi = rp.poiDocType;
  safeSetCheckBox(form, "rp_poi_passport_selected", rpPoi === "A");
  safeSetCheckBox(form, "rp_poi_voter_id_selected", rpPoi === "B");
  safeSetCheckBox(form, "rp_poi_driving_licence_selected", rpPoi === "C");
  safeSetCheckBox(form, "rp_poi_nrega_selected", rpPoi === "D");
  safeSetCheckBox(form, "rp_poi_npr_letter_selected", rpPoi === "E");
  safeSetCheckBox(form, "rp_poi_aadhaar_possession_selected", rpPoi === "F");
  safeSetCheckBox(form, "rp_poi_ekyc_selected", rpPoi === "EKYC");
  safeSetCheckBox(form, "rp_poi_offline_aadhaar_selected", rpPoi === "OFFLINE_AADHAAR");

  safeSetTextField(form, "rp_poi_passport", rpPoi === "A" ? rp.poiPassportNumber : "");
  safeSetTextField(form, "rp_poi_voter_id", rpPoi === "B" ? rp.poiVoterId : "");
  safeSetTextField(form, "rp_poi_driving_licence", rpPoi === "C" ? rp.poiDrivingLicence : "");
  safeSetTextField(
    form,
    "rp_poi_driving_licence_expiry",
    rpPoi === "C" ? formatDateToDDMMYYYY(rp.poiDrivingLicenceExpiry) : ""
  );
  safeSetTextField(form, "rp_poi_nrega", rpPoi === "D" ? rp.poiNregaNumber : "");
  safeSetTextField(form, "rp_poi_npr_letter", rpPoi === "E" ? rp.poiNprNumber : "");
  safeSetTextField(
    form,
    "rp_poi_aadhaar_possession",
    rpPoi === "F" ? extractLast4Digits(rp.poiAadhaarLast4) : ""
  );
  safeSetTextField(
    form,
    "rp_poi_ekyc",
    rpPoi === "EKYC" ? extractLast4Digits(rp.poiAadhaarLast4) : ""
  );
  safeSetTextField(
    form,
    "rp_poi_offline_aadhaar",
    rpPoi === "OFFLINE_AADHAAR" ? extractLast4Digits(rp.poiAadhaarLast4) : ""
  );

  const rpPoiAddr = rp.poiAddress || {};
  safeSetTextField(form, "rp_poi_addr_line1", rpPoiAddr.line1);
  safeSetTextField(form, "rp_poi_addr_line2", rpPoiAddr.line2);
  safeSetTextField(form, "rp_poi_addr_line3", rpPoiAddr.line3);
  safeSetTextField(form, "rp_poi_addr_city", rpPoiAddr.city);
  safeSetTextField(form, "rp_poi_addr_district", rpPoiAddr.district);
  safeSetTextField(form, "rp_poi_addr_pincode", rpPoiAddr.pinCode);
  safeSetTextField(form, "rp_poi_addr_state_code", rpPoiAddr.stateCode);
  safeSetTextField(form, "rp_poi_addr_country_code", rpPoiAddr.countryCode);

  // 1.3 Related Person Current Address Details
  const rpSameCur = Boolean(rp.curSameAsAbove);
  safeSetCheckBox(form, "rp_cur_same_as_above", rpSameCur);

  const rpCurDoc = rpSameCur ? "" : rp.curDocType;
  safeSetCheckBox(form, "rp_cur_passport_selected", rpCurDoc === "A");
  safeSetCheckBox(form, "rp_cur_voter_id_selected", rpCurDoc === "B");
  safeSetCheckBox(form, "rp_cur_driving_licence_selected", rpCurDoc === "C");
  safeSetCheckBox(form, "rp_cur_nrega_selected", rpCurDoc === "D");
  safeSetCheckBox(form, "rp_cur_npr_letter_selected", rpCurDoc === "E");
  safeSetCheckBox(form, "rp_cur_aadhaar_possession_selected", rpCurDoc === "F");
  safeSetCheckBox(form, "rp_cur_ekyc_selected", rpCurDoc === "EKYC");
  safeSetCheckBox(form, "rp_cur_offline_aadhaar_selected", rpCurDoc === "OFFLINE_AADHAAR");
  safeSetCheckBox(form, "rp_cur_deemed_poa", rpCurDoc === "DEEMED_POA");
  safeSetCheckBox(form, "rp_cur_self_declaration", rpCurDoc === "SELF_DECLARATION");

  safeSetTextField(form, "rp_cur_passport", rpCurDoc === "A" ? rp.curPassportNumber : "");
  safeSetTextField(form, "rp_cur_voter_id", rpCurDoc === "B" ? rp.curVoterId : "");
  safeSetTextField(form, "rp_cur_driving_licence", rpCurDoc === "C" ? rp.curDrivingLicence : "");
  safeSetTextField(form, "rp_cur_nrega", rpCurDoc === "D" ? rp.curNregaNumber : "");
  safeSetTextField(form, "rp_cur_npr_letter", rpCurDoc === "E" ? rp.curNprNumber : "");
  safeSetTextField(
    form,
    "rp_cur_aadhaar_possession",
    rpCurDoc === "F" ? extractLast4Digits(rp.curAadhaarLast4) : ""
  );
  safeSetTextField(
    form,
    "rp_cur_ekyc",
    rpCurDoc === "EKYC" ? extractLast4Digits(rp.curAadhaarLast4) : ""
  );
  safeSetTextField(
    form,
    "rp_cur_offline_aadhaar",
    rpCurDoc === "OFFLINE_AADHAAR" ? extractLast4Digits(rp.curAadhaarLast4) : ""
  );

  const effectiveRpCurAddr = rpSameCur ? rpPoiAddr : rp.curAddress || {};
  safeSetTextField(form, "rp_cur_addr_line1", effectiveRpCurAddr.line1);
  safeSetTextField(form, "rp_cur_addr_line2", effectiveRpCurAddr.line2);
  safeSetTextField(form, "rp_cur_addr_line3", effectiveRpCurAddr.line3);
  safeSetTextField(form, "rp_cur_addr_city", effectiveRpCurAddr.city);
  safeSetTextField(form, "rp_cur_addr_district", effectiveRpCurAddr.district);
  safeSetTextField(form, "rp_cur_addr_pincode", effectiveRpCurAddr.pinCode);
  safeSetTextField(form, "rp_cur_addr_state_code", effectiveRpCurAddr.stateCode);
  safeSetTextField(form, "rp_cur_addr_country_code", effectiveRpCurAddr.countryCode);

  // 1.4 Related Person Contact Details (Page 4)
  const rpTelOff = splitStdAndNumber(rp.telOff);
  safeSetTextField(form, "rp_tel_off_std", rpTelOff.std);
  safeSetTextField(form, "rp_tel_off_number", rpTelOff.number);

  const rpTelRes = splitStdAndNumber(rp.telRes);
  safeSetTextField(form, "rp_tel_res_std", rpTelRes.std);
  safeSetTextField(form, "rp_tel_res_number", rpTelRes.number);

  const rpMob = splitMobileNumber(rp.mobile);
  safeSetTextField(form, "rp_mobile_country_code", rpMob.countryCode);
  safeSetTextField(form, "rp_mobile_number", rpMob.number);
  safeSetTextField(form, "rp_email", rp.email, false);

  // 2. Annexure A2 Declaration (Page 4)
  safeSetTextField(
    form,
    "a2_declaration_date",
    formatDateToDDMMYYYY(rp.declarationDate || values.declarationDate)
  );
  safeSetTextField(
    form,
    "a2_declaration_place",
    rp.declarationPlace || values.declarationPlace
  );

  // 6. Annexure A2 Attestation / For Office Use only (Page 4)
  const rpAtt = rp.attestation || {};
  safeSetCheckBox(form, "a2_att_certified_copies", Boolean(rpAtt.certifiedCopies));
  safeSetCheckBox(form, "a2_att_ekyc_uidai", Boolean(rpAtt.ekycUidai));
  safeSetCheckBox(form, "a2_att_offline_verification", Boolean(rpAtt.offlineVerification));
  safeSetCheckBox(form, "a2_att_digital_kyc", Boolean(rpAtt.digitalKyc));
  safeSetCheckBox(form, "a2_att_equivalent_edocument", Boolean(rpAtt.equivalentEDocument));
  safeSetTextField(form, "a2_att_date", formatDateToDDMMYYYY(rpAtt.date));
  safeSetTextField(form, "a2_att_emp_name", rpAtt.empName);
  safeSetTextField(form, "a2_att_emp_code", rpAtt.empCode);
  safeSetTextField(form, "a2_att_emp_designation", rpAtt.empDesignation);
  safeSetTextField(form, "a2_att_emp_branch", rpAtt.empBranch);
  safeSetTextField(form, "a2_att_institution_name", rpAtt.institutionName);
  safeSetTextField(form, "a2_att_institution_code", rpAtt.institutionCode);

  return pdfDoc.save();
};
