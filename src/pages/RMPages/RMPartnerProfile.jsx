import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  ChevronLeft,
  MessageSquare,
  Plus,
  Check,
  X,
  AlertCircle,
  Pencil,
  Trash2,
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
  if (!name) return "P";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const formatShortDate = (value) => {
  if (!value) return "";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const toDateInput = (value) => {
  if (!value) return "";
  const str = String(value).trim();
  return str.length >= 10 ? str.slice(0, 10) : "";
};

const parseTagList = (raw) => {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((item) => item.replace(/^['"\s]+|['"\s]+$/g, "").trim())
    .filter(Boolean);
};

const RMPartnerProfile = ({ partnerId, initialPartner = null, onBack }) => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");

  const [rmId, setRmId] = useState(null);
  const [partner, setPartner] = useState(initialPartner);
  const [sharedLeads, setSharedLeads] = useState([]);
  const [partnerTasks, setPartnerTasks] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(authToken && partnerId));
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("overview");
  const [warmth, setWarmth] = useState("Hot");
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  // Edit / Delete Task state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState(null);
  const [editError, setEditError] = useState("");
  const [editForm, setEditForm] = useState({
    task_name: "",
    task: "",
    task_category: "PAQ",
    priority: "NORMAL",
    status: "PENDING",
    remindAt: "",
  });

  // Touchpoint quick modal (saved in localStorage per partner)
  const [touchpointModalOpen, setTouchpointModalOpen] = useState(false);
  const [touchpointNote, setTouchpointNote] = useState("");
  const [touchpointType, setTouchpointType] = useState("Call");
  const [touchpoints, setTouchpoints] = useState([]);

  const getHeaders = () => ({
    headers: { Authorization: `Bearer ${authToken}` },
  });

  useEffect(() => {
    if (!authToken || !partnerId) return;

    let cancelled = false;
    const headers = { headers: { Authorization: `Bearer ${authToken}` } };

    let userId = null;
    try {
      const decoded = user || jwtDecode(authToken);
      userId = decoded?.userId ?? decoded?.id ?? null;
    } catch {
      userId = null;
    }

    const loadPartnerProfile = async () => {
      try {
        // Resolve relationship_managers.id first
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

        if (!cancelled) {
          setRmId(resolvedRmId);
          try {
            const saved = localStorage.getItem(`rm_touchpoints_${partnerId}`);
            setTouchpoints(saved ? JSON.parse(saved) : []);
          } catch {
            setTouchpoints([]);
          }
        }

        // Fetch partner details (/rm/partner), shared leads (/rm/partner/leads), and partner tasks (/rm/partner/tasks)
        const [partnerRes, leadsRes, tasksRes] = await Promise.allSettled([
          axios.post(
            `${API}/rm/partner`,
            {
              partner_id: Number(partnerId),
              rm_id: Number(resolvedRmId),
              ...(userId ? { user_id: userId } : {}),
            },
            headers
          ),
          axios.post(
            `${API}/rm/partner/leads`,
            { partner_id: Number(partnerId), rm_id: Number(resolvedRmId) },
            headers
          ),
          axios.post(
            `${API}/rm/partner/tasks`,
            { partner_id: Number(partnerId), rm_id: Number(resolvedRmId) },
            headers
          ),
        ]);

        if (cancelled) return;

        if (partnerRes.status === "fulfilled" && partnerRes.value.data?.data) {
          setPartner(partnerRes.value.data.data);
          setError("");
        } else if (partnerRes.status === "rejected" && !initialPartner) {
          setError(
            partnerRes.reason?.response?.data?.message ||
              "Failed to load partner profile."
          );
        }

        if (leadsRes.status === "fulfilled") {
          const groups = Array.isArray(leadsRes.value.data?.data)
            ? leadsRes.value.data.data
            : [];
          const extractedLeads = groups.flatMap((g) =>
            Array.isArray(g.leads) ? g.leads : []
          );
          setSharedLeads(extractedLeads);
        }

        if (tasksRes.status === "fulfilled" && Array.isArray(tasksRes.value.data)) {
          setPartnerTasks(tasksRes.value.data);
        } else {
          setPartnerTasks([]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.message || "Failed to load partner profile."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPartnerProfile();

    return () => {
      cancelled = true;
    };
  }, [authToken, partnerId, initialPartner, user]);

  const reloadTasks = async () => {
    if (!rmId || !partnerId || !authToken) return;
    try {
      const res = await axios.post(
        `${API}/rm/partner/tasks`,
        { partner_id: Number(partnerId), rm_id: Number(rmId) },
        getHeaders()
      );
      setPartnerTasks(Array.isArray(res.data) ? res.data : []);
    } catch {
      setPartnerTasks([]);
    }
  };

  const handleToggleTask = async (taskItem) => {
    const nextStatus =
      taskItem.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    setPartnerTasks((prev) =>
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
          partner_id: Number(partnerId),
          clientProspectId: taskItem.clientProspectId ?? null,
          status: nextStatus,
        },
        getHeaders()
      );
    } catch {
      setPartnerTasks((prev) =>
        prev.map((t) =>
          t.id === taskItem.id ? { ...t, status: taskItem.status } : t
        )
      );
    }
  };

  const handleOpenEditModal = (taskItem) => {
    setEditingTask(taskItem);
    setEditError("");
    setEditForm({
      task_name: taskItem.task_name || "",
      task: taskItem.task || "",
      task_category: taskItem.task_category || "OT",
      priority: taskItem.priority || "NORMAL",
      status: taskItem.status || "PENDING",
      remindAt: toDateInput(taskItem.remindAt),
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingTask) return;

    const trimmedTitle = editForm.task_name.trim();
    const trimmedDesc = editForm.task.trim() || trimmedTitle;
    if (!trimmedTitle) {
      setEditError("Task title is required.");
      return;
    }

    setSavingEdit(true);
    setEditError("");
    try {
      await axios.post(
        `${API}/rm/partner/task/update`,
        {
          id: editingTask.id,
          rm_id: Number(rmId),
          partner_id: Number(partnerId),
          clientProspectId: editingTask.clientProspectId ?? null,
          task_name: trimmedTitle,
          task: trimmedDesc,
          task_category: editForm.task_category,
          priority: editForm.priority,
          status: editForm.status,
          remindAt: editForm.remindAt || null,
        },
        getHeaders()
      );
      setEditModalOpen(false);
      await reloadTasks();
    } catch (err) {
      setEditError(err?.response?.data?.message || "Failed to update task.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTask = async (taskItem) => {
    if (!taskItem?.id) return;
    setDeletingTaskId(taskItem.id);
    setError("");
    try {
      await axios.post(
        `${API}/rm/partner/task/delete`,
        {
          id: taskItem.id,
          ...(rmId ? { rm_id: Number(rmId) } : {}),
        },
        getHeaders()
      );
      if (editingTask?.id === taskItem.id) {
        setEditModalOpen(false);
      }
      await reloadTasks();
    } catch (err) {
      const msg = err?.response?.data?.message || "Failed to delete task.";
      if (editModalOpen) {
        setEditError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setDeletingTaskId(null);
    }
  };

  const handleSaveTouchpoint = (e) => {
    e.preventDefault();
    const note = touchpointNote.trim();
    if (!note) return;

    const entry = {
      id: Date.now(),
      type: touchpointType,
      note,
      date: new Date().toISOString(),
    };

    const updated = [entry, ...touchpoints];
    setTouchpoints(updated);
    try {
      localStorage.setItem(
        `rm_touchpoints_${partnerId}`,
        JSON.stringify(updated)
      );
    } catch {
      // Ignore storage quota errors cleanly
    }

    setTouchpointNote("");
    setTouchpointModalOpen(false);
  };

  const displayName = partner?.entity_name || "Partner";
  const createdShort = formatShortDate(partner?.createdAt);
  const statusDisplay = createdShort ? `Active since ${createdShort}` : "Active";
  const arnDisplay = [partner?.arn, partner?.euin_arn]
    .filter(Boolean)
    .join(" · ");
  const aprnDisplay = [partner?.aprn, partner?.euin_aprn]
    .filter(Boolean)
    .join(" · ");

  // Aggregate product signals from any Full-shared leads
  const productSignalCounts = {};
  sharedLeads.forEach((lead) => {
    parseTagList(lead.lead_intrested_in).forEach((prod) => {
      productSignalCounts[prod] = (productSignalCounts[prod] || 0) + 1;
    });
  });
  const productSignals = Object.entries(productSignalCounts);

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "clients", label: `Shared clients ${sharedLeads.length}` },
    { key: "tasks", label: `Tasks ${partnerTasks.length}` },
    { key: "touchpoints", label: `Touchpoints ${touchpoints.length}` },
    { key: "signals", label: "Product signals" },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
        {/* Top Back Link */}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-black cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to partners</span>
        </button>

        {error && (
          <div className="mt-4 flex items-center gap-2.5 rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Partner Header Card */}
        <section className="mt-4 bg-white border border-slate-200/90 rounded-none shadow-2xs overflow-hidden">
          <div className="px-6 pt-6 pb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-16 h-16 rounded-full bg-[#E0B12D] text-slate-900 flex items-center justify-center text-lg font-bold shrink-0">
                {getInitials(displayName)}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                    {loading && !partner ? "Loading partner..." : displayName}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-none bg-[#0F1E33] text-white text-[10px] font-bold uppercase tracking-wider">
                    FA DESK
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                    Active
                  </span>
                  {(partner?.email || partner?.contact_no) && (
                    <span className="text-xs text-slate-500">
                      {[partner?.email, partner?.contact_no]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTouchpointModalOpen(true)}
                    className="btn-gold inline-flex items-center gap-2 px-4 py-2 rounded-none text-xs cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Log touchpoint</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAddTaskOpen(true)}
                    className="px-4 py-2 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add task</span>
                  </button>
                </div>
              </div>
            </div>

            <select
              value={warmth}
              onChange={(e) => setWarmth(e.target.value)}
              aria-label="Partner priority"
              className="bg-white border border-slate-200 rounded-none px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#E0B12D] min-w-[110px]"
            >
              <option value="Hot">Hot</option>
              <option value="Warm">Warm</option>
              <option value="Cold">Cold</option>
            </select>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6 border-t border-slate-100 flex items-center gap-6 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-3.5 text-xs whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#E0B12D] text-slate-900 font-semibold"
                      : "border-transparent text-slate-500 hover:text-slate-900 font-medium"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Tab Body */}
        {activeTab === "overview" && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_360px] gap-6 items-start">
            {/* Left Card: Profile */}
            <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
              <h2 className="pt-serif text-xl font-bold text-slate-900 mb-5">
                Profile
              </h2>

              {loading && !partner ? (
                <div className="space-y-3">
                  <div className="h-4 w-2/3 rounded-none bg-slate-100 animate-pulse" />
                  <div className="h-4 w-1/2 rounded-none bg-slate-100 animate-pulse" />
                  <div className="h-4 w-3/4 rounded-none bg-slate-100 animate-pulse" />
                </div>
              ) : (
                <div className="grid grid-cols-[140px_1fr] gap-y-4 text-sm items-center">
                  <span className="text-slate-500 text-xs">Firm</span>
                  <span className="font-semibold text-slate-900">
                    {displayName}
                  </span>

                  <span className="text-slate-500 text-xs">ARN</span>
                  <span className="font-semibold text-slate-900">
                    {arnDisplay || "—"}
                  </span>

                  {aprnDisplay && (
                    <>
                      <span className="text-slate-500 text-xs">APRN</span>
                      <span className="font-semibold text-slate-900">
                        {aprnDisplay}
                      </span>
                    </>
                  )}

                  <span className="text-slate-500 text-xs">On FA Desk</span>
                  <span className="font-semibold text-slate-900">
                    Yes, mapped to you by HQ
                  </span>

                  <span className="text-slate-500 text-xs">Status</span>
                  <span className="font-semibold text-slate-900">
                    {statusDisplay}
                  </span>

                  <span className="text-slate-500 text-xs">Email</span>
                  <span className="font-semibold text-slate-900 break-all">
                    {partner?.email || "—"}
                  </span>

                  <span className="text-slate-500 text-xs">Contact</span>
                  <span className="font-semibold text-slate-900">
                    {partner?.contact_no || "—"}
                  </span>
                </div>
              )}
            </section>

            {/* Right Column */}
            <div className="space-y-6">
              {/* Journey */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
                  Journey
                </h2>

                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-5 h-5 rounded-none bg-[#147A53] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                      <span className="font-semibold text-slate-900">
                        Identified
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {createdShort || "Mapped"}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-5 h-5 rounded-none flex items-center justify-center shrink-0 ${
                          partner?.arn || partner?.aprn
                            ? "bg-[#147A53] text-white"
                            : "border border-slate-300 bg-white"
                        }`}
                      >
                        {(partner?.arn || partner?.aprn) && (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        )}
                      </span>
                      <span className="font-semibold text-slate-900">
                        Empanelled
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatShortDate(partner?.arn_validation_date) ||
                        (partner?.arn || partner?.aprn ? "Verified" : "Pending")}
                    </span>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-5 h-5 rounded-none flex items-center justify-center shrink-0 ${
                          sharedLeads.length > 0
                            ? "bg-[#147A53] text-white"
                            : "border border-slate-300 bg-white"
                        }`}
                      >
                        {sharedLeads.length > 0 && (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        )}
                      </span>
                      <span className="font-semibold text-slate-900">
                        First business
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {sharedLeads.length > 0
                        ? `${sharedLeads.length} shared`
                        : "Pending"}
                    </span>
                  </div>
                </div>
              </section>

              {/* Last 30 days */}
              <section className="bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
                <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
                  Last 30 days
                </h2>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 text-xs">Touchpoints</span>
                    <span className="font-semibold text-slate-900">
                      {touchpoints.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 text-xs">Shared clients</span>
                    <span className="font-semibold text-slate-900">
                      {sharedLeads.length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 text-xs">Open tasks</span>
                    <span className="font-semibold text-slate-900">
                      {partnerTasks.filter((t) => t.status === "PENDING").length}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === "clients" && (
          <section className="mt-6 bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
            <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
              Shared clients ({sharedLeads.length})
            </h2>
            {sharedLeads.length === 0 ? (
              <div className="rounded-none border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                No clients shared by {displayName} yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sharedLeads.map((lead) => {
                  const sharingBadge =
                    SHARING_BADGES[String(lead.sharing || "S").toUpperCase()] ||
                    SHARING_BADGES.S;
                  return (
                    <div
                      key={lead.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {lead.lead_name || "Unnamed Client"}
                        </p>
                        {(lead.lead_type || lead.lead_status) && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {[lead.lead_type, lead.lead_status]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full border text-xs font-semibold ${sharingBadge.style}`}
                      >
                        {sharingBadge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "tasks" && (
          <section className="mt-6 bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="pt-serif text-xl font-bold text-slate-900">
                Tasks ({partnerTasks.length})
              </h2>
              <button
                type="button"
                onClick={() => setAddTaskOpen(true)}
                className="btn-gold inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-none text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add task</span>
              </button>
            </div>
            {partnerTasks.length === 0 ? (
              <div className="rounded-none border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                No tasks for {displayName} yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {partnerTasks.map((taskItem) => {
                  const isDone = taskItem.status === "COMPLETED";
                  const catLabel =
                    CATEGORY_LABELS[taskItem.task_category || "OT"] || "Other";
                  return (
                    <div
                      key={taskItem.id}
                      className={`py-3.5 flex items-center justify-between gap-4 ${
                        isDone ? "opacity-65" : ""
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(taskItem)}
                          className={`w-5 h-5 rounded-none border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer ${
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
                          <p
                            className={`text-sm font-semibold text-slate-900 ${
                              isDone ? "line-through text-slate-500" : ""
                            }`}
                          >
                            {taskItem.task_name}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] font-medium text-slate-700">
                              {catLabel}
                            </span>
                            {taskItem.remindAt && (
                              <span className="text-xs text-slate-500">
                                Due {formatShortDate(taskItem.remindAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(taskItem)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                          title="Edit task"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingTaskId === taskItem.id}
                          onClick={() => handleDeleteTask(taskItem)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-none border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600 cursor-pointer disabled:opacity-50"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {deletingTaskId === taskItem.id ? "Deleting..." : "Delete"}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "touchpoints" && (
          <section className="mt-6 bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="pt-serif text-xl font-bold text-slate-900">
                Touchpoints ({touchpoints.length})
              </h2>
              <button
                type="button"
                onClick={() => setTouchpointModalOpen(true)}
                className="btn-gold inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-none text-xs cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Log touchpoint</span>
              </button>
            </div>
            {touchpoints.length === 0 ? (
              <div className="rounded-none border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                No touchpoints logged yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {touchpoints.map((tp) => (
                  <div
                    key={tp.id}
                    className="py-3.5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded-none bg-[#FEF6DB] border border-[#EFE0AE] text-[10px] font-bold uppercase text-[#8E6607]">
                        {tp.type}
                      </span>
                      <p className="text-sm text-slate-800 mt-1.5">{tp.note}</p>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0">
                      {formatShortDate(tp.date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "signals" && (
          <section className="mt-6 bg-white border border-slate-200/90 rounded-none p-6 shadow-2xs">
            <h2 className="pt-serif text-xl font-bold text-slate-900 mb-4">
              Product signals
            </h2>
            {productSignals.length === 0 ? (
              <div className="rounded-none border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                No product signals detected yet. Signals appear from shared client interests.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {productSignals.map(([product, count]) => (
                  <span
                    key={product}
                    className="px-3.5 py-1.5 rounded-full bg-[#FEF6DB] border border-[#EFE0AE] text-xs font-semibold text-[#8E6607]"
                  >
                    {product} ({count})
                  </span>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Add Task Modal */}
      {addTaskOpen && (
        <RMAddTasks
          defaultCategory="PAQ"
          defaultPartnerId={partnerId}
          onClose={() => setAddTaskOpen(false)}
          onTaskCreated={reloadTasks}
        />
      )}

      {/* Edit Task Modal */}
      {editModalOpen && editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-6">
          <div className="w-full max-w-lg rounded-none bg-white border border-slate-200 shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Partner Task
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  Edit Task
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="mt-4 flex items-center gap-2 rounded-none border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={editForm.task_name}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      task_name: e.target.value,
                    }))
                  }
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Task Details
                </label>
                <textarea
                  rows={3}
                  value={editForm.task}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, task: e.target.value }))
                  }
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Type of Work
                  </label>
                  <select
                    value={editForm.task_category}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        task_category: e.target.value,
                      }))
                    }
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={editForm.priority}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        priority: e.target.value,
                      }))
                    }
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                  >
                    <option value="HIGH">High</option>
                    <option value="NORMAL">Normal</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        status: e.target.value,
                      }))
                    }
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Remind At
                  </label>
                  <input
                    type="date"
                    value={editForm.remindAt}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        remindAt: e.target.value,
                      }))
                    }
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={savingEdit || deletingTaskId === editingTask.id}
                  onClick={() => handleDeleteTask(editingTask)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-none border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="px-4 py-2 rounded-none border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="btn-gold px-4 py-2 rounded-none text-xs cursor-pointer disabled:opacity-60"
                  >
                    {savingEdit ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Touchpoint Modal */}
      {touchpointModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-none bg-white border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Partner Activity
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  Log touchpoint with {displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTouchpointModalOpen(false)}
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTouchpoint} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Channel
                </label>
                <select
                  value={touchpointType}
                  onChange={(e) => setTouchpointType(e.target.value)}
                  className="w-full rounded-none border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                >
                  <option value="Call">Call</option>
                  <option value="Meeting">Meeting</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Email">Email</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Summary *
                </label>
                <textarea
                  rows={3}
                  value={touchpointNote}
                  onChange={(e) => setTouchpointNote(e.target.value)}
                  placeholder="What did you discuss?"
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setTouchpointModalOpen(false)}
                  className="px-4 py-2 rounded-none border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-gold px-4 py-2 rounded-none text-xs cursor-pointer"
                >
                  Save touchpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RMPartnerProfile;
