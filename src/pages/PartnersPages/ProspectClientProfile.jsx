import React, { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  ChevronLeft,
  Mail,
  Calendar,
  Briefcase,
  FileText,
  NotebookText,
  Pencil,
  Copy,
  Link as LinkIcon,
  Send,
  MessageCircle,
  Check,
  X,
  Pen,
  Plus,
  Trash,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import secureClient, { API } from "../../../api/api.js";
import { AddProspectClientForm } from "./AddProspectClientForm.jsx";
import { WhatAppEmailForm } from "./WhatAppEmailForm.jsx";
import AddLogMeeting from "./AddLogMeeting.jsx";
import DocumentForms from "../Forms/DocumentForms.jsx";
import MeetingBrief from "./MeetingBrief.jsx";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Convert any date / ISO string into local 'YYYY-MM-DD' without timezone drift
// ─────────────────────────────────────────────────────────────────────────────
export const toLocalDateStr = (dateVal) => {
  if (!dateVal) return "";
  if (typeof dateVal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateVal.trim())) {
    return dateVal.trim();
  }
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  } catch {
    return "";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PROSPECT / CLIENT PROFILE COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export const ProspectClientProfile = ({ prospectId, leadId, onBack }) => {
  const currentLeadId = prospectId || leadId;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Overview");
  const [copiedField, setCopiedField] = useState(null);
  const [showEditForm, setShowEditForm] = useState(false);
  const [partnerId, setPartnerId] = useState(null);

  // ── WhatsApp & Email Modal State ───────────────────────────────────────────
  const [showMsgModal, setShowMsgModal] = useState(false);
  const [msgChannel, setMsgChannel] = useState("email");
  const [msgTemplate, setMsgTemplate] = useState("followup");

  // ── Log Meeting Notes Modal State ─────────────────────────────────────────
  const [showLogModal, setShowLogModal] = useState(false);

  // ── Document Forms State ──────────────────────────────────────────────────
  const [showDocumentForms, setShowDocumentForms] = useState(false);

  // ── Prep Brief Modal & AI State ──────────────────────────────────────────
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [briefData, setBriefData] = useState(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState(null);

  // ── Call POST /api/partner/lead/ai/brief to generate prep brief ───────────
  // Body: { partner_id, lead_id, log_id?, task_id? }
  const handleGeneratePrepBrief = async () => {
    setShowBriefModal(true);
    setBriefLoading(true);
    setBriefError(null);
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const pId = Number(profile?.partner_id || partnerId || 1);
      const lId = Number(profile?.id || currentLeadId);

      const payload = {
        partner_id: pId,
        lead_id: lId,
      };

      if (logs && logs.length > 0 && logs[0].id) {
        payload.log_id = Number(logs[0].id);
      }
      if (tasks && tasks.length > 0 && tasks[0].id) {
        payload.task_id = Number(tasks[0].id);
      }

      const res = await axios.post(
        `${API}/partner/lead/ai/brief`,
        payload,
        {
          ...headers,
          timeout: 180000, // 3 minutes timeout for local AI model
        }
      );

      if (res.data?.brief) {
        setBriefData(res.data);
      } else if (res.data?.error || res.data?.message) {
        setBriefError(res.data.error || res.data.message);
      } else {
        setBriefData(res.data);
      }
    } catch (err) {
      console.error("AI prep brief generation failed:", err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Failed to generate prep brief. Please check if LocalAI is running.";
      setBriefError(msg);
    } finally {
      setBriefLoading(false);
    }
  };

  // ── Meeting Logs State ───────────────────────────────────────────────────────
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [editLogForm, setEditLogForm] = useState({
    log_id: "",
    log: "",
    log_mode: "IN PERSON",
    remindAt: "",
  });
  const [isSavingEditLog, setIsSavingEditLog] = useState(false);

  // ── Tasks State ─────────────────────────────────────────────────────────────
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskDue, setNewTaskDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateStr(d);
  });
  const [newTaskWho, setNewTaskWho] = useState("ME");
  const [newTaskCategory, setNewTaskCategory] = useState("BD");
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);

  // ── Edit Task State ─────────────────────────────────────────────────────────
  const [editingTask, setEditingTask] = useState(null);
  const [editForm, setEditForm] = useState({
    task_id: "",
    task_name: "",
    task: "",
    who: "ME",
    task_category: "BD",
    status: "PENDING",
    remindAt: "",
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Sort tasks: PENDING first, COMPLETED at bottom
  const sortTasksList = (list) => {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      const aComp = String(a?.status || "").toUpperCase() === "COMPLETED" ? 1 : 0;
      const bComp = String(b?.status || "").toUpperCase() === "COMPLETED" ? 1 : 0;
      if (aComp !== bComp) return aComp - bComp;
      const aTime = a?.remindAt ? new Date(a.remindAt).getTime() : Infinity;
      const bTime = b?.remindAt ? new Date(b.remindAt).getTime() : Infinity;
      if (aTime !== bTime) return aTime - bTime;
      return Number(b?.id || 0) - Number(a?.id || 0);
    });
  };

  // Fetch all tasks for this lead
  const fetchTasks = async (pId, lId) => {
    const p = pId || partnerId || 1;
    const l = lId || currentLeadId;
    if (!l) return;
    try {
      setTasksLoading(true);
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `${API}/partner/lead/tasks`,
        { partner_id: Number(p), lead_id: Number(l) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (Array.isArray(res.data)) {
        setTasks(sortTasksList(res.data));
      } else {
        setTasks([]);
      }
    } catch {
      // 404 means no tasks found
      setTasks([]);
    } finally {
      setTasksLoading(false);
    }
  };

  // Sort meeting logs by remindAt DESC (most recent meeting date first)
  const sortLogsByRemindAtDesc = (list) => {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      const aDate = a?.remindAt
        ? new Date(a.remindAt).getTime()
        : a?.createdAt
          ? new Date(a.createdAt).getTime()
          : 0;
      const bDate = b?.remindAt
        ? new Date(b.remindAt).getTime()
        : b?.createdAt
          ? new Date(b.createdAt).getTime()
          : 0;
      if (bDate !== aDate) return bDate - aDate; // remindAt DESC
      return Number(b?.id || 0) - Number(a?.id || 0); // secondary id DESC
    });
  };

  // Fetch all meeting logs for this lead (router.post("/partner/lead/logs", getAllLogsByLeadIdController))
  const fetchLogs = async (pId, lId) => {
    const p = pId || partnerId || 1;
    const l = lId || currentLeadId;
    if (!l) return;
    try {
      setLogsLoading(true);
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `${API}/partner/lead/logs`,
        { partner_id: Number(p), lead_id: Number(l) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (Array.isArray(res.data)) {
        setLogs(sortLogsByRemindAtDesc(res.data));
      } else {
        setLogs([]);
      }
    } catch {
      setLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  // Open log for editing
  const handleStartEditLog = (logItem) => {
    setEditingLog(logItem);
    setEditLogForm({
      log_id: logItem.id,
      log: logItem.log || "",
      log_mode: logItem.log_mode || "IN PERSON",
      remindAt: toLocalDateStr(logItem.remindAt) || toLocalDateStr(new Date()),
    });
  };

  // Save updated meeting log (router.post("/partner/lead/log/update", updateLogController))
  const handleSaveEditLog = async (e) => {
    if (e) e.preventDefault();
    if (!editLogForm.log.trim()) return;
    try {
      setIsSavingEditLog(true);
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      await axios.post(
        `${API}/partner/lead/log/update`,
        {
          partner_id: Number(p),
          lead_id: Number(l),
          log_id: Number(editLogForm.log_id),
          log: editLogForm.log.trim(),
          log_mode: editLogForm.log_mode || "IN PERSON",
          remindAt: editLogForm.remindAt || toLocalDateStr(new Date()),
        },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      setEditingLog(null);
      await fetchLogs(p, l);
    } catch (err) {
      console.error("Failed to update log:", err);
    } finally {
      setIsSavingEditLog(false);
    }
  };

  // Delete meeting log (router.post("/partner/lead/log/delete", deleteLogController))
  const handleDeleteLog = async (logId) => {
    try {
      setLogs((prev) => prev.filter((item) => Number(item.id) !== Number(logId)));
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      await axios.post(
        `${API}/partner/lead/log/delete`,
        {
          partner_id: Number(p),
          lead_id: Number(l),
          log_id: Number(logId),
        },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      await fetchLogs(p, l);
    } catch (err) {
      console.error("Failed to delete log:", err);
      fetchLogs(profile?.partner_id || partnerId || 1, profile?.id || currentLeadId);
    }
  };

  // Fetch full lead details by id + partner_id
  const fetchLeadDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      let pId = null;

      if (token) {
        try {
          const decoded = jwtDecode(token);
          pId = decoded?.partnerId || decoded?.id;
        } catch (err) {
          console.error("Token decode error:", err);
        }
      }
      const finalPartnerId = pId || 1;
      setPartnerId(finalPartnerId);

      const response = await axios.post(
        `${API}/partner/lead`,
        { id: Number(currentLeadId), partner_id: Number(finalPartnerId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );

      const data = Array.isArray(response.data) ? response.data[0] : response.data;
      if (data && data.id) {
        setProfile(data);
      }

      // Also fetch tasks and meeting logs
      fetchTasks(finalPartnerId, currentLeadId);
      fetchLogs(finalPartnerId, currentLeadId);
    } catch (error) {
      console.error("Failed to fetch lead details:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentLeadId) {
      fetchLeadDetails();
    }
  }, [currentLeadId]);

  // Create new task
  const handleCreateTask = async (e) => {
    if (e) e.preventDefault();
    if (!newTaskName.trim() || !newTaskDesc.trim()) return;
    try {
      setIsSubmittingTask(true);
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      const payload = {
        partner_id: Number(p),
        lead_id: Number(l),
        task_name: newTaskName.trim(),
        task: newTaskDesc.trim(),
        who: newTaskWho || "ME",
        task_category: newTaskCategory || "BD",
        status: "PENDING",
        remindAt: toLocalDateStr(newTaskDue) || toLocalDateStr(new Date()),
      };
      await axios.post(
        `${API}/partner/lead/task/create`,
        payload,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      setNewTaskName("");
      setNewTaskDesc("");
      setNewTaskCategory("BD");
      await fetchTasks(p, l);
    } catch (err) {
      console.error("Failed to create task:", err);
    } finally {
      setIsSubmittingTask(false);
    }
  };

  // Toggle task status PENDING <-> COMPLETED
  const handleToggleTask = async (task) => {
    try {
      const isComp = String(task.status).toUpperCase() === "COMPLETED";
      const nextStatus = isComp ? "PENDING" : "COMPLETED";
      setTasks((prev) => {
        const updated = prev.map((t) =>
          Number(t.id) === Number(task.id) ? { ...t, status: nextStatus } : t
        );
        return sortTasksList(updated);
      });
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      const payload = {
        task_id: task.id,
        partner_id: Number(p),
        lead_id: Number(l),
        who: task.who || "ME",
        task_category: task.task_category || "BD",
        task_name: task.task_name || task.task,
        task: task.task || task.task_name,
        status: nextStatus,
        remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
      };
      await axios.post(
        `${API}/partner/lead/task/update`,
        payload,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
    } catch (err) {
      console.error("Failed to update task:", err);
      fetchTasks(profile?.partner_id || partnerId || 1, profile?.id || currentLeadId);
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId) => {
    try {
      setTasks((prev) => prev.filter((t) => Number(t.id) !== Number(taskId)));
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      const payload = {
        task_id: taskId,
        partner_id: Number(p),
        lead_id: Number(l),
      };
      await axios.post(
        `${API}/partner/lead/task/delete`,
        payload,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
    } catch (err) {
      console.error("Failed to delete task:", err);
      fetchTasks(profile?.partner_id || partnerId || 1, profile?.id || currentLeadId);
    }
  };

  // Open task for editing
  const handleStartEditTask = (task) => {
    setEditingTask(task);
    setEditForm({
      task_id: task.id,
      task_name: task.task_name || "",
      task: task.task || "",
      who: task.who || "ME",
      task_category: task.task_category || "BD",
      status: task.status || "PENDING",
      remindAt: toLocalDateStr(task.remindAt),
    });
  };

  // Save updated task
  const handleSaveEditTask = async (e) => {
    if (e) e.preventDefault();
    if (!editForm.task_name.trim() || !editForm.task.trim()) return;
    try {
      setIsSavingEdit(true);
      const token = localStorage.getItem("token");
      const p = profile?.partner_id || partnerId || 1;
      const l = profile?.id || currentLeadId;
      const payload = {
        partner_id: Number(p),
        lead_id: Number(l),
        task_id: Number(editForm.task_id),
        task: editForm.task.trim(),
        task_name: editForm.task_name.trim(),
        who: editForm.who || "ME",
        task_category: editForm.task_category || "BD",
        status: editForm.status || "PENDING",
        remindAt: toLocalDateStr(editForm.remindAt) || toLocalDateStr(new Date()),
      };
      await axios.post(
        `${API}/partner/lead/task/update`,
        payload,
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      setEditingTask(null);
      await fetchTasks(p, l);
    } catch (err) {
      console.error("Failed to update task:", err);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Calculate overdue / due info
  const getDueText = (remindAt, status) => {
    if (status === "COMPLETED") return { text: "Completed", isOverdue: false };
    if (!remindAt) return null;
    try {
      const dateStr = toLocalDateStr(remindAt);
      if (!dateStr) return null;
      const [y, m, d] = dateStr.split("-").map(Number);
      const dueDay = new Date(y, m - 1, d);
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const diffTime = dueDay.getTime() - today.getTime();
      const diffDays = Math.round(diffTime / (1000 * 3600 * 24));

      if (diffDays < 0) {
        const daysOverdue = Math.abs(diffDays);
        return { text: `Overdue · ${daysOverdue} ${daysOverdue === 1 ? "day" : "days"}`, isOverdue: true };
      } else if (diffDays === 0) {
        return { text: "Due today", isOverdue: false, isToday: true };
      } else if (diffDays === 1) {
        return { text: "Due tomorrow", isOverdue: false };
      } else {
        return { text: `Due in ${diffDays} days`, isOverdue: false };
      }
    } catch {
      return null;
    }
  };

  const openTasks = tasks.filter((t) => t.status !== "COMPLETED");

  // Copy helper
  const handleCopy = (text, field) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Helper for initials
  const getInitials = (name) => {
    if (!name) return "P";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return "–";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  // Relative time helper
  const formatRelativeTime = (dateStr) => {
    if (!dateStr) return "Recently";
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffDays = Math.floor(Math.abs(now - date) / (1000 * 60 * 60 * 24));
      if (diffDays === 0) return "Today";
      if (diffDays === 1) return "1 day ago";
      return `${diffDays} days ago`;
    } catch {
      return "Recently";
    }
  };

  // Update specific profile field directly via /partner/lead/update
  const handleDirectUpdate = async (field, value) => {
    if (!profile) return;
    try {
      const updatedProfile = { ...profile, [field]: value };
      setProfile(updatedProfile);

      const payload = {
        id: profile.id,
        partner_id: profile.partner_id || partnerId || 1,
        ...profile,
        [field]: value,
      };

      await secureClient.post("/partner/lead/update", payload);
    } catch (error) {
      console.error(`Failed to update ${field}:`, error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full bg-slate-50 p-6 lg:p-8 poppins-sans flex items-center justify-center">
        <div className="text-black text-sm font-medium">Loading profile...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-full bg-slate-50 p-6 lg:p-8 poppins-sans">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-[13px] text-black hover:text-[#D59D1C] mb-4 cursor-pointer font-medium"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <div className="bg-white p-8 rounded-none border border-slate-200 text-center text-black">
          Profile not found.
        </div>
      </div>
    );
  }

  // Parse chips
  const goals = profile.goal_tags
    ? profile.goal_tags.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const interestedList = profile.lead_intrested_in
    ? profile.lead_intrested_in
      .split(",")
      .map((s) => s.replace(/['"]/g, "").trim())
      .filter(Boolean)
    : [];

  const initials = getInitials(profile.lead_name);

  if (showDocumentForms) {
    return (
      <DocumentForms
        lead={profile}
        onBack={() => setShowDocumentForms(false)}
      />
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 sm:p-6 lg:p-8 poppins-sans text-black">
      <div className="max-w-7xl mx-auto flex flex-col">
        {/* ── Back button ───────────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-[13px] font-semibold text-black hover:text-[#D59D1C] mb-4 cursor-pointer transition-colors w-fit"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {/* ── Top Header Card ───────────────────────────────────────────────── */}
        <div className="bg-white rounded-none border border-slate-200 shadow-2xs mb-6 overflow-hidden">
          <div className="p-6 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Avatar & Title */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#F5D958] flex items-center justify-center text-black font-bold text-lg uppercase shrink-0 border border-[#D59D1C]">
                {initials}
              </div>
              <div className="flex flex-col">
                <h1 className="pt-serif text-[26px] sm:text-[30px] font-bold text-black leading-tight">
                  {profile.lead_name}
                </h1>
                <div className="flex items-center gap-2 mt-1 text-[13px] text-black flex-wrap">
                  {profile.lead_type === "NRI" ? (
                    <span className="border border-[#D59D1C] bg-[#F5D958]/30 text-black text-[11px] font-bold px-2 py-0.5 rounded-none leading-none">
                      NRI · {profile.country_of_residence || "NRI"}
                    </span>
                  ) : profile.lead_type === "Resident" ? (
                    <span className="border border-slate-300 bg-slate-100 text-black text-[11px] font-semibold px-2 py-0.5 rounded-none leading-none">
                      Resident
                    </span>
                  ) : profile.lead_type === "HUF" ? (
                    <span className="border border-slate-300 bg-slate-100 text-black text-[11px] font-semibold px-2 py-0.5 rounded-none leading-none">
                      HUF
                    </span>
                  ) : (
                    <span className="border border-slate-300 bg-slate-100 text-black text-[11px] font-semibold px-2 py-0.5 rounded-none leading-none">
                      {profile.lead_type}
                    </span>
                  )}
                  <span className="text-black">
                    {profile.address || profile.country_of_residence || ""}
                    {profile.occupation ? ` · ${profile.occupation}` : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Stage & Priority Dropdowns */}
            <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center">
              <select
                value={profile.priority_status === "hot" ? "Ready to invest" : profile.priority_status === "cold" ? "Docs & KYC" : "Met"}
                onChange={(e) => {
                  const val = e.target.value;
                  const mappedPriority = val === "Ready to invest" ? "hot" : val === "Docs & KYC" ? "cold" : "warm";
                  handleDirectUpdate("priority_status", mappedPriority);
                }}
                className="border border-slate-200 rounded-none px-3 py-1.5 bg-white text-[13px] font-medium text-black shadow-2xs focus:outline-none focus:border-[#E0B12D] cursor-pointer"
              >
                <option>Met</option>
                <option>Ready to invest</option>
                <option>Docs & KYC</option>
                <option>Interested</option>
              </select>

              <select
                value={profile.priority_status || "warm"}
                onChange={(e) => handleDirectUpdate("priority_status", e.target.value)}
                className="border border-slate-200 rounded-none px-3 py-1.5 bg-white text-[13px] font-medium text-black shadow-2xs focus:outline-none focus:border-[#E0B12D] cursor-pointer capitalize"
              >
                <option value="hot">Hot</option>
                <option value="warm">Warm</option>
                <option value="cold">Cold</option>
              </select>
            </div>
          </div>

          {/* Action Buttons Row */}
          <div className="px-6 pb-5 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setMsgChannel("whatsapp");
                setMsgTemplate("followup");
                setShowMsgModal(true);
              }}
              className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMsgChannel("email");
                setMsgTemplate("followup");
                setShowMsgModal(true);
              }}
              className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLogModal(true)}
              className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <NotebookText className="w-3.5 h-3.5" />
              <span>Log meeting</span>
            </button>

            <button
              type="button"
              className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Schedule</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDocumentForms(true)}
              className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Fill a form</span>
            </button>

            <button
              type="button"
              onClick={handleGeneratePrepBrief}
              disabled={briefLoading}
              className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3.5 py-1.5 rounded-none text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-60"
            >
              {briefLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#D59D1C]" />
              ) : (
                <Briefcase className="w-3.5 h-3.5 text-[#D59D1C]" />
              )}
              <span>{briefLoading ? "Generating brief..." : "Prep brief"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEditForm(true)}
              className="text-black hover:text-[#D59D1C] px-2.5 py-1.5 text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer ml-1"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6 border-t border-slate-100 flex items-center gap-6 overflow-x-auto">
            {["Overview", "Meetings & to-dos", "Documents 1/7", "Forms", "Activity"].map((tab) => {
              const label =
                tab === "Meetings & to-dos" && openTasks.length > 0
                  ? `Meetings & to-dos ${openTasks.length}`
                  : tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`py-3 text-[14px] whitespace-nowrap cursor-pointer transition-colors relative ${activeTab === tab
                      ? "text-black font-bold border-b-2 border-[#E0B12D]"
                      : "text-black/70 hover:text-black font-medium"
                    }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Overview Tab Content (Flexbox 2-Column Layout) ─────────────────── */}
        {activeTab === "Overview" && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* ══════════════════════════════════════════════════════════════
                LEFT COLUMN
            ══════════════════════════════════════════════════════════════ */}
            <div className="flex-[1.3] w-full flex flex-col gap-6">
              {/* 1. Requirements Card */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="pt-serif font-bold text-[18px] text-black">Requirements</h2>
                  <button
                    type="button"
                    onClick={() => setShowEditForm(true)}
                    className="flex items-center gap-1 text-[12px] text-black hover:text-[#D59D1C] font-semibold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="flex flex-col gap-3.5 text-[13px]">
                  {/* Goals */}
                  <div className="flex items-start justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Goals</span>
                    <div className="flex flex-wrap gap-1.5 flex-1 justify-end sm:justify-start">
                      {goals.length > 0 ? (
                        goals.map((g) => (
                          <span
                            key={g}
                            className="bg-[#F5D958]/30 border border-[#E0B12D] text-black text-[11px] font-semibold px-2.5 py-0.5 rounded-none"
                          >
                            {g}
                          </span>
                        ))
                      ) : (
                        <span className="text-black">None specified</span>
                      )}
                    </div>
                  </div>

                  {/* Lumpsum */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Lumpsum</span>
                    <span className="text-black font-semibold flex-1 text-right sm:text-left">
                      {profile.Lumpsum_available ? (profile.Lumpsum_available.startsWith("₹") ? profile.Lumpsum_available : `₹${profile.Lumpsum_available}`) : "–"}
                    </span>
                  </div>

                  {/* Monthly SIP */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Monthly SIP</span>
                    <span className="text-black font-semibold flex-1 text-right sm:text-left">
                      {profile.monthly_sip ? (profile.monthly_sip.startsWith("₹") ? profile.monthly_sip : `₹${profile.monthly_sip}`) : "–"}
                    </span>
                  </div>

                  {/* Horizon */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Horizon</span>
                    <span className="text-black font-semibold flex-1 text-right sm:text-left">
                      {profile.goal_horizon ? `${profile.goal_horizon} years` : "–"}
                    </span>
                  </div>

                  {/* Risk profile */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Risk profile</span>
                    <span className="text-black font-semibold flex-1 text-right sm:text-left">
                      {profile.risk_profile || "Moderate"}
                    </span>
                  </div>

                  {/* Interested in */}
                  <div className="flex items-start justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Interested in</span>
                    <div className="flex flex-wrap gap-1.5 flex-1 justify-end sm:justify-start">
                      {interestedList.length > 0 ? (
                        interestedList.map((item) => (
                          <span
                            key={item}
                            className="bg-[#F5D958]/30 border border-[#E0B12D] text-black text-[11px] font-semibold px-2.5 py-0.5 rounded-none"
                          >
                            {item}
                          </span>
                        ))
                      ) : (
                        <span className="text-black">None</span>
                      )}
                    </div>
                  </div>

                  {/* Current holdings */}
                  <div className="flex items-start justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Current holdings</span>
                    <span className="text-black font-semibold flex-1 text-right sm:text-left">
                      {profile.current_holdings || "Nil"}
                    </span>
                  </div>

                  {/* Notes */}
                  <div className="flex items-start justify-between">
                    <span className="text-black/80 font-medium w-32 shrink-0">Notes</span>
                    <span className="text-black font-medium flex-1 text-right sm:text-left">
                      {profile.lead_notes || "Nil"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. KYC status Card */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="pt-serif font-bold text-[18px] text-black">KYC status</h2>
                  <a
                    href="https://www.cvlkra.com"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[12px] text-black hover:text-[#D59D1C] underline font-semibold"
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Check on a KRA site</span>
                  </a>
                </div>

                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 flex flex-col">
                      <label className="text-[12px] font-semibold text-black mb-1">KRA status</label>
                      <select
                        value={profile.lead_kra_status === "Y" ? "KYC Validated" : profile.lead_kra_status === "N" ? "KYC Registered" : "Not checked yet"}
                        onChange={(e) => {
                          const val = e.target.value === "KYC Validated" ? "Y" : e.target.value === "KYC Registered" ? "N" : null;
                          handleDirectUpdate("lead_kra_status", val);
                        }}
                        className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] cursor-pointer shadow-2xs"
                      >
                        <option>KYC Validated</option>
                        <option>KYC Registered</option>
                        <option>Not checked yet</option>
                        <option>Under process</option>
                      </select>
                    </div>

                    <div className="flex-1 flex flex-col">
                      <label className="text-[12px] font-semibold text-black mb-1">Checked on</label>
                      <input
                        type="date"
                        value={profile.lead_kra_checkedOn ? toLocalDateStr(profile.lead_kra_checkedOn) : "2026-09-27"}
                        onChange={(e) => handleDirectUpdate("lead_kra_checkedOn", e.target.value)}
                        className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 flex flex-col">
                      <label className="text-[12px] font-semibold text-black mb-1">PAN–Aadhaar linked</label>
                      <select
                        value={profile.lead_panlinked === "Y" ? "Yes" : profile.lead_panlinked === "N" ? "No" : "Not applicable"}
                        onChange={(e) => {
                          const val = e.target.value === "Yes" ? "Y" : e.target.value === "No" ? "N" : null;
                          handleDirectUpdate("lead_panlinked", val);
                        }}
                        className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] cursor-pointer shadow-2xs"
                      >
                        <option>Not applicable</option>
                        <option>Yes</option>
                        <option>No</option>
                      </select>
                    </div>

                    <div className="flex-1 flex flex-col">
                      <label className="text-[12px] font-semibold text-black mb-1">Mobile & email validated</label>
                      <select
                        defaultValue="Yes"
                        className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] cursor-pointer shadow-2xs"
                      >
                        <option>Yes</option>
                        <option>No</option>
                      </select>
                    </div>
                  </div>

                  {/* Informational Box */}
                  <div className="bg-[#F3D34F]/10 border border-[#E0B12D]/40 rounded-none p-3.5 text-[12px] text-black leading-relaxed mt-1">
                    <strong className="font-bold text-black">KYC Validated.</strong> PAN, name, address, mobile and email verified by the KRA. Can invest through any intermediary without fresh KYC. NRIs are usually exempt from PAN–Aadhaar linking; mark "Not applicable" if so.
                  </div>
                </div>
              </div>

              {/* 3. Household & linked people Card */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="pt-serif font-bold text-[18px] text-black">Household & linked people</h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="flex items-center gap-1 text-[12px] text-black hover:text-[#D59D1C] font-semibold cursor-pointer"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>Link existing</span>
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-1 text-[12px] text-black hover:text-[#D59D1C] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add family member</span>
                    </button>
                  </div>
                </div>

                <div className="border border-dashed border-[#E0B12D]/60 bg-[#F3D34F]/10 rounded-none p-5 text-[12px] text-black text-center leading-normal font-medium">
                  Link spouse, parents or children to see the family together and reuse their details as nominees.
                </div>
              </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════
                RIGHT COLUMN
            ══════════════════════════════════════════════════════════════ */}
            <div className="flex-1 w-full flex flex-col gap-6">
              {/* 1. Next steps Card */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="pt-serif font-bold text-[18px] text-black">Next steps</h2>
                  <span
                    onClick={() => setActiveTab("Meetings & to-dos")}
                    className="text-[12px] text-black hover:text-[#D59D1C] font-semibold underline cursor-pointer"
                  >
                    All to-dos
                  </span>
                </div>

                <div className="border border-dashed border-[#E0B12D]/60 bg-[#F3D34F]/10 rounded-none p-3.5 text-[13px] text-black text-center mb-4 font-medium">
                  No meeting scheduled.{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("Meetings & to-dos")}
                    className="text-black font-bold underline hover:text-[#D59D1C] cursor-pointer"
                  >
                    Schedule one
                  </button>
                </div>

                {/* Todo list */}
                {tasks.length > 0 ? (
                  <div className="flex flex-col divide-y divide-slate-100 border-t border-b border-slate-100 my-4">
                    {(openTasks.length > 0 ? openTasks : tasks).slice(0, 5).map((task) => {
                      const isCompleted = task.status === "COMPLETED";
                      const dueInfo = getDueText(task.remindAt, task.status);
                      return (
                        <div key={task.id} className="py-3 flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={() => handleToggleTask(task)}
                            className="mt-0.5 w-4 h-4 rounded-none border-slate-300 accent-[#E0B12D] focus:ring-0 cursor-pointer shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`text-[13px] leading-snug break-words ${isCompleted
                                  ? "line-through text-black/40"
                                  : "text-black font-semibold"
                                }`}
                            >
                              {task.task_name || task.task}
                            </span>
                            {dueInfo && (
                              <span
                                className={`text-[11.5px] mt-0.5 text-black font-medium`}
                              >
                                {dueInfo.text}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[12px] text-black mb-4 font-medium">No open to-dos.</p>
                )}

                {/* Onboarding readiness */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between text-[12px] font-bold text-black mb-1.5">
                    <span>Onboarding readiness</span>
                    <span className="pt-serif text-[14px]">14%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-2">
                    <div className="w-[14%] bg-[#E0B12D] h-full rounded-full" />
                  </div>
                  <p className="text-[11px] text-black/80 leading-normal font-medium">
                    Missing: PAN card, Passport (first & last pages), Visa / residence permit / OCI-PIO card, Overseas address proof (≤ 3 months old) +2 more
                  </p>
                </div>
              </div>

              {/* 2. Meeting Logs Card (Powered by /partner/lead/logs, create, update, delete APIs) */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs flex flex-col gap-3">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <h2 className="pt-serif font-bold text-[18px] text-black">Meeting logs</h2>
                    <span className="text-[12px] text-black/60 font-medium">
                      {logs.length} {logs.length === 1 ? "log" : "logs"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLogModal(true)}
                    className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 px-2.5 py-1 rounded-none text-[11.5px] font-semibold text-black flex items-center gap-1 cursor-pointer shadow-2xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log meeting</span>
                  </button>
                </div>

                {logsLoading && logs.length === 0 ? (
                  <div className="py-6 text-center text-black/60 text-[13px] font-medium">
                    Loading meeting logs...
                  </div>
                ) : logs.length === 0 ? (
                  <div className="border border-dashed border-[#E0B12D]/40 bg-[#F3D34F]/10 rounded-none p-5 text-center flex flex-col items-center gap-2">
                    <p className="text-[13px] text-black font-medium">
                      No meeting notes logged yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowLogModal(true)}
                      className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black text-[12px] font-bold px-3 py-1.5 rounded-none transition-colors cursor-pointer shadow-2xs"
                    >
                      + Log first meeting
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col divide-y divide-slate-100">
                    {sortLogsByRemindAtDesc(logs).map((item, index) => {
                      const logDateStr = item.remindAt
                        ? toLocalDateStr(item.remindAt)
                        : item.createdAt
                          ? toLocalDateStr(item.createdAt)
                          : "";
                      const formattedDate = logDateStr
                        ? new Intl.DateTimeFormat("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }).format(new Date(logDateStr))
                        : "Recent";

                      return (
                        <div key={item.id} className="py-3 flex flex-col gap-2 group first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="text-[12px] text-black font-semibold">
                                {formattedDate} · {item.log_mode || "In person"}
                              </span>
                              {index === 0 && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-none leading-none bg-[#F5D958]/40 border border-[#E0B12D] text-black">
                                  Latest
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartEditLog(item)}
                                className="p-1 rounded-none hover:bg-slate-100 text-black/70 hover:text-black cursor-pointer transition-colors"
                                title="Edit log"
                              >
                                <Pen className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLog(item.id)}
                                className="p-1 rounded-none hover:bg-red-50 text-red-500 cursor-pointer transition-colors"
                                title="Delete log"
                              >
                                <Trash className="w-3.5 h-3.5 text-red-600" />
                              </button>
                            </div>
                          </div>

                          <div className="text-[13px] text-black leading-relaxed font-medium whitespace-pre-line bg-slate-50/70 p-3 rounded-none border border-slate-100">
                            {item.log}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setMsgChannel("email");
                              setMsgTemplate("recap");
                              setShowMsgModal(true);
                            }}
                            className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 px-3 py-1 rounded-none text-[11.5px] font-semibold text-black flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors w-fit"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send recap</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Contact & source Card */}
              <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
                <h2 className="pt-serif font-bold text-[18px] text-black mb-4">Contact & source</h2>

                <div className="flex flex-col gap-3.5 text-[13px]">
                  {/* Mobile */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Mobile</span>
                    <span className="text-black font-semibold flex items-center gap-1.5">
                      {profile.contact_no || "–"}
                      {profile.contact_no && (
                        <button
                          type="button"
                          onClick={() => handleCopy(profile.contact_no, "phone")}
                          className="text-black hover:text-[#D59D1C] cursor-pointer p-0.5"
                          title="Copy phone"
                        >
                          {copiedField === "phone" ? (
                            <Check className="w-3.5 h-3.5 text-black" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </span>
                  </div>

                  {/* Email */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Email</span>
                    <span className="text-black font-semibold flex items-center gap-1.5 truncate">
                      <span className="truncate">{profile.email || "–"}</span>
                      {profile.email && (
                        <button
                          type="button"
                          onClick={() => handleCopy(profile.email, "email")}
                          className="text-black hover:text-[#D59D1C] cursor-pointer p-0.5 shrink-0"
                          title="Copy email"
                        >
                          {copiedField === "email" ? (
                            <Check className="w-3.5 h-3.5 text-black" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </span>
                  </div>

                  {/* Location */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Location</span>
                    <span className="text-black font-semibold">
                      {profile.address || ""}
                      {profile.country_of_residence ? `, ${profile.country_of_residence}` : ""}
                    </span>
                  </div>

                  {/* Investor type */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Investor type</span>
                    <span className="text-black font-semibold">
                      {profile.lead_type === "NRI" ? "Non-Resident Indian" : profile.lead_type || "Resident"}
                    </span>
                  </div>

                  {/* Source */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Source</span>
                    <span className="text-black font-semibold truncate max-w-[200px]">
                      {profile.source || "Referral"}
                      {profile.source_by ? ` · ${profile.source_by}` : ""}
                    </span>
                  </div>

                  {/* Added */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Added</span>
                    <span className="text-black font-semibold">
                      {formatDate(profile.createdAt)}
                    </span>
                  </div>

                  {/* Last contact */}
                  <div className="flex items-center justify-between">
                    <span className="text-black/80 font-medium w-28 shrink-0">Last contact</span>
                    <span className="text-black font-semibold">
                      {formatRelativeTime(profile.updatedAt || profile.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Meetings & to-dos Tab Content (Flexbox 2-Column Layout) ───────── */}
        {activeTab === "Meetings & to-dos" && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* 
            ══════════════════════════════════════════════════════════════
                LEFT COLUMN: TO-DOS
            ══════════════════════════════════════════════════════════════ */}
            <div className="flex-1 w-full bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <h2 className="pt-serif font-bold text-[18px] text-black">To-dos</h2>
                  <span className="text-[13px] text-black/70 font-medium">
                    {openTasks.length} open
                  </span>
                </div>
              </div>

              {/* New to-do Form */}
              <form onSubmit={handleCreateTask} className="flex flex-col gap-3.5 mb-6 bg-[#F3D34F]/10 p-4 rounded-none border border-[#E0B12D]/30">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">Task name<span className="text-red-600">*</span></label>
                    <input
                      type="text"
                      placeholder="e.g. Task Name"
                      value={newTaskName}
                      onChange={(e) => setNewTaskName(e.target.value)}
                      className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black bg-white placeholder-slate-400 focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                      required
                    />
                  </div>
                  <div className="w-full sm:w-44 flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">Due</label>
                    <input
                      type="date"
                      value={newTaskDue}
                      onChange={(e) => setNewTaskDue(e.target.value)}
                      className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black bg-white focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">Task details / description<span className="text-red-600">*</span></label>
                    <input
                      type="text"
                      placeholder="e.g. Task Description"
                      value={newTaskDesc}
                      onChange={(e) => setNewTaskDesc(e.target.value)}
                      className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black bg-white placeholder-slate-400 focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                      required
                    />
                  </div>
                  <div className="w-full sm:w-36 flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">Who</label>
                    <select
                      value={newTaskWho}
                      onChange={(e) => setNewTaskWho(e.target.value)}
                      className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                    >
                      <option value="ME">ME</option>
                      <option value="Client/Prospect">Client/Prospect</option>
                    </select>
                  </div>
                  <div className="w-full sm:w-44 flex flex-col">
                    <label className="text-[12px] font-semibold text-black mb-1">Category</label>
                    <select
                      value={newTaskCategory}
                      onChange={(e) => setNewTaskCategory(e.target.value)}
                      className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                    >
                      <option value="BD">Business Development</option>
                      <option value="OPS">Operations</option>
                      <option value="PA">Portfolio Analysis</option>
                      <option value="OT">Others</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isSubmittingTask || !newTaskName.trim() || !newTaskDesc.trim()}
                    className="w-full sm:w-auto bg-[#E0B12D] hover:bg-[#D59D1C] text-black py-2 px-6 rounded-none text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isSubmittingTask ? "Adding..." : "Add to-do"}</span>
                  </button>
                </div>
              </form>

              {/* Tasks List */}
              {tasksLoading && tasks.length === 0 ? (
                <div className="py-8 text-center text-black text-[13px] font-medium">
                  Loading to-dos...
                </div>
              ) : tasks.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-none p-8 text-center text-black text-[13px] font-medium">
                  No to-dos yet. Add one above.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100">
                  {tasks.map((task) => {
                    const isCompleted = task.status === "COMPLETED";
                    const dueInfo = getDueText(task.remindAt, task.status);
                    return (
                      <div
                        key={task.id}
                        className="py-3.5 flex items-start justify-between gap-3 group"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={() => handleToggleTask(task)}
                            className="mt-1 w-4 h-4 rounded-none border-slate-300 accent-[#E0B12D] focus:ring-0 cursor-pointer shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[13.5px] leading-snug break-words ${isCompleted
                                    ? "line-through text-black/40"
                                    : "text-black font-semibold"
                                  }`}
                              >
                                {task.task_name || task.task}
                              </span>
                              {task.who && (
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-none leading-none bg-[#F5D958]/40 border border-[#E0B12D] text-black"
                                >
                                  {task.who}
                                </span>
                              )}
                              {task.task_category && (
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-black"
                                >
                                  {task.task_category === "OPS"
                                    ? "Operations"
                                    : task.task_category === "PA"
                                      ? "Portfolio Analysis"
                                      : task.task_category === "OT"
                                        ? "Others"
                                        : "Business Development"}
                                </span>
                              )}
                            </div>
                            {task.task && task.task !== task.task_name && (
                              <span
                                className={`text-[12.5px] mt-0.5 leading-snug break-words ${isCompleted ? "line-through text-black/40" : "text-black"
                                  }`}
                              >
                                {task.task}
                              </span>
                            )}
                            {dueInfo && (
                              <span
                                className="text-[11.5px] mt-1 font-medium text-black"
                              >
                                {dueInfo.text}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditTask(task)}
                            className="text-black hover:text-[#D59D1C] cursor-pointer p-1 transition-colors"
                            title="Edit to-do"
                          >
                            <Pen className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-black hover:text-[#D59D1C] cursor-pointer p-1 transition-colors"
                            title="Delete to-do"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ══════════════════════════════════════════════════════════════
                RIGHT COLUMN: MEETINGS
            ══════════════════════════════════════════════════════════════ */}
            <div className="flex-1 w-full bg-white rounded-none border border-slate-200 p-6 shadow-2xs flex flex-col gap-4">
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <h2 className="pt-serif font-bold text-[18px] text-black">Meetings</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-3 py-1.5 rounded-none text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Calendar className="w-3.5 h-3.5 text-black" />
                    <span>Schedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogModal(true)}
                    className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-3 py-1.5 rounded-none text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <NotebookText className="w-3.5 h-3.5" />
                    <span>Log meeting</span>
                  </button>
                </div>
              </div>

              {/* 1. Upcoming Meeting Card (Notes pending) */}
              <div className="bg-[#F3D34F]/10 border border-[#E0B12D]/40 rounded-none p-4 sm:p-5 flex flex-col">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                  <span className="pt-serif font-bold text-[14px] text-black">
                    29 Oct 2026, 8:00 pm · Video call
                  </span>
                  <span className="bg-[#F5D958] border border-[#D59D1C] text-black text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                    Notes pending
                  </span>
                </div>
                <p className="text-[13px] text-black mb-3.5 font-medium">
                  Confirm PMS shortlist; collect pending documents · Google Meet
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-2.5 py-1 rounded-none text-[12px] font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3 h-3 text-black" />
                    <span>Google Calendar</span>
                  </button>
                  <button
                    type="button"
                    className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-2.5 py-1 rounded-none text-[12px] font-semibold shadow-2xs transition-colors cursor-pointer"
                  >
                    Outlook
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMsgChannel("whatsapp");
                      setMsgTemplate("meeting");
                      setShowMsgModal(true);
                    }}
                    className="bg-white border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black px-2.5 py-1 rounded-none text-[12px] font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-3 h-3 text-black" />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogModal(true)}
                    className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-3 py-1 rounded-none text-[12px] font-bold shadow-2xs transition-colors cursor-pointer"
                  >
                    Log notes
                  </button>
                  <button
                    type="button"
                    className="text-black hover:text-[#D59D1C] text-[12px] font-semibold px-2 py-1 cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>

              {/* Dynamic Completed Meeting Cards (Powered by /partner/lead/logs, create, update, delete APIs) */}
              {logsLoading && logs.length === 0 ? (
                <div className="py-8 text-center text-black/60 text-[13px] font-medium">
                  Loading meeting logs...
                </div>
              ) : logs.length === 0 ? (
                <div className="border border-dashed border-[#E0B12D]/40 bg-[#F3D34F]/10 rounded-none p-6 text-center flex flex-col items-center gap-2">
                  <p className="text-[13px] text-black font-medium">
                    No meeting notes logged yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowLogModal(true)}
                    className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black text-[12px] font-bold px-3 py-1.5 rounded-none shadow-2xs cursor-pointer transition-colors"
                  >
                    + Log meeting
                  </button>
                </div>
              ) : (
                sortLogsByRemindAtDesc(logs).map((item) => {
                  const logDateStr = item.remindAt
                    ? toLocalDateStr(item.remindAt)
                    : item.createdAt
                      ? toLocalDateStr(item.createdAt)
                      : "";
                  const formattedDate = logDateStr
                    ? new Intl.DateTimeFormat("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(logDateStr))
                    : "Recent";

                  const lines = item.log
                    ? item.log
                      .split("\n")
                      .map((l) => l.trim())
                      .filter(Boolean)
                    : [];

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-none p-4 sm:p-5 flex flex-col shadow-2xs group"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                        <span className="pt-serif font-bold text-[14px] text-black">
                          {formattedDate} · {item.log_mode || "In person"}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="bg-[#F5D958]/40 border border-[#E0B12D] text-black text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                            Done
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStartEditLog(item)}
                            className="p-1 rounded-none hover:bg-slate-100 text-black/70 hover:text-black cursor-pointer transition-colors"
                            title="Edit log"
                          >
                            <Pen className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(item.id)}
                            className="p-1 rounded-none hover:bg-red-50 text-red-500 cursor-pointer transition-colors"
                            title="Delete log"
                          >
                            <Trash className="w-3.5 h-3.5 text-red-600" />
                          </button>
                        </div>
                      </div>

                      {lines.length > 1 ? (
                        <ul className="text-[12.5px] text-black space-y-1 font-medium mt-1">
                          {lines.map((line, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-black">•</span>
                              <span className="break-words">
                                {line.replace(/^[-*•\d.)\s]+/, "")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[12.5px] text-black font-medium mt-1 whitespace-pre-line leading-relaxed">
                          {item.log}
                        </p>
                      )}

                      <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setMsgChannel("email");
                            setMsgTemplate("recap");
                            setShowMsgModal(true);
                          }}
                          className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 px-2.5 py-1 rounded-none text-[11px] font-semibold text-black flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send recap</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Other Tabs (Placeholder for non-Overview / non-Meetings) */}
        {activeTab !== "Overview" && activeTab !== "Meetings & to-dos" && (
          <div className="bg-white rounded-none border border-slate-200 p-12 text-center text-black font-medium">
            {activeTab} content will be shown here.
          </div>
        )}
      </div>

      {/* ── Edit Modal using AddProspectClientForm ────────────────────────── */}
      {showEditForm && (
        <AddProspectClientForm
          initialData={profile}
          onClose={() => setShowEditForm(false)}
          onSuccess={() => {
            setShowEditForm(false);
            fetchLeadDetails();
          }}
        />
      )}

      {/* ── Edit Task Modal ────────────────────────────────────────── */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs poppins-sans">
          <div className="bg-white rounded-none max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <h3 className="pt-serif font-bold text-[18px] text-black">Update To-do</h3>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="text-black hover:text-[#D59D1C] p-1 cursor-pointer rounded-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTask} className="flex flex-col gap-3.5 pt-4">
              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">Task name *</label>
                <input
                  type="text"
                  placeholder="e.g. Task Name"
                  value={editForm.task_name}
                  onChange={(e) => setEditForm({ ...editForm, task_name: e.target.value })}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                  required
                />
              </div>

              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">Task details / description *</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Create New Task"
                  value={editForm.task}
                  onChange={(e) => setEditForm({ ...editForm, task: e.target.value })}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs resize-none"
                  required
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">Due date</label>
                  <input
                    type="date"
                    value={editForm.remindAt}
                    onChange={(e) => setEditForm({ ...editForm, remindAt: e.target.value })}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                    required
                  />
                </div>

                <div className="w-full sm:w-36 flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">Who</label>
                  <select
                    value={editForm.who}
                    onChange={(e) => setEditForm({ ...editForm, who: e.target.value })}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  >
                    <option value="ME">ME</option>
                    <option value="Client/Prospect">Client/Prospect</option>
                  </select>
                </div>

                <div className="w-full sm:w-44 flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">Category</label>
                  <select
                    value={editForm.task_category || "BD"}
                    onChange={(e) => setEditForm({ ...editForm, task_category: e.target.value })}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  >
                    <option value="BD">Business Development</option>
                    <option value="OPS">Operations</option>
                    <option value="PA">Portfolio Analysis</option>
                    <option value="OT">Others</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editForm.task_name.trim() || !editForm.task.trim()}
                  className="px-5 py-2 bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold rounded-none text-[13px] cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {isSavingEdit ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── Edit Log Modal ─────────────────────────────────────────────────── */}
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs poppins-sans">
          <div className="bg-white rounded-none max-w-lg w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <h3 className="pt-serif font-bold text-[18px] text-black">Edit meeting log</h3>
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="text-black hover:text-[#D59D1C] p-1 cursor-pointer rounded-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditLog} className="flex flex-col gap-3.5 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">Date</label>
                  <input
                    type="date"
                    value={editLogForm.remindAt}
                    onChange={(e) => setEditLogForm({ ...editLogForm, remindAt: e.target.value })}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                    required
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">Mode</label>
                  <select
                    value={editLogForm.log_mode}
                    onChange={(e) => setEditLogForm({ ...editLogForm, log_mode: e.target.value })}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  >
                    <option value="IN PERSON">In person</option>
                    <option value="VIDEO CALL">Video call</option>
                    <option value="PHONE">Phone</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">Meeting notes</label>
                <textarea
                  rows={4}
                  value={editLogForm.log}
                  onChange={(e) => setEditLogForm({ ...editLogForm, log: e.target.value })}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs resize-y"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditLog || !editLogForm.log.trim()}
                  className="px-5 py-2 bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold rounded-none text-[13px] cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  {isSavingEditLog ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── WhatsApp & Email Modal ────────────────────────────────────────── */}
      <WhatAppEmailForm
        isOpen={showMsgModal}
        onClose={() => setShowMsgModal(false)}
        lead={profile}
        initialChannel={msgChannel}
        initialTemplate={msgTemplate}
      />

      {/* ── Log Meeting Notes Modal ────────────────────────────────────────── */}
      <AddLogMeeting
        isOpen={showLogModal}
        onClose={() => setShowLogModal(false)}
        lead={profile}
        leadId={currentLeadId}
        partnerId={partnerId}
        leadName={profile?.lead_name}
        onSuccess={() => {
          const p = profile?.partner_id || partnerId || 1;
          const l = profile?.id || currentLeadId;
          fetchLogs(p, l);
          fetchTasks(p, l);
        }}
      />

      {/* ── Prep Brief Modal ──────────────────────────────────────────────── */}
      <MeetingBrief
        isOpen={showBriefModal}
        onClose={() => setShowBriefModal(false)}
        profile={profile}
        partnerId={profile?.partner_id || partnerId || 1}
        leadId={profile?.id || currentLeadId}
        logs={logs}
        tasks={tasks}
        briefData={briefData}
        briefLoading={briefLoading}
        briefError={briefError}
        onRegenerate={handleGeneratePrepBrief}
        onOpenLogNotes={() => setShowLogModal(true)}
      />
    </div>
  );
};
