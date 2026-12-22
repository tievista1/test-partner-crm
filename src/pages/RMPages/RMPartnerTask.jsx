import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { Plus, X, Trash2, AlertCircle, Clock } from "lucide-react";
import { API } from "../../../api/api.js";
import { useAuth } from "../../customHooks/useAuth.js";
import RMAddTasks from "../../components/RMComponents/RMAddTasks.jsx";
import RMPartnerProfile from "./RMPartnerProfile.jsx";

const WORK_CATEGORIES = [
  { key: "PAQ", label: "Partner acquisition" },
  { key: "CSP", label: "Client support" },
  { key: "PA", label: "Portfolio analysis" },
  { key: "OPS", label: "Operations" },
  { key: "PAMC", label: "Product & AMC" },
  { key: "DLS", label: "Deals" },
  { key: "OT", label: "Other" },
];

const PRIORITY_OPTIONS = [
  { value: "HIGH", label: "High" },
  { value: "NORMAL", label: "Normal" },
  { value: "LOW", label: "Low" },
];

const toDateInput = (value) => {
  if (!value) return "";
  const str = String(value).trim();
  return str.length >= 10 ? str.slice(0, 10) : "";
};

const formatRelativeTime = (dateStr) => {
  if (!dateStr) return "Recently";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours <= 1) return "Just now";
    return "Today";
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays} days ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths} ${diffMonths === 1 ? "month" : "months"} ago`;
};

const getDueBadge = (remindAt) => {
  const dateStr = toDateInput(remindAt);
  if (!dateStr) return null;

  const [y, m, d] = dateStr.split("-").map(Number);
  const dueDate = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((dueDate - today) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return {
      text: "Due today",
      style: "bg-[#FEF6DB] text-[#8E6607] border border-[#EFE0AE]",
    };
  }
  if (diffDays === 1) {
    return {
      text: "Due tomorrow",
      style: "bg-amber-50 text-amber-800 border border-amber-300",
    };
  }
  if (diffDays < 0) {
    return {
      text: `Overdue ${Math.abs(diffDays)}d`,
      style: "bg-rose-50 text-rose-700 border border-rose-200",
    };
  }

  const formatted = dueDate.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  return {
    text: formatted,
    style: "bg-slate-100 text-slate-700 border border-slate-200/80",
  };
};

const tagTasks = (rows, source) =>
  (Array.isArray(rows) ? rows : []).map((row) => ({ ...row, _source: source }));

const RMPartnerTask = () => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");

  const [tasks, setTasks] = useState([]);
  const [partners, setPartners] = useState([]);
  const [clientsByPartner, setClientsByPartner] = useState({});
  const [loading, setLoading] = useState(() => Boolean(authToken));
  const [error, setError] = useState("");

  // Filters and board view state
  const [viewMode, setViewMode] = useState("work"); // 'work' | 'partner'
  const [selectedPartnerId, setSelectedPartnerId] = useState("all");
  const [selectedClientId, setSelectedClientId] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [partnerRequestsOnly, setPartnerRequestsOnly] = useState(false);
  const [showDone, setShowDone] = useState(false);

  // Add Task modal (RMAddTasks)
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Selected partner profile view
  const [selectedProfilePartner, setSelectedProfilePartner] = useState(null);

  // Edit Task modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");
  const [editForm, setEditForm] = useState({
    task_name: "",
    task: "",
    task_category: "PAQ",
    priority: "NORMAL",
    status: "PENDING",
    remindAt: "",
  });

  // Drag & drop state
  const [draggedTaskKey, setDraggedTaskKey] = useState(null);
  const [dragOverCategory, setDragOverCategory] = useState(null);
  const [updatingTaskKey, setUpdatingTaskKey] = useState(null);

  const getTaskKey = (taskItem) => `${taskItem._source}-${taskItem.id}`;

  const getUserId = () => {
    if (!authToken) return null;
    try {
      const decoded = user || jwtDecode(authToken);
      return decoded?.userId ?? decoded?.id ?? null;
    } catch {
      return null;
    }
  };

  const getHeaders = () => ({
    headers: { Authorization: `Bearer ${authToken}` },
  });

  // Load shared clients for a partner using /rm/partner/task/clients
  const loadClientsForPartner = async (partnerId) => {
    if (!partnerId || !authToken) return [];
    const userId = getUserId();
    try {
      const res = await axios.post(
        `${API}/rm/partner/task/clients`,
        {
          partner_id: Number(partnerId),
          ...(userId ? { user_id: userId } : {}),
        },
        getHeaders()
      );
      const list = Array.isArray(res.data) ? res.data : [];
      setClientsByPartner((prev) => ({ ...prev, [partnerId]: list }));
      return list;
    } catch (err) {
      if (err?.response?.status === 404) {
        setClientsByPartner((prev) => ({ ...prev, [partnerId]: [] }));
      }
      return [];
    }
  };

  // Load both partner-client tasks (/rm/partner/tasks or categories) and internal tasks (/rm/tasks)
  const loadAllTasks = async (categoryFilter = selectedCategory) => {
    if (!authToken) return;
    const userId = getUserId();
    const headers = getHeaders();
    const isCategoryFiltered = categoryFilter && categoryFilter !== "all";

    const partnerEndpoint = isCategoryFiltered
      ? `${API}/rm/partner/task/categories`
      : `${API}/rm/partner/tasks`;

    const partnerPayload = {
      ...(userId ? { user_id: userId } : {}),
      ...(isCategoryFiltered ? { task_category: categoryFilter } : {}),
    };

    const rmTaskPayload = {
      ...(userId ? { user_id: userId } : {}),
      ...(isCategoryFiltered ? { task_category: categoryFilter } : {}),
    };

    const [partnerTasksRes, internalTasksRes] = await Promise.allSettled([
      axios.post(partnerEndpoint, partnerPayload, headers),
      axios.post(`${API}/rm/tasks`, rmTaskPayload, headers),
    ]);

    const combined = [];

    if (partnerTasksRes.status === "fulfilled") {
      combined.push(...tagTasks(partnerTasksRes.value.data, "partner_task"));
    } else if (partnerTasksRes.reason?.response?.status !== 404) {
      setError(
        partnerTasksRes.reason?.response?.data?.message ||
          "Failed to load partner tasks."
      );
    }

    if (internalTasksRes.status === "fulfilled") {
      combined.push(...tagTasks(internalTasksRes.value.data, "rm_task"));
    } else if (internalTasksRes.reason?.response?.status !== 404) {
      setError(
        internalTasksRes.reason?.response?.data?.message ||
          "Failed to load internal RM tasks."
      );
    }

    setTasks(combined);
  };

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

    const loadInitialData = async () => {
      const payload = userId ? { user_id: userId } : {};

      const [partnersRes, partnerTasksRes, internalTasksRes] =
        await Promise.allSettled([
          axios.post(`${API}/rm/partner/task/partners`, payload, headers),
          axios.post(`${API}/rm/partner/tasks`, payload, headers),
          axios.post(`${API}/rm/tasks`, payload, headers),
        ]);

      if (cancelled) return;

      let loadedPartners = [];
      if (partnersRes.status === "fulfilled") {
        loadedPartners = Array.isArray(partnersRes.value.data)
          ? partnersRes.value.data
          : [];
        setPartners(loadedPartners);
      } else if (partnersRes.reason?.response?.status === 404) {
        setPartners([]);
      } else {
        setError(
          partnersRes.reason?.response?.data?.message ||
            "Failed to load assigned partners."
        );
      }

      const combinedTasks = [];
      if (partnerTasksRes.status === "fulfilled") {
        combinedTasks.push(...tagTasks(partnerTasksRes.value.data, "partner_task"));
      }
      if (internalTasksRes.status === "fulfilled") {
        combinedTasks.push(...tagTasks(internalTasksRes.value.data, "rm_task"));
      }
      setTasks(combinedTasks);

      // Preload shared client names per partner
      if (loadedPartners.length > 0) {
        const clientResults = await Promise.allSettled(
          loadedPartners.map((partner) =>
            axios.post(
              `${API}/rm/partner/task/clients`,
              { partner_id: Number(partner.id), ...payload },
              headers
            )
          )
        );

        if (!cancelled) {
          const map = {};
          loadedPartners.forEach((partner, index) => {
            const result = clientResults[index];
            if (
              result?.status === "fulfilled" &&
              Array.isArray(result.value.data)
            ) {
              map[partner.id] = result.value.data;
            } else {
              map[partner.id] = [];
            }
          });
          setClientsByPartner(map);
        }
      }

      if (!cancelled) {
        setLoading(false);
      }
    };

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [authToken, user]);

  // Lookup maps for card subtitles
  const partnerNameById = {};
  partners.forEach((p) => {
    partnerNameById[p.id] = p.entity_name;
  });

  const clientNameByKey = {};
  Object.values(clientsByPartner)
    .flat()
    .forEach((client) => {
      clientNameByKey[`${client.partner_id}-${client.id}`] = client.lead_name;
    });

  const availableFilterClients =
    selectedPartnerId === "all"
      ? Object.values(clientsByPartner).flat()
      : clientsByPartner[selectedPartnerId] || [];

  const handlePartnerFilterChange = async (value) => {
    setSelectedPartnerId(value);
    setSelectedClientId("all");
    if (value !== "all" && !clientsByPartner[value]) {
      await loadClientsForPartner(value);
    }
  };

    const handleOpenPartnerProfile = (e, partnerId) => {
    e.stopPropagation();
    if (!partnerId) return;
    const matchedPartner =
      partners.find((p) => Number(p.id) === Number(partnerId)) || null;
    setSelectedProfilePartner({
      id: Number(partnerId),
      partner: matchedPartner,
    });
  };

  const handleCategoryColumnClick = async (categoryKey) => {
    const nextCategory = selectedCategory === categoryKey ? "all" : categoryKey;
    setSelectedCategory(nextCategory);
    await loadAllTasks(nextCategory);
  };

  // Shared update helper for both partner_task and rm_task
  const updateTaskFields = async (taskItem, fields) => {
    const userId = getUserId();
    if (taskItem._source === "rm_task") {
      await axios.post(
        `${API}/rm/task/update`,
        {
          id: taskItem.id,
          task_name: taskItem.task_name,
          task: taskItem.task || taskItem.task_name,
          task_category: taskItem.task_category || null,
          priority: taskItem.priority || "NORMAL",
          status: taskItem.status || "PENDING",
          remindAt: toDateInput(taskItem.remindAt) || null,
          ...fields,
          ...(userId ? { user_id: userId } : {}),
        },
        getHeaders()
      );
    } else {
      await axios.post(
        `${API}/rm/partner/task/update`,
        {
          id: taskItem.id,
          partner_id: taskItem.partner_id,
          clientProspectId: taskItem.clientProspectId,
          ...fields,
          ...(userId ? { user_id: userId } : {}),
        },
        getHeaders()
      );
    }
  };

  // Update task_category when card is dropped into a new work column or dropdown changed
  const handleUpdateTaskCategory = async (taskItem, targetCategory) => {
    const taskKey = getTaskKey(taskItem);
    const oldCategory = taskItem.task_category || "OT";
    if (oldCategory === targetCategory) return;

    setTasks((prev) =>
      prev.map((t) =>
        getTaskKey(t) === taskKey ? { ...t, task_category: targetCategory } : t
      )
    );
    setUpdatingTaskKey(taskKey);
    setError("");

    try {
      await updateTaskFields(taskItem, { task_category: targetCategory });
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) =>
          getTaskKey(t) === taskKey ? { ...t, task_category: oldCategory } : t
        )
      );
      setError(
        err?.response?.data?.message || "Failed to update type of work."
      );
    } finally {
      setUpdatingTaskKey(null);
    }
  };

  // Drag & drop handlers (reference: Pipeline.jsx)
  const handleDragStart = (e, taskItem) => {
    const taskKey = getTaskKey(taskItem);
    setDraggedTaskKey(taskKey);
    e.dataTransfer.setData("text/plain", taskKey);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e, categoryKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCategory !== categoryKey) {
      setDragOverCategory(categoryKey);
    }
  };

  const handleDragLeave = (e, categoryKey) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    if (dragOverCategory === categoryKey) {
      setDragOverCategory(null);
    }
  };

  const handleDrop = (e, targetCategory) => {
    e.preventDefault();
    setDragOverCategory(null);
    const taskKey = e.dataTransfer.getData("text/plain") || draggedTaskKey;
    setDraggedTaskKey(null);
    if (!taskKey) return;

    const droppedTask = tasks.find((t) => getTaskKey(t) === taskKey);
    if (
      droppedTask &&
      (droppedTask.task_category || "OT") !== targetCategory
    ) {
      handleUpdateTaskCategory(droppedTask, targetCategory);
    }
  };

  const handleDragEnd = () => {
    setDraggedTaskKey(null);
    setDragOverCategory(null);
  };

  // Open edit modal (fetches fresh partner task via /rm/partner/task)
  const handleOpenEditModal = async (taskItem) => {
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

    if (taskItem._source === "partner_task") {
      try {
        const userId = getUserId();
        const res = await axios.post(
          `${API}/rm/partner/task`,
          {
            id: taskItem.id,
            partner_id: taskItem.partner_id,
            clientProspectId: taskItem.clientProspectId,
            ...(userId ? { user_id: userId } : {}),
          },
          getHeaders()
        );
        if (Array.isArray(res.data) && res.data[0]) {
          const fresh = { ...res.data[0], _source: "partner_task" };
          setEditingTask(fresh);
          setEditForm({
            task_name: fresh.task_name || "",
            task: fresh.task || "",
            task_category: fresh.task_category || "OT",
            priority: fresh.priority || "NORMAL",
            status: fresh.status || "PENDING",
            remindAt: toDateInput(fresh.remindAt),
          });
        }
      } catch {
        // Keep current task values if refresh fails
      }
    }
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

    const userId = getUserId();
    setSavingEdit(true);
    setEditError("");

    try {
      if (editingTask._source === "rm_task") {
        await axios.post(
          `${API}/rm/task/update`,
          {
            id: editingTask.id,
            task_name: trimmedTitle,
            task: trimmedDesc,
            task_category: editForm.task_category,
            priority: editForm.priority,
            status: editForm.status,
            remindAt: editForm.remindAt || null,
            ...(userId ? { user_id: userId } : {}),
          },
          getHeaders()
        );
      } else {
        await axios.post(
          `${API}/rm/partner/task/update`,
          {
            id: editingTask.id,
            partner_id: editingTask.partner_id,
            clientProspectId: editingTask.clientProspectId,
            task_name: trimmedTitle,
            task: trimmedDesc,
            task_category: editForm.task_category,
            priority: editForm.priority,
            status: editForm.status,
            remindAt: editForm.remindAt || null,
            ...(userId ? { user_id: userId } : {}),
          },
          getHeaders()
        );
      }

      setEditModalOpen(false);
      await loadAllTasks(selectedCategory);
    } catch (err) {
      setEditError(err?.response?.data?.message || "Failed to update task.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!editingTask) return;
    const userId = getUserId();
    setSavingEdit(true);
    setEditError("");

    try {
      if (editingTask._source === "rm_task") {
        await axios.post(
          `${API}/rm/task/delete`,
          {
            id: editingTask.id,
            ...(userId ? { user_id: userId } : {}),
          },
          getHeaders()
        );
      } else {
        await axios.post(
          `${API}/rm/partner/task/delete`,
          {
            id: editingTask.id,
            ...(userId ? { user_id: userId } : {}),
          },
          getHeaders()
        );
      }
      setEditModalOpen(false);
      await loadAllTasks(selectedCategory);
    } catch (err) {
      setEditError(err?.response?.data?.message || "Failed to delete task.");
    } finally {
      setSavingEdit(false);
    }
  };

  // Apply partner, client, partner-request, and show-done filters
  const filteredTasks = tasks.filter((item) => {
    if (!showDone && item.status !== "PENDING") return false;
    if (selectedPartnerId !== "all") {
      if (
        item._source === "rm_task" ||
        Number(item.partner_id) !== Number(selectedPartnerId)
      ) {
        return false;
      }
    }
    if (selectedClientId !== "all") {
      if (
        item._source === "rm_task" ||
        Number(item.clientProspectId) !== Number(selectedClientId)
      ) {
        return false;
      }
    }
    if (
      partnerRequestsOnly &&
      !(item.is_partner_request || item.from_partner || item.source === "PARTNER")
    ) {
      return false;
    }
    return true;
  });

  const openTaskCount = tasks.filter((item) => {
    if (item.status !== "PENDING") return false;
    if (selectedPartnerId !== "all") {
      if (
        item._source === "rm_task" ||
        Number(item.partner_id) !== Number(selectedPartnerId)
      ) {
        return false;
      }
    }
    if (selectedClientId !== "all") {
      if (
        item._source === "rm_task" ||
        Number(item.clientProspectId) !== Number(selectedClientId)
      ) {
        return false;
      }
    }
    return true;
  }).length;

  // Build columns for "By type of work" Kanban view
  const workColumns = WORK_CATEGORIES.filter(
    (cat) => selectedCategory === "all" || cat.key === selectedCategory
  ).map((cat) => ({
    key: cat.key,
    title: cat.label,
    clickable: true,
    items: filteredTasks.filter((t) => (t.task_category || "OT") === cat.key),
  }));

  // Build vertical card groups for "By partner" view
  const knownPartnerIds = new Set(partners.map((p) => Number(p.id)));
  const offlinePartnerIds = Array.from(
    new Set(
      filteredTasks
        .filter(
          (t) =>
            t._source === "partner_task" &&
            !knownPartnerIds.has(Number(t.partner_id)) &&
            (selectedPartnerId === "all" ||
              Number(t.partner_id) === Number(selectedPartnerId))
        )
        .map((t) => Number(t.partner_id))
    )
  );

  const partnerGroups = [
    ...partners
      .filter(
        (p) =>
          selectedPartnerId === "all" ||
          Number(p.id) === Number(selectedPartnerId)
      )
      .map((p) => ({
        key: `partner-${p.id}`,
        partnerId: p.id,
        title: p.entity_name,
        badge: p.access === "N" ? "OFFLINE" : "FA DESK",
        isFaDesk: p.access !== "N",
        isInternal: false,
        items: filteredTasks.filter(
          (t) =>
            t._source === "partner_task" && Number(t.partner_id) === Number(p.id)
        ),
      })),
    ...offlinePartnerIds.map((pid) => ({
      key: `partner-${pid}`,
      partnerId: pid,
      title: `Partner #${pid}`,
      badge: "OFFLINE",
      isFaDesk: false,
      isInternal: false,
      items: filteredTasks.filter(
        (t) =>
          t._source === "partner_task" && Number(t.partner_id) === Number(pid)
      ),
    })),
    ...(selectedPartnerId === "all" && selectedClientId === "all"
      ? [
          {
            key: "internal",
            partnerId: null,
            title: "Internal",
            badge: "INTERNAL",
            isFaDesk: false,
            isInternal: true,
            items: filteredTasks.filter((t) => t._source === "rm_task"),
          },
        ]
      : []),
  ].filter((group) => group.items.length > 0);

  if (selectedProfilePartner) {
    return (
      <RMPartnerProfile
        partnerId={selectedProfilePartner.id}
        initialPartner={selectedProfilePartner.partner}
        onBack={() => {
          setSelectedProfilePartner(null);
          loadAllTasks(selectedCategory);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] poppins-sans text-slate-900">
      <div className="max-w-full mx-auto px-6 lg:px-10 py-8">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-slate-500">
              TASKS
            </p>
            <h1 className="pt-serif text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-1">
              {openTaskCount} {openTaskCount === 1 ? "open task" : "open tasks"}
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-2xl leading-relaxed">
              Organised by type of work. Filter by partner or by a partner&apos;s client. Blue cards came from partners on FA Desk.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="btn-gold inline-flex items-center gap-2 px-4 py-2.5 rounded-none text-sm shadow-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add task</span>
          </button>
        </header>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-none bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode("work")}
              className={`px-3.5 py-1.5 rounded-none text-xs transition-all cursor-pointer ${
                viewMode === "work"
                  ? "bg-white text-slate-900 font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              By type of work
            </button>
            <button
              type="button"
              onClick={() => setViewMode("partner")}
              className={`px-3.5 py-1.5 rounded-none text-xs transition-all cursor-pointer ${
                viewMode === "partner"
                  ? "bg-white text-slate-900 font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              By partner
            </button>
          </div>

          <select
            value={selectedPartnerId}
            onChange={(e) => handlePartnerFilterChange(e.target.value)}
            className="bg-white border border-slate-200 rounded-none px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#E0B12D] min-w-[160px]"
          >
            <option value="all">All partners</option>
            {partners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.entity_name}
              </option>
            ))}
          </select>

          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="bg-white border border-slate-200 rounded-none px-3.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#E0B12D] min-w-[155px]"
          >
            <option value="all">All clients</option>
            {availableFilterClients.map((client) => (
              <option key={`${client.partner_id}-${client.id}`} value={client.id}>
                {client.lead_name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPartnerRequestsOnly((prev) => !prev)}
            className={`px-3.5 py-2 rounded-none border text-xs font-semibold transition-colors cursor-pointer ${
              partnerRequestsOnly
                ? "bg-indigo-50 border-indigo-300 text-indigo-800"
                : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
            }`}
          >
            Partner requests only
          </button>

          <button
            type="button"
            onClick={() => setShowDone((prev) => !prev)}
            className={`px-3.5 py-2 rounded-none border text-xs font-semibold transition-colors cursor-pointer ${
              showDone
                ? "bg-slate-900 border-slate-900 text-white"
                : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
            }`}
          >
            Show done
          </button>

          {selectedCategory !== "all" && (
            <button
              type="button"
              onClick={() => handleCategoryColumnClick(selectedCategory)}
              className="px-3 py-2 rounded-none border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 cursor-pointer"
            >
              Clear category filter
            </button>
          )}
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-none border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tasks View: Kanban ("By type of work") or Partner Cards ("By partner") */}
        {loading ? (
          <div className="mt-7 flex gap-5 overflow-x-auto pb-4">
            {[1, 2, 3, 4].map((col) => (
              <div key={col} className="w-[275px] shrink-0 space-y-3">
                <div className="h-6 w-40 bg-slate-200 rounded-none animate-pulse" />
                <div className="h-32 bg-white border border-slate-200 rounded-none animate-pulse" />
                <div className="h-32 bg-white border border-slate-200 rounded-none animate-pulse" />
              </div>
            ))}
          </div>
        ) : viewMode === "work" ? (
          <div className="mt-7 flex gap-5 overflow-x-auto pb-6 items-start">
            {workColumns.map((column) => {
              const isOver = dragOverCategory === column.key;
              return (
              <div
                key={column.key}
                onDragOver={(e) => handleDragOver(e, column.key)}
                onDragLeave={(e) => handleDragLeave(e, column.key)}
                onDrop={(e) => handleDrop(e, column.key)}
                className={`w-[278px] shrink-0 rounded-none transition-all duration-150 ${
                  isOver
                    ? "bg-[#FEF6DB]/60 border border-dashed border-[#D59D1C] p-2.5"
                    : "border border-transparent"
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between gap-2 mb-3.5 px-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      column.clickable && handleCategoryColumnClick(column.key)
                    }
                    className={`flex items-center gap-2 text-left ${
                      column.clickable ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#E0B12D] shrink-0" />
                    <h2 className="pt-serif text-[17px] font-bold text-slate-900 truncate">
                      {column.title}
                    </h2>
                  </button>
                  <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-medium text-slate-600 flex items-center justify-center shrink-0">
                    {column.items.length}
                  </span>
                </div>

                {/* Column Cards */}
                <div className="space-y-3 min-h-[140px]">
                  {column.items.length === 0 ? (
                    <div
                      className={`rounded-none border border-dashed px-4 py-8 text-center text-xs transition-colors ${
                        isOver
                          ? "border-[#D59D1C] bg-[#FEF6DB]/70 text-slate-800 font-medium"
                          : "border-slate-200 bg-white/60 text-slate-400"
                      }`}
                    >
                      {isOver ? `Drop to move to ${column.title}` : "No tasks"}
                    </div>
                  ) : (
                    column.items.map((item) => {
                      const taskKey = getTaskKey(item);
                      const dueBadge = getDueBadge(item.remindAt);
                      const isHigh = item.priority === "HIGH";
                      const isDone = item.status === "COMPLETED";
                      const isInternal = item._source === "rm_task";
                      const isDragging = draggedTaskKey === taskKey;
                      const isUpdating = updatingTaskKey === taskKey;
                      const isPartnerRequest = Boolean(
                        item.is_partner_request ||
                          item.from_partner ||
                          item.source === "PARTNER"
                      );
                      const partnerName = isInternal
                        ? ""
                        : partnerNameById[item.partner_id] ||
                          `Partner #${item.partner_id}`;
                      const clientName =
                        isInternal || !item.clientProspectId
                          ? ""
                          : clientNameByKey[
                              `${item.partner_id}-${item.clientProspectId}`
                            ] || `Client #${item.clientProspectId}`;

                      return (
                        <div
                          key={taskKey}
                          draggable={true}
                          onDragStart={(e) => handleDragStart(e, item)}
                          onDragEnd={handleDragEnd}
                          onClick={() => handleOpenEditModal(item)}
                          className={`bg-white rounded-none p-4 cursor-grab active:cursor-grabbing transition-all hover:shadow-sm ${
                            isPartnerRequest
                              ? "border border-indigo-300 border-l-[3px] border-l-indigo-600 shadow-2xs"
                              : "border border-slate-200/90 shadow-2xs"
                          } ${isDone ? "opacity-65" : ""} ${
                            isDragging ? "opacity-50" : ""
                          } ${isUpdating ? "ring-2 ring-[#E0B12D]" : ""}`}
                        >
                          {/* Card Top: Amber Dot + Title + Badge */}
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isHigh && !isDone
                                    ? "bg-rose-500"
                                    : "bg-amber-500"
                                }`}
                                title={isHigh ? "High priority" : undefined}
                              />
                              <span
                                className={`pt-serif font-bold text-[14.5px] leading-snug text-black truncate ${
                                  isDone ? "line-through text-slate-400" : ""
                                }`}
                              >
                                {item.task_name}
                              </span>
                            </div>

                            {isInternal ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-slate-700 shrink-0">
                                Personal
                              </span>
                            ) : isPartnerRequest && partnerName ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-900 text-white uppercase shrink-0">
                                FROM {partnerName.split(" ")[0]}
                              </span>
                            ) : (
                              item.priority === "LOW" && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none border border-slate-200 bg-slate-50 text-slate-600 shrink-0">
                                  LOW
                                </span>
                              )
                            )}
                          </div>

                          {/* Partner & Client Line */}
                          {!isInternal && (
                            <p className="mb-1.5 text-[11.5px] truncate">
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleOpenPartnerProfile(e, item.partner_id)
                                }
                                className="underline decoration-slate-400 underline-offset-2 font-medium text-slate-800 hover:text-[#B98912] cursor-pointer"
                              >
                                {partnerName}
                              </button>
                              {clientName && (
                                <span className="text-slate-500">
                                  {" "}
                                  · {clientName}
                                </span>
                              )}
                            </p>
                          )}

                          {/* To-do Line */}
                          <div className="mb-3 text-[12.5px] text-slate-800 leading-snug">
                            <span className="font-semibold text-black">
                              To-do:{" "}
                            </span>
                            <span
                              className={
                                isDone ? "line-through text-slate-400" : ""
                              }
                            >
                              {item.task || item.task_name}
                            </span>
                          </div>

                          {/* Due Date Indicator */}
                          {dueBadge && (
                            <div className="mb-3">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-none ${dueBadge.style}`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>{dueBadge.text}</span>
                              </span>
                            </div>
                          )}

                          {/* Card Footer: Category Selector Dropdown & Relative Time */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div
                              className="relative"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                value={item.task_category || "OT"}
                                onChange={(e) =>
                                  handleUpdateTaskCategory(item, e.target.value)
                                }
                                className="border border-slate-200 rounded-none px-2 py-1 text-[11.5px] font-semibold text-black bg-white hover:border-[#E0B12D] focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer transition-colors"
                                title="Change type of work"
                              >
                                {WORK_CATEGORIES.map((cat) => (
                                  <option key={cat.key} value={cat.key}>
                                    {cat.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <span className="text-[11px] text-slate-400 font-medium truncate">
                              {formatRelativeTime(
                                item.updatedAt || item.createdAt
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
        ) : (
          <div className="mt-7 space-y-5 pb-6">
            {partnerGroups.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-none px-6 py-10 text-center text-sm text-slate-500">
                No tasks match the selected filters.
              </div>
            ) : (
              partnerGroups.map((group) => (
                <section
                  key={group.key}
                  className="bg-white border border-slate-200/90 rounded-none shadow-2xs overflow-hidden"
                >
                  {/* Partner Card Header */}
                  <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                      {group.isInternal ? (
                        <h2 className="pt-serif text-xl font-bold text-slate-900">
                          {group.title}
                        </h2>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) =>
                            handleOpenPartnerProfile(e, group.partnerId)
                          }
                          className="pt-serif text-xl font-bold text-slate-900 hover:text-[#B98912] underline decoration-slate-300 underline-offset-4 cursor-pointer text-left"
                        >
                          {group.title}
                        </button>
                      )}
                      <span className="text-xs font-medium text-slate-500">
                        {group.items.length}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-none text-[10px] font-bold uppercase tracking-wider ${
                        group.isFaDesk
                          ? "bg-[#0F1E33] text-white"
                          : "border border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {group.badge}
                    </span>
                  </div>

                  {/* Partner Task Cards */}
                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-slate-100">
                    {group.items.map((item) => {
                      const taskKey = getTaskKey(item);
                      const dueBadge = getDueBadge(item.remindAt);
                      const isHigh = item.priority === "HIGH";
                      const isDone = item.status === "COMPLETED";
                      const isInternal = item._source === "rm_task";
                      const isPartnerRequest = Boolean(
                        item.is_partner_request ||
                          item.from_partner ||
                          item.source === "PARTNER"
                      );
                      const partnerName = isInternal
                        ? ""
                        : partnerNameById[item.partner_id] ||
                          `Partner #${item.partner_id}`;
                      const clientName =
                        isInternal || !item.clientProspectId
                          ? ""
                          : clientNameByKey[
                              `${item.partner_id}-${item.clientProspectId}`
                            ] || `Client #${item.clientProspectId}`;

                      return (
                        <div
                          key={taskKey}
                          onClick={() => handleOpenEditModal(item)}
                          className={`bg-white rounded-none p-4 cursor-pointer transition-all hover:shadow-sm ${
                            isPartnerRequest
                              ? "border border-indigo-300 border-l-[3px] border-l-indigo-600 shadow-2xs"
                              : "border border-slate-200/90 shadow-2xs"
                          } ${isDone ? "opacity-65" : ""}`}
                        >
                          {/* Card Top: Amber Dot + Title + Badge */}
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isHigh && !isDone
                                    ? "bg-rose-500"
                                    : "bg-amber-500"
                                }`}
                                title={isHigh ? "High priority" : undefined}
                              />
                              <span
                                className={`pt-serif font-bold text-[14.5px] leading-snug text-black truncate ${
                                  isDone ? "line-through text-slate-400" : ""
                                }`}
                              >
                                {item.task_name}
                              </span>
                            </div>

                            {isInternal ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-slate-700 shrink-0">
                                Personal
                              </span>
                            ) : isPartnerRequest && partnerName ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-900 text-white uppercase shrink-0">
                                FROM {partnerName.split(" ")[0]}
                              </span>
                            ) : (
                              item.priority === "LOW" && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none border border-slate-200 bg-slate-50 text-slate-600 shrink-0">
                                  LOW
                                </span>
                              )
                            )}
                          </div>

                          {/* Partner & Client Line */}
                          {!isInternal && (
                            <p className="mb-1.5 text-[11.5px] truncate">
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleOpenPartnerProfile(e, item.partner_id)
                                }
                                className="underline decoration-slate-400 underline-offset-2 font-medium text-slate-800 hover:text-[#B98912] cursor-pointer"
                              >
                                {partnerName}
                              </button>
                              {clientName && (
                                <span className="text-slate-500">
                                  {" "}
                                  · {clientName}
                                </span>
                              )}
                            </p>
                          )}

                          {/* To-do Line */}
                          <div className="mb-3 text-[12.5px] text-slate-800 leading-snug">
                            <span className="font-semibold text-black">
                              To-do:{" "}
                            </span>
                            <span
                              className={
                                isDone ? "line-through text-slate-400" : ""
                              }
                            >
                              {item.task || item.task_name}
                            </span>
                          </div>

                          {/* Due Date Indicator */}
                          {dueBadge && (
                            <div className="mb-3">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-none ${dueBadge.style}`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>{dueBadge.text}</span>
                              </span>
                            </div>
                          )}

                          {/* Card Footer: Category Selector Dropdown & Relative Time */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div
                              className="relative"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                value={item.task_category || "OT"}
                                onChange={(e) =>
                                  handleUpdateTaskCategory(item, e.target.value)
                                }
                                className="border border-slate-200 rounded-none px-2 py-1 text-[11.5px] font-semibold text-black bg-white hover:border-[#E0B12D] focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer transition-colors"
                                title="Change type of work"
                              >
                                {WORK_CATEGORIES.map((cat) => (
                                  <option key={cat.key} value={cat.key}>
                                    {cat.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <span className="text-[11px] text-slate-400 font-medium truncate">
                              {formatRelativeTime(
                                item.updatedAt || item.createdAt
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </div>

      {/* Add Task Modal Component */}
      {addModalOpen && (
        <RMAddTasks
          defaultCategory={
            selectedCategory !== "all" ? selectedCategory : "CSP"
          }
          onClose={() => setAddModalOpen(false)}
          onTaskCreated={() => loadAllTasks(selectedCategory)}
        />
      )}

      {/* Edit Task Modal */}
      {editModalOpen && editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-6">
          <div className="w-full max-w-lg rounded-none bg-white border border-slate-200 shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Edit Task
                </p>
                <h3 className="pt-serif text-xl font-bold text-slate-900 mt-0.5">
                  {editingTask.task_name}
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
              <div className="mt-4 rounded-none border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {editError}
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
                  Description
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                  >
                    {WORK_CATEGORIES.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.label}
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
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                    className="w-full rounded-none border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="w-full rounded-none border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900 bg-white focus:outline-none focus:border-[#E0B12D]"
                >
                  <option value="PENDING">Pending</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={handleDeleteTask}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-60"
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
    </div>
  );
};

export default RMPartnerTask;
