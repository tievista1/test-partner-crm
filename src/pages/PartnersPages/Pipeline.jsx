import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  User,
  MapPin,
  RefreshCw,
  Search,
  Filter,
  Trash2,
  X,
} from "lucide-react";
import { API } from "../../../api/api";
import { ProspectClientProfile } from "./ProspectClientProfile";

// Safe local date helper (YYYY-MM-DD)
const toLocalDateStr = (d) => {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Relative date / contact info formatter
const formatRelativeTime = (dateStr) => {
  if (!dateStr) return "Recently";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours <= 1) return "Just now";
    return `Today`;
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `Contact ${diffDays} days ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `Contact ${diffMonths} ${diffMonths === 1 ? "month" : "months"} ago`;
};

// Due info formatter
const getDueBadge = (remindAt, status) => {
  if (String(status || "").toUpperCase() === "COMPLETED") {
    return { text: "Done", color: "text-emerald-700 bg-emerald-50 border-emerald-200" };
  }
  if (!remindAt) return null;
  const target = new Date(remindAt);
  if (isNaN(target.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetMidnight = new Date(target);
  targetMidnight.setHours(0, 0, 0, 0);

  const diffDays = Math.round((targetMidnight - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      text: `Overdue ${Math.abs(diffDays)}d`,
      color: "text-red-700 bg-red-50 border-red-200",
    };
  }
  if (diffDays === 0) {
    return { text: "Due today", color: "text-amber-800 bg-amber-50 border-amber-300" };
  }
  if (diffDays === 1) {
    return { text: "Due tomorrow", color: "text-amber-800 bg-amber-50 border-amber-200" };
  }
  return {
    text: `Due in ${diffDays}d`,
    color: "text-slate-700 bg-slate-50 border-slate-200",
  };
};

// Currency / financial text helper
const formatFinancials = (lumpsum, sip) => {
  const parts = [];
  if (lumpsum && String(lumpsum).trim() !== "" && lumpsum !== "0") {
    const val = String(lumpsum).trim();
    parts.push(val.startsWith("₹") ? `${val} lumpsum` : `₹${val} lumpsum`);
  }
  if (sip && String(sip).trim() !== "" && sip !== "0") {
    const val = String(sip).trim();
    parts.push(val.startsWith("₹") ? `${val}/mo SIP` : `₹${val}/mo SIP`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
};

// The 4 Pipeline Stages requested by user
const PIPELINE_STAGES = [
  {
    key: "BD",
    dbValue: "BD",
    title: "Business Development",
    description: "Business development & initial discovery",
    color: "#E0B12D",
  },
  {
    key: "OPS",
    dbValue: "OPS",
    title: "Operation",
    description: "Documentation, KYC & account ops",
    color: "#D59D1C",
  },
  {
    key: "PA",
    dbValue: "PA",
    title: "Portfolio Analysis",
    description: "Asset review, allocation & proposals",
    color: "#F3D34F",
  },
  {
    key: "OT",
    dbValue: "OT",
    title: "Others",
    description: "Miscellaneous client follow-ups",
    color: "#94a3b8",
  },
];

const getTaskKey = (task) =>
  task._source === "partner_task"
    ? `partner-${task.id}`
    : `lead-${task.task_id || task.id}`;

const Pipeline = () => {
  const [partnerId, setPartnerId] = useState(1);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [editForm, setEditForm] = useState({
    task_name: "",
    task: "",
    task_category: "BD",
    priority: "NORMAL",
    remindAt: "",
    status: "PENDING",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingTask, setDeletingTask] = useState(false);
  const [editError, setEditError] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);

  // New Task Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [leadsList, setLeadsList] = useState([]);
  const [newTargetLeadId, setNewTargetLeadId] = useState("");
  const [newTaskCategory, setNewTaskCategory] = useState("BD");
  const [newTaskWho, setNewTaskWho] = useState("ME");
  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskDue, setNewTaskDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateStr(d);
  });
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);

  // Initialize Partner ID from JWT Token
  useEffect(() => {
    const token = localStorage.getItem("token");
    let pId = 1;
    if (token) {
      try {
        const payloadBase64 = token.split(".")[1];
        const decoded = JSON.parse(
          atob(payloadBase64.replace(/-/g, "+").replace(/_/g, "/"))
        );
        pId = Number(decoded?.partnerId || decoded?.id || 1);
      } catch (e) {
        console.error("Token decoding error:", e);
      }
    }
    setPartnerId(pId);
    fetchTasksByCategories(pId);
    fetchLeads(pId);
  }, []);

  // ── Fetch Pipeline Tasks (Lead Tasks + Personal Partner Tasks) ───────────
  // Uses:
  // - router.post("/partner/lead/task/categories", ...)
  // - router.post("/partner/tasks", getAllTasksByPartnerIdController)
  const fetchTasksByCategories = async (pId = partnerId) => {
    try {
      setLoading(true);
      setErrorMsg("");
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      const [leadTasksRes, partnerTasksRes] = await Promise.allSettled([
        axios.post(
          `${API}/partner/lead/task/categories`,
          { partner_id: Number(pId) },
          headers
        ),
        axios.post(
          `${API}/partner/tasks`,
          { partner_id: Number(pId) },
          headers
        ),
      ]);

      const combined = [];

      if (
        leadTasksRes.status === "fulfilled" &&
        Array.isArray(leadTasksRes.value.data)
      ) {
        combined.push(
          ...leadTasksRes.value.data.map((t) => ({ ...t, _source: "lead_task" }))
        );
      } else if (leadTasksRes.status === "rejected") {
        console.error("Failed to fetch pipeline tasks by categories:", leadTasksRes.reason);
        try {
          const fallbackRes = await axios.post(
            `${API}/partner/leads/tasks`,
            { id: Number(pId), partner_id: Number(pId) },
            headers
          );
          if (Array.isArray(fallbackRes.data)) {
            combined.push(
              ...fallbackRes.data.map((t) => ({ ...t, _source: "lead_task" }))
            );
          }
        } catch (fallbackErr) {
          console.error("Fallback /partner/leads/tasks failed:", fallbackErr);
        }
      }

      if (
        partnerTasksRes.status === "fulfilled" &&
        Array.isArray(partnerTasksRes.value.data)
      ) {
        combined.push(
          ...partnerTasksRes.value.data.map((t) => ({
            ...t,
            _source: "partner_task",
          }))
        );
      }

      setTasks(combined);
    } catch (err) {
      console.error("Failed to fetch pipeline tasks:", err);
      setErrorMsg("Failed to load pipeline tasks. Please try again.");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  // ── Open Edit Task Modal (fetches fresh partner task via /partner/task) ──
  const handleOpenEditModal = async (task) => {
    setEditingTask(task);
    setEditError("");
    setEditForm({
      task_name: task.task_name || "",
      task: task.task || task.task_name || "",
      task_category: task.task_category || "BD",
      priority: task.priority || "NORMAL",
      remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
      status: String(task.status || "PENDING").toUpperCase(),
    });

    if (task._source === "partner_task" && task.id) {
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
        const res = await axios.post(
          `${API}/partner/task`,
          {
            id: Number(task.id),
            partner_id: Number(task.partner_id || partnerId),
          },
          headers
        );
        if (Array.isArray(res.data) && res.data[0]) {
          const fresh = { ...res.data[0], _source: "partner_task" };
          setEditingTask(fresh);
          setEditForm({
            task_name: fresh.task_name || "",
            task: fresh.task || fresh.task_name || "",
            task_category: fresh.task_category || "BD",
            priority: fresh.priority || "NORMAL",
            remindAt: toLocalDateStr(fresh.remindAt) || toLocalDateStr(new Date()),
            status: String(fresh.status || "PENDING").toUpperCase(),
          });
        }
      } catch (err) {
        console.error("Failed to fetch partner task details:", err);
      }
    }
  };

  // ── Save Edited Task (/partner/task/update or /partner/lead/task/update) ──
  const handleSaveEditTask = async (e) => {
    e.preventDefault();
    if (!editingTask) return;

    const trimmedTitle = editForm.task_name.trim();
    const trimmedDesc = editForm.task.trim() || trimmedTitle;
    if (!trimmedTitle) {
      setEditError("Task Title is required.");
      return;
    }

    setSavingEdit(true);
    setEditError("");
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const remindDate = editForm.remindAt || toLocalDateStr(new Date());

      if (editingTask._source === "partner_task") {
        await axios.post(
          `${API}/partner/task/update`,
          {
            id: Number(editingTask.id),
            partner_id: Number(editingTask.partner_id || partnerId),
            task_name: trimmedTitle,
            task: trimmedDesc,
            status: editForm.status,
            remindAt: remindDate,
            task_category: editForm.task_category,
          },
          headers
        );
      } else {
        await axios.post(
          `${API}/partner/lead/task/update`,
          {
            task_id: Number(editingTask.task_id || editingTask.id),
            partner_id: Number(editingTask.partner_id || partnerId),
            lead_id: Number(editingTask.lead_id),
            who: editingTask.who || "ME",
            task_category: editForm.task_category,
            task_name: trimmedTitle,
            task: trimmedDesc,
            status: editForm.status,
            remindAt: remindDate,
          },
          headers
        );
      }

      setEditingTask(null);
      await fetchTasksByCategories(partnerId);
    } catch (err) {
      setEditError(err?.response?.data?.message || "Failed to update task.");
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Delete Task (/partner/task/delete or /partner/lead/task/delete) ───────
  const handleDeleteEditTask = async () => {
    if (!editingTask) return;

    setDeletingTask(true);
    setEditError("");
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      if (editingTask._source === "partner_task") {
        await axios.post(
          `${API}/partner/task/delete`,
          {
            id: Number(editingTask.id),
            partner_id: Number(editingTask.partner_id || partnerId),
          },
          headers
        );
      } else {
        await axios.post(
          `${API}/partner/lead/task/delete`,
          {
            task_id: Number(editingTask.task_id || editingTask.id),
            partner_id: Number(editingTask.partner_id || partnerId),
            lead_id: Number(editingTask.lead_id),
          },
          headers
        );
      }

      setEditingTask(null);
      await fetchTasksByCategories(partnerId);
    } catch (err) {
      setEditError(err?.response?.data?.message || "Failed to delete task.");
    } finally {
      setDeletingTask(false);
    }
  };

  // Fetch leads for the add-task dropdown
  const fetchLeads = async (pId = partnerId) => {
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const [prospectsRes, clientsRes] = await Promise.allSettled([
        axios.post(`${API}/partner/leads/prospects`, { partner_id: Number(pId) }, headers),
        axios.post(`${API}/partner/leads/clients`, { partner_id: Number(pId) }, headers),
      ]);

      const combined = [];
      if (prospectsRes.status === "fulfilled" && Array.isArray(prospectsRes.value.data)) {
        combined.push(...prospectsRes.value.data);
      }
      if (clientsRes.status === "fulfilled" && Array.isArray(clientsRes.value.data)) {
        combined.push(...clientsRes.value.data);
      }
      setLeadsList(combined);
      if (combined.length > 0 && !newTargetLeadId) {
        setNewTargetLeadId(String(combined[0].id));
      }
    } catch (err) {
      console.error("Failed to fetch leads for pipeline:", err);
    }
  };

  // ── Update Task Category via Update API ──────────────────────────────────
  const handleUpdateTaskCategory = async (task, targetCategory) => {
    const taskKey = getTaskKey(task);
    const targetTaskId = Number(task.task_id || task.id);
    const targetLeadId = Number(task.lead_id);
    const oldCategory = task.task_category || "BD";

    if (oldCategory === targetCategory) return;

    // 1. Instant optimistic update in local state
    setTasks((prev) =>
      prev.map((t) =>
        getTaskKey(t) === taskKey
          ? { ...t, task_category: targetCategory }
          : t
      )
    );

    setUpdatingTaskId(taskKey);

    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      if (task._source === "partner_task") {
        await axios.post(
          `${API}/partner/task/update`,
          {
            id: targetTaskId,
            partner_id: Number(task.partner_id || partnerId),
            task_name: task.task_name || task.task,
            task: task.task || task.task_name,
            status: task.status || "PENDING",
            remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
            task_category: targetCategory,
          },
          headers
        );
      } else {
        const payload = {
          task_id: targetTaskId,
          lead_id: targetLeadId,
          partner_id: Number(task.partner_id || partnerId),
          who: task.who || "ME",
          task_category: targetCategory,
          task_name: task.task_name || task.task,
          task: task.task || task.task_name,
          status: task.status || "PENDING",
          remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
        };

        await axios.post(`${API}/partner/lead/task/update`, payload, headers);
      }
    } catch (err) {
      console.error("Failed to update task category:", err);
      // Revert optimistic update on failure
      setTasks((prev) =>
        prev.map((t) =>
          getTaskKey(t) === taskKey
            ? { ...t, task_category: oldCategory }
            : t
        )
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  // ── Create New Task from Pipeline Modal ──────────────────────────────────
  const handleCreateTask = async (e) => {
    if (e) e.preventDefault();
    if (!newTaskName.trim()) return;

    try {
      setIsSubmittingTask(true);
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

      if (newTargetLeadId) {
        const payload = {
          partner_id: Number(partnerId),
          lead_id: Number(newTargetLeadId),
          task_name: newTaskName.trim(),
          task: newTaskDesc.trim() || newTaskName.trim(),
          who: newTaskWho || "ME",
          task_category: newTaskCategory || "BD",
          status: "PENDING",
          remindAt: toLocalDateStr(newTaskDue) || toLocalDateStr(new Date()),
        };

        await axios.post(`${API}/partner/lead/task/create`, payload, headers);
      } else {
        const payload = {
          partner_id: Number(partnerId),
          task_name: newTaskName.trim(),
          task: newTaskDesc.trim() || newTaskName.trim(),
          task_category: newTaskCategory || "BD",
          remindAt: toLocalDateStr(newTaskDue) || toLocalDateStr(new Date()),
        };

        await axios.post(`${API}/partner/task/create`, payload, headers);
      }

      setNewTaskName("");
      setNewTaskDesc("");
      setShowAddModal(false);
      await fetchTasksByCategories(partnerId);
    } catch (err) {
      console.error("Failed to create task in pipeline:", err);
    } finally {
      setIsSubmittingTask(false);
    }
  };

  // ── Drag & Drop Handlers ────────────────────────────────────────────────
  const handleDragStart = (e, task) => {
    const taskKey = getTaskKey(task);
    setDraggedTaskId(taskKey);
    e.dataTransfer.setData("text/plain", taskKey);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e, stageKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stageKey) {
      setDragOverStage(stageKey);
    }
  };

  const handleDragLeave = (e, stageKey) => {
    if (dragOverStage === stageKey) {
      setDragOverStage(null);
    }
  };

  const handleDrop = (e, targetCategory) => {
    e.preventDefault();
    setDragOverStage(null);
    const taskKeyStr = e.dataTransfer.getData("text/plain") || draggedTaskId;
    if (!taskKeyStr) return;

    const task = tasks.find((t) => getTaskKey(t) === String(taskKeyStr));
    if (task && task.task_category !== targetCategory) {
      handleUpdateTaskCategory(task, targetCategory);
    }
    setDraggedTaskId(null);
  };

  // ── Filter and Group Tasks by Category ──────────────────────────────────
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      // Completed filter
      const isCompleted = String(t.status || "").toUpperCase() === "COMPLETED";
      if (!showCompleted && isCompleted) return false;

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const leadMatch = (t.lead_name || "").toLowerCase().includes(query);
        const taskNameMatch = (t.task_name || "").toLowerCase().includes(query);
        const taskDescMatch = (t.task || "").toLowerCase().includes(query);
        const cityMatch = (t.address || t.country_of_residence || "")
          .toLowerCase()
          .includes(query);
        return leadMatch || taskNameMatch || taskDescMatch || cityMatch;
      }
      return true;
    });
  }, [tasks, showCompleted, searchQuery]);

  // Group into columns
  const tasksByStage = useMemo(() => {
    const grouped = { BD: [], OPS: [], PA: [], OT: [] };
    filteredTasks.forEach((t) => {
      const cat = t.task_category || "BD";
      if (grouped[cat]) {
        grouped[cat].push(t);
      } else {
        grouped.OT.push(t);
      }
    });
    return grouped;
  }, [filteredTasks]);

  // Total summary statistics
  const stats = useMemo(() => {
    const totalActive = tasks.filter(
      (t) => String(t.status || "").toUpperCase() !== "COMPLETED"
    ).length;
    const totalCompleted = tasks.filter(
      (t) => String(t.status || "").toUpperCase() === "COMPLETED"
    ).length;

    // Unique leads with tasks
    const uniqueLeadIds = new Set(tasks.map((t) => t.lead_id).filter(Boolean));

    return {
      totalActive,
      totalCompleted,
      uniqueLeads: uniqueLeadIds.size,
    };
  }, [tasks]);

  // ── Render Profile Drill-down View ──────────────────────────────────────
  if (selectedLeadId) {
    return (
      <div className="min-h-screen bg-[#f8fafc] text-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <button
            type="button"
            onClick={() => {
              setSelectedLeadId(null);
              fetchTasksByCategories(partnerId);
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-black hover:text-[#D59D1C] transition-colors cursor-pointer"
          >
            ← Back to Pipeline
          </button>
        </div>
        <ProspectClientProfile
          prospectId={selectedLeadId}
          onBack={() => {
            setSelectedLeadId(null);
            fetchTasksByCategories(partnerId);
          }}
        />
      </div>
    );
  }

  // ── Main Pipeline Board UI ──────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#f8fafc] text-black flex flex-col">
      {/* ── Subheader / Page Top Bar ────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Left: Titles & Subtitle */}
            <div className="flex flex-col">
              <span className="text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-1">
                PIPELINE
              </span>
              <h1 className="pt-serif text-[26px] sm:text-[30px] font-bold text-black leading-tight tracking-tight">
                {stats.totalActive} active pipeline tasks
              </h1>
              <p className="text-[13px] text-slate-600 mt-1">
                Classified by stage. Drag a card to move it, or change its stage below the card.
              </p>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Search bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter tasks or leads..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-[12.5px] rounded-none border border-slate-200 bg-white text-black placeholder-slate-400 focus:outline-none focus:border-[#E0B12D] w-48 sm:w-56 shadow-2xs"
                />
              </div>

              {/* Show completed toggle */}
              <button
                type="button"
                onClick={() => setShowCompleted((prev) => !prev)}
                className={`px-3 py-1.5 rounded-none border text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${showCompleted
                    ? "bg-[#F3D34F]/20 border-[#D59D1C] text-black"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {showCompleted
                    ? `Hide completed (${stats.totalCompleted})`
                    : `Show completed (${stats.totalCompleted})`}
                </span>
              </button>

              {/* Refresh */}
              <button
                type="button"
                onClick={() => fetchTasksByCategories(partnerId)}
                title="Refresh Pipeline"
                className="p-2 rounded-none border border-slate-200 bg-white hover:bg-slate-50 text-black transition-colors cursor-pointer shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#D59D1C]" : ""}`} />
              </button>

              {/* Add Task Button */}
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-4 py-1.5 rounded-none text-[13px] font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add to-do</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Kanban Columns Container ───────────────────────────────── */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        {loading && tasks.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-[#D59D1C] mb-3" />
            <span className="text-[14px] text-black font-medium">Loading pipeline...</span>
          </div>
        ) : errorMsg && tasks.length === 0 ? (
          <div className="bg-red-50 border border-red-200 rounded-none p-6 text-center max-w-md mx-auto">
            <p className="text-red-700 text-[13px] font-medium mb-3">{errorMsg}</p>
            <button
              onClick={() => fetchTasksByCategories(partnerId)}
              className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black px-4 py-1.5 rounded-none text-[12px] font-bold shadow-2xs"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
            {PIPELINE_STAGES.map((stage) => {
              const stageTasks = tasksByStage[stage.dbValue] || [];
              const isOver = dragOverStage === stage.dbValue;

              return (
                <div
                  key={stage.key}
                  onDragOver={(e) => handleDragOver(e, stage.dbValue)}
                  onDragLeave={(e) => handleDragLeave(e, stage.dbValue)}
                  onDrop={(e) => handleDrop(e, stage.dbValue)}
                  className={`flex flex-col rounded-none transition-all duration-150 ${isOver
                      ? "bg-[#F3D34F]/15 ring-2 ring-[#E0B12D] shadow-sm"
                      : "bg-transparent"
                    }`}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between px-1 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: stage.color }}
                      />
                      <h2 className="pt-serif font-bold text-[16px] text-black">
                        {stage.title}
                      </h2>
                    </div>
                    <span className="text-[12px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                      {stageTasks.length}
                    </span>
                  </div>

                  {/* Cards Container */}
                  <div className="flex flex-col gap-3 min-h-[400px]">
                    {stageTasks.length === 0 ? (
                      <div
                        className={`border border-dashed rounded-none p-6 text-center flex flex-col items-center justify-center transition-colors ${isOver
                            ? "border-[#E0B12D] bg-[#F3D34F]/20 text-black"
                            : "border-slate-200 bg-white/60 text-slate-400"
                          }`}
                      >
                        <span className="text-[12px] font-medium">
                          {isOver ? `Drop to move to ${stage.title}` : `No ${stage.title} tasks`}
                        </span>
                        <span className="text-[11px] text-slate-400 mt-1">
                          Drag tasks here or change dropdown
                        </span>
                      </div>
                    ) : (
                      stageTasks.map((task) => {
                        const taskKey = getTaskKey(task);
                        const isPersonalTask = task._source === "partner_task";
                        const isCompleted =
                          String(task.status || "").toUpperCase() === "COMPLETED";
                        const dueBadge = getDueBadge(task.remindAt, task.status);
                        const financialText = formatFinancials(
                          task.Lumpsum_available,
                          task.monthly_sip
                        );
                        const isUpdating = updatingTaskId === taskKey;

                        return (
                          <div
                            key={taskKey}
                            draggable={true}
                            onDragStart={(e) => handleDragStart(e, task)}
                            onClick={() => handleOpenEditModal(task)}
                            className={`bg-white border border-slate-200 rounded-none p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer active:cursor-grabbing group relative ${isCompleted ? "opacity-70 bg-slate-50/70" : ""
                              } ${isUpdating ? "ring-2 ring-[#E0B12D] animate-pulse" : ""}`}
                          >
                            {/* Card Top: Lead / Task Title + Status Dot */}
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (!isPersonalTask && task.lead_id) {
                                      e.stopPropagation();
                                      setSelectedLeadId(task.lead_id);
                                    }
                                  }}
                                  className="pt-serif font-bold text-[14.5px] text-black hover:text-[#D59D1C] truncate text-left transition-colors cursor-pointer"
                                  title={
                                    isPersonalTask
                                      ? `Edit ${task.task_name || "task"}`
                                      : `Open ${task.lead_name || "client"} profile`
                                  }
                                >
                                  {isPersonalTask
                                    ? task.task_name || "Personal Task"
                                    : task.lead_name || "Client / Prospect"}
                                </button>
                              </div>

                              {/* Who / Personal Badge */}
                              {isPersonalTask ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-slate-700 shrink-0">
                                  Personal
                                </span>
                              ) : (
                                task.who && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-[#F5D958]/40 border border-[#E0B12D] text-black shrink-0">
                                    {task.who}
                                  </span>
                                )
                              )}
                            </div>

                            {/* Card Tag Row: Resident status / Type + City */}
                            <div className="flex items-center gap-2 flex-wrap mb-2 text-[11px]">
                              {task.lead_type && (
                                <span className="border border-[#E0B12D] bg-[#F5D958]/25 text-black font-bold px-2 py-0.5 rounded-full">
                                  {task.lead_type}
                                </span>
                              )}
                              {(task.address || task.country_of_residence) && (
                                <span className="text-slate-500 font-medium">
                                  {task.address || task.country_of_residence}
                                </span>
                              )}
                            </div>

                            {/* Financial Details (Lumpsum & SIP) */}
                            {financialText && (
                              <div className="text-[12.5px] font-semibold text-black mb-2">
                                {financialText}
                              </div>
                            )}

                            {/* Task Content / Description */}
                            <div className="mb-3 text-[12.5px] text-slate-800 leading-snug">
                              <span className="font-semibold text-black">
                                To-do:{" "}
                              </span>
                              <span
                                className={isCompleted ? "line-through text-slate-400" : ""}
                              >
                                {task.task_name || task.task}
                              </span>
                            </div>

                            {/* Due Date Indicator */}
                            {dueBadge && (
                              <div className="mb-3">
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-none border ${dueBadge.color}`}
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>{dueBadge.text}</span>
                                </span>
                              </div>
                            )}

                            {/* Card Footer: Category Selector Dropdown & Relative Time */}
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                              {/* Stage / Category Dropdown */}
                              <div
                                className="relative"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <select
                                  value={task.task_category || "BD"}
                                  onChange={(e) =>
                                    handleUpdateTaskCategory(task, e.target.value)
                                  }
                                  className="border border-slate-200 rounded-none px-2 py-1 text-[11.5px] font-semibold text-black bg-white hover:border-[#E0B12D] focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer transition-colors"
                                  title="Change stage"
                                >
                                  <option value="BD">Business Development</option>
                                  <option value="OPS">Operation</option>
                                  <option value="PA">Portfolio Analysis</option>
                                  <option value="OT">Others</option>
                                </select>
                              </div>

                              {/* Relative contact time */}
                              <span className="text-[11px] text-slate-400 font-medium truncate">
                                {formatRelativeTime(
                                  task.lead_updatedAt ||
                                  task.task_updatedAt ||
                                  task.task_createdAt
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Add To-Do Modal ─────────────────────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-lg w-full p-6 text-black animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="pt-serif font-bold text-[18px] text-black">
                Add Pipeline To-do
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-black transition-colors cursor-pointer text-[18px] leading-none"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="flex flex-col gap-3.5 pt-4">
              {/* Select Lead */}
              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">
                  Prospect / Client (leave empty for personal task)
                </label>
                <select
                  value={newTargetLeadId}
                  onChange={(e) => setNewTargetLeadId(e.target.value)}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                >
                  <option value="">Personal task (No client)</option>
                  {leadsList.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.lead_name} {lead.lead_type ? `(${lead.lead_type})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stage Category & Who Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">
                    Pipeline Stage <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value)}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  >
                    <option value="BD">Business Development</option>
                    <option value="OPS">Operation</option>
                    <option value="PA">Portfolio Analysis</option>
                    <option value="OT">Others</option>
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">
                    Who
                  </label>
                  <select
                    value={newTaskWho}
                    onChange={(e) => setNewTaskWho(e.target.value)}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  >
                    <option value="ME">ME</option>
                    <option value="Client/Prospect">Client/Prospect</option>
                  </select>
                </div>
              </div>

              {/* Task Name */}
              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">
                  Task name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ask for PAN to check KYC status"
                  value={newTaskName}
                  onChange={(e) => setNewTaskName(e.target.value)}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                  required
                />
              </div>

              {/* Description */}
              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Notes or instructions regarding this task"
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs resize-none"
                />
              </div>

              {/* Due Date */}
              <div className="flex flex-col">
                <label className="text-[12px] font-semibold text-black mb-1">
                  Due date <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                  required
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingTask || !newTaskName.trim()}
                  className="px-5 py-2 bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold rounded-none text-[13px] cursor-pointer shadow-2xs disabled:opacity-50 transition-colors"
                >
                  {isSubmittingTask ? "Adding..." : "Add to pipeline"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Task Modal (Matches img1) ───────────────────────────────── */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-lg w-full p-6 text-black">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  EDIT TASK
                </p>
                <h3 className="pt-serif font-bold text-[22px] text-slate-900 mt-0.5 leading-snug">
                  {editForm.task_name || editingTask.task_name || "Edit Task"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="p-1.5 rounded-none text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="mt-4 rounded-none border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEditTask} className="mt-5 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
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
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                  required
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editForm.task}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, task: e.target.value }))
                  }
                  className="w-full rounded-none border border-slate-200 px-3.5 py-2.5 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#E0B12D] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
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
                    className="w-full rounded-none border border-[#E0B12D] px-3 py-2 text-[13px] text-slate-900 bg-white focus:outline-none focus:border-[#D59D1C] cursor-pointer"
                  >
                    <option value="BD">Business Development</option>
                    <option value="OPS">Operations</option>
                    <option value="PA">Portfolio Analysis</option>
                    <option value="OT">Others</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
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
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-[13px] text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D] cursor-pointer"
                  >
                    <option value="HIGH">High</option>
                    <option value="NORMAL">Normal</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
                    Due Date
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
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-[13px] text-slate-900 focus:outline-none focus:border-[#E0B12D] cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-800 mb-1.5">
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
                  className="w-full rounded-none border border-slate-200 px-3 py-2.5 text-[13px] text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D] cursor-pointer"
                >
                  <option value="PENDING">Pending</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={savingEdit || deletingTask}
                  onClick={handleDeleteEditTask}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none border border-rose-200 bg-rose-50/40 text-[13px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingTask ? "Deleting..." : "Delete"}</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingTask(null)}
                    className="px-4 py-2 rounded-none border border-slate-200 text-[13px] font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit || deletingTask}
                    className="px-5 py-2 rounded-none bg-[#E0B12D] hover:bg-[#D59D1C] text-[13px] font-bold text-black cursor-pointer disabled:opacity-60"
                  >
                    {savingEdit ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Pipeline;
