import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  ChevronLeft,
  Plus,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
import { API } from "../../../api/api.js";
import { useAuth } from "../../customHooks/useAuth.js";
import RMAddTasks from "../../components/RMComponents/RMAddTasks.jsx";

const CATEGORY_LABELS = {
  PAQ: "Partner acquisition",
  CSP: "Client support",
  PA: "Portfolio analysis",
  OPS: "Operations",
  PAMC: "Product & AMC",
  DLS: "Deals",
  OT: "Other",
};

const SHARING_BADGES = {
  S: { label: "Summary", style: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  M: { label: "Working", style: "bg-[#FEF6DB] text-[#8E6607] border-[#EFE0AE]" },
  F: { label: "Full", style: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

const getInitials = (name) => {
  if (!name) return "U";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const getShortType = (type) => {
  if (!type) return "";
  const lower = String(type).trim().toLowerCase();
  if (lower === "non-resident indian" || lower === "nri") return "NRI";
  if (lower === "resident individual" || lower === "resident") return "Resident";
  if (lower === "hindu undivided family" || lower === "huf") return "HUF";
  return String(type).trim();
};

const getStageInfo = (priorityStatus) => {
  const p = String(priorityStatus || "").trim().toLowerCase();
  if (p === "hot" || p === "ready to invest") {
    return {
      label: "Ready to invest",
      style: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (p === "cold" || p === "docs & kyc" || p === "docs") {
    return {
      label: "Docs & KYC",
      style: "bg-indigo-50 text-indigo-800 border-indigo-200",
    };
  }
  if (p === "lead") {
    return { label: "Lead", style: "bg-blue-50 text-blue-800 border-blue-200" };
  }
  if (p === "proposal shared") {
    return {
      label: "Proposal shared",
      style: "bg-purple-50 text-purple-800 border-purple-200",
    };
  }
  if (p === "handed over") {
    return {
      label: "Handed over",
      style: "bg-teal-50 text-teal-800 border-teal-200",
    };
  }
  if (p === "lost") {
    return {
      label: "Lost",
      style: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }
  return {
    label: "Met",
    style: "bg-amber-50 text-amber-800 border-amber-200",
  };
};

const parseTagList = (raw) => {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((item) => item.replace(/^['"\s]+|['"\s]+$/g, "").trim())
    .filter(Boolean);
};

const formatTicket = (lumpsum, sip) => {
  const parts = [];
  if (lumpsum && String(lumpsum).trim() !== "" && String(lumpsum).trim() !== "0") {
    const val = String(lumpsum).trim();
    parts.push(val.startsWith("₹") ? val : `₹${val}`);
  }
  if (sip && String(sip).trim() !== "" && String(sip).trim() !== "0") {
    const val = String(sip).trim();
    parts.push(val.startsWith("₹") ? `${val}/mo SIP` : `₹${val}/mo SIP`);
  }
  return parts.length > 0 ? parts.join(" · ") : "—";
};

const formatDuePill = (remindAt, status) => {
  if (status === "COMPLETED") {
    return {
      text: "Done",
      style: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    };
  }
  if (!remindAt) {
    return {
      text: "No date",
      style: "bg-slate-100 text-slate-600 border border-slate-200/80",
    };
  }
  const dateStr = String(remindAt).trim().slice(0, 10);
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) {
    return {
      text: dateStr,
      style: "bg-slate-100 text-slate-700 border border-slate-200/80",
    };
  }
  const formatted = dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  return {
    text: formatted,
    style: "bg-slate-100 text-slate-700 border border-slate-200/80",
  };
};

const RMShareLeads = () => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");

  const [rmId, setRmId] = useState(null);
  const [partnerLeadGroups, setPartnerLeadGroups] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(authToken));
  const [error, setError] = useState("");

  // Partner detail modal ("Open partner")
  const [partnerModalData, setPartnerModalData] = useState(null);
  const [loadingPartnerModal, setLoadingPartnerModal] = useState(false);

  // Selected shared client detail state
  const [selectedRef, setSelectedRef] = useState(null); // { partnerId, partnerName, leadId }
  const [leadDetail, setLeadDetail] = useState(null);
  const [partnerDetail, setPartnerDetail] = useState(null);
  const [clientTasks, setClientTasks] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const getHeaders = () => ({
    headers: { Authorization: `Bearer ${authToken}` },
  });

  useEffect(() => {
    if (!authToken) return;

    let cancelled = false;
    const headers = { headers: { Authorization: `Bearer ${authToken}` } };

    let userId = null;
    try {
      const decoded = user || jwtDecode(authToken);
      userId = decoded?.userId ?? decoded?.id ?? null;
    } catch {
      userId = null;
    }

    const loadSharedClients = async () => {
      try {
        // 1. Resolve relationship_managers.id for the logged-in RM
        const rmRes = await axios.post(
          `${API}/rm`,
          userId ? { user_id: userId } : {},
          headers
        );
        const rmProfile = rmRes.data?.data ?? rmRes.data;
        const resolvedRmId = rmProfile?.id ?? null;

        if (!resolvedRmId) {
          if (!cancelled) {
            setError("Unable to identify Relationship Manager profile.");
            setLoading(false);
          }
          return;
        }

        if (!cancelled) setRmId(resolvedRmId);

        // 2. Fetch assigned partners via POST /rm/partners
        const partnersRes = await axios.post(
          `${API}/rm/partners`,
          { rm_id: Number(resolvedRmId), ...(userId ? { user_id: userId } : {}) },
          headers
        );
        const partnerList = Array.isArray(partnersRes.data)
          ? partnersRes.data
          : [];

        if (cancelled) return;

        if (partnerList.length === 0) {
          setPartnerLeadGroups([]);
          return;
        }

        // 3. Fetch shared leads per assigned partner + open RM tasks
        const [leadsResults, allTasksRes] = await Promise.all([
          Promise.allSettled(
            partnerList.map((partner) =>
              axios.post(
                `${API}/rm/partner/leads`,
                { partner_id: Number(partner.id), rm_id: Number(resolvedRmId) },
                headers
              )
            )
          ),
          axios
            .post(`${API}/rm/partner/tasks`, { rm_id: Number(resolvedRmId) }, headers)
            .catch(() => ({ data: [] })),
        ]);

        if (cancelled) return;

        const grouped = [];
        leadsResults.forEach((result) => {
          if (result.status !== "fulfilled") return;
          const groups = Array.isArray(result.value.data?.data)
            ? result.value.data.data
            : [];
          groups.forEach((group) => {
            const leadsArr = Array.isArray(group.leads) ? group.leads : [];
            if (leadsArr.length > 0) {
              grouped.push({
                partnerid: group.partnerid ?? group.partner_id,
                partner_name: group.partner_name || "Partner",
                leads: leadsArr,
              });
            }
          });
        });

        setPartnerLeadGroups(grouped);
        setAllTasks(Array.isArray(allTasksRes?.data) ? allTasksRes.data : []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message || "Failed to load shared clients."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadSharedClients();

    return () => {
      cancelled = true;
    };
  }, [authToken, user]);

  const loadClientTasks = async (partnerId, leadId) => {
    if (!rmId || !authToken) return;
    try {
      const res = await axios.post(
        `${API}/rm/partner/tasks`,
        {
          rm_id: Number(rmId),
          partner_id: Number(partnerId),
          clientProspectId: Number(leadId),
        },
        getHeaders()
      );
      setClientTasks(Array.isArray(res.data) ? res.data : []);
    } catch {
      setClientTasks([]);
    }
  };

  // Open detail view using /rm/partner/lead, /rm/partner, and /rm/partner/tasks
  const handleOpenClient = async (item) => {
    const partnerId = item._partnerId ?? item.partner_id;
    const partnerName = item._partnerName || "Partner";
    const leadId = item.id;

    setSelectedRef({ partnerId, partnerName, leadId });
    setLeadDetail(item);
    setPartnerDetail(null);
    setClientTasks([]);
    setDetailError("");
    setLoadingDetail(true);

    const [leadRes, partnerRes, tasksRes] = await Promise.allSettled([
      axios.post(
        `${API}/rm/partner/lead`,
        { partner_id: Number(partnerId), lead_id: Number(leadId), rm_id: Number(rmId) },
        getHeaders()
      ),
      axios.post(
        `${API}/rm/partner`,
        { partner_id: Number(partnerId), rm_id: Number(rmId) },
        getHeaders()
      ),
      axios.post(
        `${API}/rm/partner/tasks`,
        {
          rm_id: Number(rmId),
          partner_id: Number(partnerId),
          clientProspectId: Number(leadId),
        },
        getHeaders()
      ),
    ]);

    if (leadRes.status === "fulfilled" && leadRes.value.data?.data) {
      setLeadDetail(leadRes.value.data.data);
    } else if (leadRes.status === "rejected") {
      setDetailError(
        leadRes.reason?.response?.data?.message ||
          "Unable to fetch lead details."
      );
    }

    if (partnerRes.status === "fulfilled" && partnerRes.value.data?.data) {
      setPartnerDetail(partnerRes.value.data.data);
    }

    if (tasksRes.status === "fulfilled" && Array.isArray(tasksRes.value.data)) {
      setClientTasks(tasksRes.value.data);
    }

    setLoadingDetail(false);
  };

  const handleOpenPartnerModal = async (partnerId, fallbackName) => {
    if (!rmId || !authToken) return;
    setPartnerModalData({ id: partnerId, entity_name: fallbackName });
    setLoadingPartnerModal(true);
    try {
      const res = await axios.post(
        `${API}/rm/partner`,
        { partner_id: Number(partnerId), rm_id: Number(rmId) },
        getHeaders()
      );
      if (res.data?.data) {
        setPartnerModalData(res.data.data);
      }
    } catch {
      // Keep fallback partner name if fetch fails
    } finally {
      setLoadingPartnerModal(false);
    }
  };

  const handleToggleClientTask = async (taskItem) => {
    const nextStatus =
      taskItem.status === "COMPLETED" ? "PENDING" : "COMPLETED";

    setClientTasks((prev) =>
      prev.map((t) =>
        t.id === taskItem.id ? { ...t, status: nextStatus } : t
      )
    );

    try {
      await axios.post(
        `${API}/rm/partner/task/update`,
        {
          id: taskItem.id,
          rm_id: Number(rmId),
          partner_id: taskItem.partner_id,
          clientProspectId: taskItem.clientProspectId,
          status: nextStatus,
        },
        getHeaders()
      );
    } catch {
      setClientTasks((prev) =>
        prev.map((t) =>
          t.id === taskItem.id ? { ...t, status: taskItem.status } : t
        )
      );
    }
  };

  // Detail View (Screenshot UI)
  if (selectedRef) {
    const partnerName =
      partnerDetail?.entity_name || selectedRef.partnerName || "Partner";
    const partnerFirstName = String(partnerName).trim().split(/\s+/)[0];
    const sharingCode = String(leadDetail?.sharing || "S").toUpperCase();
    const sharingBadge = SHARING_BADGES[sharingCode] || SHARING_BADGES.S;
    const stageBadge =
      leadDetail?.priority_status || leadDetail?.lead_status
        ? getStageInfo(leadDetail.priority_status || leadDetail.lead_status)
        : null;

    const tagLabel = [
      getShortType(leadDetail?.lead_type),
      leadDetail?.country_of_residence,
    ]
      .filter(Boolean)
      .join(" · ");

    const locationAttribution = [
      leadDetail?.address,
      `client of ${partnerName}`,
    ]
      .filter(Boolean)
      .join(" · ");

    const goals = parseTagList(leadDetail?.goal_tags);
    const interestedIn = parseTagList(leadDetail?.lead_intrested_in);
    const ticketText = formatTicket(
      leadDetail?.Lumpsum_available,
      leadDetail?.monthly_sip
    );

    return (
      <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
          {/* Back link */}
          <button
            type="button"
            onClick={() => {
              setSelectedRef(null);
              setLeadDetail(null);
              setPartnerDetail(null);
              setClientTasks([]);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-black cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to shared clients</span>
          </button>

          {detailError && (
            <div className="mt-4 flex items-center gap-2.5 rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{detailError}</span>
            </div>
          )}

          {/* Header Client Summary Card */}
          <section className="mt-4 bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-16 h-16 rounded-full bg-[#E0B12D] text-slate-900 flex items-center justify-center text-lg font-bold shrink-0">
                  {getInitials(leadDetail?.lead_name)}
                </div>

                <div className="min-w-0">
                  <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight truncate">
                    {leadDetail?.lead_name || "Shared Client"}
                  </h1>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    {tagLabel && (
                      <span className="px-2.5 py-0.5 rounded-none bg-[#FEF6DB] border border-[#EFE0AE] text-[10px] font-bold uppercase tracking-wide text-[#9A710B]">
                        {tagLabel}
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      {locationAttribution}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {partnerFirstName} can see that you opened this client.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-3 py-1 rounded-full border text-xs font-semibold ${sharingBadge.style}`}
                >
                  {sharingBadge.label}
                </span>
                {stageBadge && (
                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-semibold ${stageBadge.style}`}
                  >
                    {stageBadge.label}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Main 2-Column Content Grid */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_400px] gap-6 items-start">
            {/* Left Column */}
            <div className="space-y-6">
              {/* Need / Shared Details Card */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <h2 className="pt-serif text-xl font-bold text-slate-900 mb-5">
                  Need
                </h2>

                {loadingDetail ? (
                  <div className="space-y-3">
                    <div className="h-5 w-2/3 rounded-none bg-slate-100 animate-pulse" />
                    <div className="h-5 w-1/2 rounded-none bg-slate-100 animate-pulse" />
                    <div className="h-5 w-3/4 rounded-none bg-slate-100 animate-pulse" />
                  </div>
                ) : sharingCode === "S" ? (
                  <div className="rounded-none border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
                    <strong>Summary access only:</strong> {partnerName} has shared
                    only this client&apos;s name ({leadDetail?.lead_name}). Ask{" "}
                    {partnerFirstName} to switch sharing to Working or Full to
                    view goals, ticket size, and profile details.
                  </div>
                ) : sharingCode === "M" ? (
                  <div className="grid grid-cols-[140px_1fr] gap-y-3.5 text-sm items-center">
                    <span className="text-slate-500 text-xs">Client type</span>
                    <span className="font-semibold text-slate-900">
                      {leadDetail?.lead_type || "—"}
                    </span>

                    <span className="text-slate-500 text-xs">Client status</span>
                    <span className="font-semibold text-slate-900">
                      {leadDetail?.lead_status || "—"}
                    </span>

                    <span className="text-slate-500 text-xs">ARN / EUIN</span>
                    <span className="font-semibold text-slate-900">
                      {[leadDetail?.arn, leadDetail?.euin_arn]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </span>

                    <span className="text-slate-500 text-xs">APRN / EUIN</span>
                    <span className="font-semibold text-slate-900">
                      {[leadDetail?.aprn, leadDetail?.euin_aprn]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-[120px_1fr] gap-y-4 text-sm items-center">
                      <span className="text-slate-500 text-xs">Goals</span>
                      <div className="flex flex-wrap gap-2">
                        {goals.length > 0 ? (
                          goals.map((goal) => (
                            <span
                              key={goal}
                              className="px-3 py-1 rounded-full bg-[#FEF6DB] border border-[#EFE0AE] text-xs font-medium text-[#8E6607]"
                            >
                              {goal}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>

                      <span className="text-slate-500 text-xs">Ticket</span>
                      <span className="font-semibold text-slate-900">
                        {ticketText}
                      </span>

                      <span className="text-slate-500 text-xs">Horizon</span>
                      <span className="font-semibold text-slate-900">
                        {leadDetail?.goal_horizon || "—"}
                      </span>

                      <span className="text-slate-500 text-xs">Risk profile</span>
                      <span className="font-semibold text-slate-900">
                        {leadDetail?.risk_profile || "—"}
                      </span>

                      <span className="text-slate-500 text-xs">Interested in</span>
                      <div className="flex flex-wrap gap-2">
                        {interestedIn.length > 0 ? (
                          interestedIn.map((item) => (
                            <span
                              key={item}
                              className="px-3 py-1 rounded-full bg-[#FEF6DB] border border-[#EFE0AE] text-xs font-medium text-[#8E6607]"
                            >
                              {item}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </div>

                    {(leadDetail?.email ||
                      leadDetail?.contact_no ||
                      leadDetail?.occupation ||
                      leadDetail?.current_holdings ||
                      leadDetail?.lead_notes) && (
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-[120px_1fr] gap-y-3 text-xs items-start">
                        <span className="text-slate-500">Contact</span>
                        <span className="text-slate-800 font-medium">
                          {[leadDetail?.contact_no, leadDetail?.email]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </span>

                        {leadDetail?.occupation && (
                          <>
                            <span className="text-slate-500">Occupation</span>
                            <span className="text-slate-800 font-medium">
                              {leadDetail.occupation}
                            </span>
                          </>
                        )}

                        {leadDetail?.current_holdings && (
                          <>
                            <span className="text-slate-500">Holdings</span>
                            <span className="text-slate-800 font-medium">
                              {leadDetail.current_holdings}
                            </span>
                          </>
                        )}

                        {leadDetail?.lead_notes && (
                          <>
                            <span className="text-slate-500">Notes</span>
                            <span className="text-slate-700 leading-relaxed">
                              {leadDetail.lead_notes}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Partner's To-dos / Notes Card */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
                  {partnerFirstName}&apos;s to-dos for this client
                </h2>

                {sharingCode === "F" && leadDetail?.lead_meeting_logs ? (
                  <div className="py-2 text-sm text-slate-700 whitespace-pre-line">
                    {leadDetail.lead_meeting_logs}
                  </div>
                ) : (
                  <div className="rounded-none border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-400">
                    No partner to-dos shared for this client yet.
                  </div>
                )}
              </section>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              {/* Your Tasks For This Client */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="pt-serif text-xl font-bold text-slate-900">
                    Your tasks for this client
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="btn-gold inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-none text-xs cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add task</span>
                  </button>
                </div>

                {clientTasks.length === 0 ? (
                  <div className="rounded-none border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                    No tasks added for this client yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {clientTasks.map((taskItem) => {
                      const isDone = taskItem.status === "COMPLETED";
                      const due = formatDuePill(
                        taskItem.remindAt,
                        taskItem.status
                      );
                      const isPartnerReq = Boolean(
                        taskItem.is_partner_request ||
                          taskItem.from_partner ||
                          taskItem.source === "PARTNER"
                      );
                      const catLabel =
                        CATEGORY_LABELS[taskItem.task_category || "OT"] ||
                        "Other";

                      return (
                        <div
                          key={taskItem.id}
                          className={`py-3.5 flex items-start justify-between gap-3 ${
                            isDone ? "opacity-75" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleClientTask(taskItem)}
                              aria-label={
                                isDone ? "Mark task pending" : "Mark task done"
                              }
                              className={`w-5 h-5 rounded-none border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition-colors ${
                                isDone
                                  ? "bg-[#147A53] border-[#147A53] text-white"
                                  : "border-slate-300 bg-white hover:border-[#D59D1C]"
                              }`}
                            >
                              {isDone && (
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              )}
                            </button>

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 leading-snug">
                                {taskItem.task_name}
                              </p>
                              <p className="mt-1 text-xs text-slate-500 truncate">
                                <span className="underline decoration-slate-400 underline-offset-2 font-medium text-slate-800">
                                  {partnerName}
                                </span>{" "}
                                · {leadDetail?.lead_name}
                              </p>

                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                {isPartnerReq && (
                                  <span className="px-2 py-0.5 rounded-none bg-[#0F1E33] text-white text-[10px] font-bold uppercase tracking-wide">
                                    FROM {partnerFirstName}
                                  </span>
                                )}
                                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] font-medium text-slate-700">
                                  {catLabel}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${due.style}`}
                          >
                            {due.text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Products Card */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
                  Products
                </h2>
                <div className="rounded-none border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                  No products matched yet.
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Add task pre-selected to this Partner & Client */}
        {addModalOpen && (
          <RMAddTasks
            defaultCategory="CSP"
            defaultPartnerId={selectedRef.partnerId}
            defaultClientId={selectedRef.leadId}
            onClose={() => setAddModalOpen(false)}
            onTaskCreated={() =>
              loadClientTasks(selectedRef.partnerId, selectedRef.leadId)
            }
          />
        )}
      </div>
    );
  }

  // List View grouped by Partner (matching screenshot)
  const totalSharedCount = partnerLeadGroups.reduce(
    (sum, group) => sum + group.leads.length,
    0
  );

  const openTodosByClient = {};
  allTasks.forEach((t) => {
    if (t.status === "PENDING") {
      const key = `${t.partner_id}-${t.clientProspectId}`;
      openTodosByClient[key] = (openTodosByClient[key] || 0) + 1;
    }
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
        <header>
          <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-slate-500">
            SHARED CLIENTS
          </p>
          <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-1">
            {totalSharedCount}{" "}
            {totalSharedCount === 1
              ? "client shared with you"
              : "clients shared with you"}
          </h1>
          <p className="text-sm text-slate-500 mt-1.5 max-w-2xl leading-relaxed">
            These come from your mapped partners on FA Desk. Each partner sets,
            client by client, how much you see. Offline partners&apos; clients never
            appear here.
          </p>
        </header>

        {/* Highlighted Notice Callout */}
        <div className="mt-5 rounded-none border border-[#EFE0AE] bg-[#FEF6DB]/90 px-4 py-3 text-xs text-slate-800 leading-relaxed">
          <strong className="font-semibold text-slate-900">
            Highlighted separately on purpose:
          </strong>{" "}
          these are the partner&apos;s clients, not yours. Use them to support the
          partner. Contact details show only where the partner chose Full.
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Partner-Grouped Shared Client Sections */}
        {loading ? (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-none p-6 space-y-4">
              <div className="h-6 w-40 rounded-none bg-slate-100 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-40 rounded-none bg-slate-100 animate-pulse" />
                <div className="h-40 rounded-none bg-slate-100 animate-pulse" />
              </div>
            </div>
          </div>
        ) : partnerLeadGroups.length === 0 ? (
          <div className="mt-6 bg-white border border-slate-200/90 rounded-none px-6 py-12 text-center text-sm text-slate-500 shadow-2xs">
            No shared clients found yet. Partners can turn on client sharing
            from their FA Desk RM page.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {partnerLeadGroups.map((group) => (
              <section
                key={group.partnerid}
                className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs"
              >
                {/* Partner Header Row */}
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="pt-serif text-xl font-bold text-slate-900">
                      {group.partner_name}
                    </h2>
                    <span className="text-xs font-medium text-slate-500">
                      {group.leads.length} shared
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleOpenPartnerModal(group.partnerid, group.partner_name)
                    }
                    className="px-3.5 py-1.5 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer transition-colors"
                  >
                    Open partner
                  </button>
                </div>

                {/* 2-Column Client Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {group.leads.map((lead) => {
                    const sharingCode = String(lead.sharing || "S").toUpperCase();
                    const sharingBadge =
                      SHARING_BADGES[sharingCode] || SHARING_BADGES.S;
                    const stageBadge =
                      lead.priority_status || lead.lead_status
                        ? getStageInfo(lead.priority_status || lead.lead_status)
                        : null;
                    const interestedPills = parseTagList(
                      lead.lead_intrested_in || lead.goal_tags
                    ).slice(0, 3);
                    const subMeta = [
                      getShortType(lead.lead_type),
                      lead.country_of_residence,
                      lead.address,
                      `via ${group.partner_name}`,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    const openCount =
                      openTodosByClient[`${group.partnerid}-${lead.id}`] ?? 0;
                    const openDisplay =
                      sharingCode === "S" && openCount === 0
                        ? "Not shared"
                        : openCount;

                    return (
                      <div
                        key={`${group.partnerid}-${lead.id}`}
                        onClick={() =>
                          handleOpenClient({
                            ...lead,
                            _partnerId: group.partnerid,
                            _partnerName: group.partner_name,
                          })
                        }
                        className="border border-slate-200/90 rounded-none p-5 bg-white hover:border-[#D59D1C] hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          {/* Client Title + Sharing Badge */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="pt-serif text-lg font-bold text-slate-900 truncate">
                                {lead.lead_name || "Unnamed Client"}
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5 truncate">
                                {subMeta}
                              </p>
                            </div>

                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${sharingBadge.style}`}
                            >
                              {sharingBadge.label}
                            </span>
                          </div>

                          {/* Stage & Product / Goal Chips */}
                          {(stageBadge || interestedPills.length > 0) && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {stageBadge && (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${stageBadge.style}`}
                                >
                                  {stageBadge.label}
                                </span>
                              )}
                              {interestedPills.map((chip) => (
                                <span
                                  key={chip}
                                  className="px-2.5 py-0.5 rounded-full bg-[#FEF6DB] border border-[#EFE0AE] text-[11px] font-medium text-[#8E6607]"
                                >
                                  {chip}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Bottom 3-Metric Row */}
                        <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
                          <div>
                            <p className="text-[11px] text-slate-400">Ticket</p>
                            <p className="font-semibold text-slate-900 mt-0.5 truncate">
                              {formatTicket(
                                lead.Lumpsum_available,
                                lead.monthly_sip
                              )}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] text-slate-400">
                              Open to-dos
                            </p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {openDisplay}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] text-slate-400">
                              Notes downloaded
                            </p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {lead.notes_downloaded ?? 0}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Partner Quick Info Modal ("Open partner") */}
      {partnerModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-none bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  FA Desk Partner
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  {partnerModalData.entity_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPartnerModalData(null)}
                aria-label="Close partner modal"
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingPartnerModal ? (
              <div className="mt-4 space-y-2.5">
                <div className="h-4 w-2/3 rounded-none bg-slate-100 animate-pulse" />
                <div className="h-4 w-1/2 rounded-none bg-slate-100 animate-pulse" />
                <div className="h-4 w-3/4 rounded-none bg-slate-100 animate-pulse" />
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Email</span>
                  <span className="font-semibold text-slate-900">
                    {partnerModalData.email || "—"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-semibold text-slate-900">
                    {partnerModalData.contact_no || "—"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">ARN / EUIN</span>
                  <span className="font-semibold text-slate-900">
                    {[partnerModalData.arn, partnerModalData.euin_arn]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">APRN / EUIN</span>
                  <span className="font-semibold text-slate-900">
                    {[partnerModalData.aprn, partnerModalData.euin_aprn]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setPartnerModalData(null)}
                className="px-4 py-2 rounded-none border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RMShareLeads;
