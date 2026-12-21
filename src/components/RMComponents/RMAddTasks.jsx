import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { X } from "lucide-react";
import { API } from "../../../api/api.js";
import { useAuth } from "../../customHooks/useAuth.js";

const WORK_TYPES = [
  { key: "PAQ", label: "Partner acquisition" },
  { key: "CSP", label: "Client support" },
  { key: "PA", label: "Portfolio analysis" },
  { key: "OPS", label: "Operations" },
  { key: "PAMC", label: "Product & AMC" },
  { key: "DLS", label: "Deals" },
  { key: "OT", label: "Other" },
];

const QUICK_PICKS = {
  PAQ: [
    "Share empanelment agreement for signature",
    "Follow-up call",
    "Send partner deck and payout grid",
  ],
  CSP: [
    "Send presentation for client",
    "Join client meeting",
    "Prepare product comparison",
  ],
  PA: [
    "Portfolio review note",
    "Review existing MF holdings",
    "Share asset allocation summary",
  ],
  OPS: [
    "Upload client holdings",
    "Share distribution agreement copy",
    "Create client UCC",
  ],
  PAMC: [
    "Fix fund manager meeting",
    "Arrange call with a Cat III fund manager",
    "Share product factsheet",
  ],
  DLS: [
    "Screen pre-IPO deal for family office client",
    "Share deal note with partner",
    "Follow up on deal allocation",
  ],
  OT: [
    "Activation plan: first business check-in",
    "Weekly partner report to HQ",
    "Internal review follow-up",
  ],
};

const getTodayDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const RMAddTasks = ({
  onClose,
  onTaskCreated,
  defaultCategory = "CSP",
  defaultPartnerId = "",
  defaultClientId = "",
}) => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");

  const [taskCategory, setTaskCategory] = useState(defaultCategory || "CSP");
  const [taskName, setTaskName] = useState("");
  const [partnerId, setPartnerId] = useState(
    defaultPartnerId ? String(defaultPartnerId) : ""
  );
  const [clientProspectId, setClientProspectId] = useState(
    defaultClientId ? String(defaultClientId) : ""
  );
  const [remindAt, setRemindAt] = useState(getTodayDate);
  const [priority, setPriority] = useState("NORMAL");

  const [partners, setPartners] = useState([]);
  const [clients, setClients] = useState([]);
  const [loadingPartners, setLoadingPartners] = useState(() => Boolean(authToken));
  const [loadingClients, setLoadingClients] = useState(() =>
    Boolean(authToken && defaultPartnerId)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const getUserId = () => {
    if (!authToken) return null;
    try {
      const decoded = user || jwtDecode(authToken);
      return decoded?.userId ?? decoded?.id ?? null;
    } catch {
      return null;
    }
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

    const fetchPartners = async () => {
      try {
        const res = await axios.post(
          `${API}/rm/partner/task/partners`,
          userId ? { user_id: userId } : {},
          headers
        );
        if (!cancelled) {
          setPartners(Array.isArray(res.data) ? res.data : []);
        }

        if (defaultPartnerId && !cancelled) {
          try {
            const clientRes = await axios.post(
              `${API}/rm/partner/task/clients`,
              {
                partner_id: Number(defaultPartnerId),
                ...(userId ? { user_id: userId } : {}),
              },
              headers
            );
            if (!cancelled) {
              setClients(Array.isArray(clientRes.data) ? clientRes.data : []);
            }
          } catch {
            if (!cancelled) setClients([]);
          } finally {
            if (!cancelled) setLoadingClients(false);
          }
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.response?.status === 404) {
            setPartners([]);
          } else {
            setError(err?.response?.data?.message || "Failed to load partners.");
          }
          setLoadingClients(false);
        }
      } finally {
        if (!cancelled) {
          setLoadingPartners(false);
        }
      }
    };

    fetchPartners();

    return () => {
      cancelled = true;
    };
  }, [authToken, user, defaultPartnerId]);

  const handlePartnerChange = async (selectedPartnerId) => {
    setPartnerId(selectedPartnerId);
    setClientProspectId("");
    setClients([]);

    if (!selectedPartnerId || !authToken) return;

    const userId = getUserId();
    try {
      setLoadingClients(true);
      const res = await axios.post(
        `${API}/rm/partner/task/clients`,
        {
          partner_id: Number(selectedPartnerId),
          ...(userId ? { user_id: userId } : {}),
        },
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      setClients(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (err?.response?.status === 404) {
        setClients([]);
      } else {
        setError(err?.response?.data?.message || "Failed to load shared clients.");
      }
    } finally {
      setLoadingClients(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTask = taskName.trim();
    if (!trimmedTask) {
      setError("Please enter a task title.");
      return;
    }
    if (trimmedTask.length > 250) {
      setError("Task must not exceed 250 characters.");
      return;
    }

    const userId = getUserId();
    const headers = { headers: { Authorization: `Bearer ${authToken}` } };
    const hasPartnerAndClient = Boolean(partnerId && clientProspectId);

    setSubmitting(true);
    try {
      if (hasPartnerAndClient) {
        // Partner + shared client task -> rm_partners_tasks
        await axios.post(
          `${API}/rm/partner/task/create`,
          {
            partner_id: Number(partnerId),
            clientProspectId: Number(clientProspectId),
            task_name: trimmedTask,
            task: trimmedTask,
            task_category: taskCategory,
            priority,
            status: "PENDING",
            remindAt: remindAt || null,
            ...(userId ? { user_id: userId } : {}),
          },
          headers
        );
      } else {
        // Internal / non-client task -> rm_tasks
        await axios.post(
          `${API}/rm/task/create`,
          {
            task_name: trimmedTask,
            task: trimmedTask,
            task_category: taskCategory,
            priority,
            status: "PENDING",
            remindAt: remindAt || null,
            ...(userId ? { user_id: userId } : {}),
          },
          headers
        );
      }

      if (onTaskCreated) {
        await onTaskCreated();
      }
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to add task.");
    } finally {
      setSubmitting(false);
    }
  };

  const quickPicks = QUICK_PICKS[taskCategory] || QUICK_PICKS.OT;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-6 poppins-sans">
      <div className="w-full max-w-[600px] rounded-none bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="pt-serif text-2xl font-bold text-slate-900">
            Add a task
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-none text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            {error && (
              <div className="rounded-none border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Type of work */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Type of work
              </label>
              <div className="flex flex-wrap gap-2">
                {WORK_TYPES.map((type) => {
                  const isActive = taskCategory === type.key;
                  return (
                    <button
                      key={type.key}
                      type="button"
                      onClick={() => setTaskCategory(type.key)}
                      className={`px-3.5 py-1.5 rounded-none text-xs transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[#E0B12D] border border-[#D59D1C] text-slate-900 font-semibold"
                          : "bg-white border border-slate-200 text-slate-800 font-medium hover:bg-slate-50"
                      }`}
                    >
                      {type.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick pick */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Quick pick
              </label>
              <div className="flex flex-wrap gap-2">
                {quickPicks.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTaskName(preset)}
                    className={`px-3.5 py-1.5 rounded-none border text-xs font-medium transition-colors cursor-pointer ${
                      taskName === preset
                        ? "border-[#D59D1C] bg-[#FEF6DB] text-slate-900"
                        : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Task* */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                Task<span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={250}
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="What needs doing"
                className="w-full rounded-none border border-slate-200 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#E0B12D]"
              />
            </div>

            {/* Partner + Partner's client */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Partner
                </label>
                <select
                  value={partnerId}
                  disabled={loadingPartners}
                  onChange={(e) => handlePartnerChange(e.target.value)}
                  className="w-full rounded-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] disabled:bg-slate-50"
                >
                  <option value="">
                    {loadingPartners
                      ? "Loading partners..."
                      : "No partner (internal)"}
                  </option>
                  {partners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.entity_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Partner&apos;s client
                </label>
                <select
                  value={clientProspectId}
                  disabled={!partnerId || loadingClients}
                  onChange={(e) => setClientProspectId(e.target.value)}
                  className="w-full rounded-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D] disabled:bg-slate-50"
                >
                  <option value="">
                    {loadingClients
                      ? "Loading clients..."
                      : "No client / not shared"}
                  </option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.lead_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Due + Priority */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Due
                </label>
                <input
                  type="date"
                  value={remindAt}
                  onChange={(e) => setRemindAt(e.target.value)}
                  className="w-full rounded-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-none border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#E0B12D]"
                >
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2.5 bg-white">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-none border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-gold px-4 py-2 rounded-none text-xs cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Adding..." : "Add task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RMAddTasks;
