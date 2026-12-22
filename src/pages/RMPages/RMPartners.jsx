import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { Plus, Search, X } from "lucide-react";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";
import RMPartnerProfile from "./RMPartnerProfile";

const RMPartners = () => {
  const { token, user } = useAuth();
  const authToken = token || localStorage.getItem("token");
  const [partners, setPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(Boolean(authToken));
  const [error, setError] = useState("");
  const [resolvedRmId, setResolvedRmId] = useState(null);

  // Add Partner modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [entityName, setEntityName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadPartnersData = useCallback(async () => {
    if (!authToken) return null;
    const decoded = user || jwtDecode(authToken);
    let rmId = decoded?.rmId ?? decoded?.id ?? null;

    if (!rmId && decoded?.userId) {
      try {
        const rmRes = await axios.post(
          `${API}/rm`,
          { user_id: decoded.userId },
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        const rmData = rmRes.data?.data || rmRes.data;
        rmId = Array.isArray(rmData) ? rmData[0]?.id : rmData?.id;
      } catch {
        rmId = decoded?.userId;
      }
    }

    const rmLookupId = rmId ?? decoded?.userId;
    const payload = {
      ...(rmLookupId ? { id: rmLookupId, rm_id: rmLookupId } : {}),
      ...(decoded?.userId ? { user_id: decoded.userId } : {}),
    };

    const res = await axios.post(`${API}/rm/partners`, payload, {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    const rows = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data?.partners)
          ? res.data.partners
          : [];

    return { rmId, rows };
  }, [authToken, user]);

  const fetchPartners = useCallback(async () => {
    try {
      const result = await loadPartnersData();
      if (!result) return;
      if (result.rmId) setResolvedRmId(Number(result.rmId));
      setError("");
      setPartners(result.rows);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load partners.");
    } finally {
      setLoading(false);
    }
  }, [loadPartnersData]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await loadPartnersData();
        if (cancelled || !result) return;
        if (result.rmId) setResolvedRmId(Number(result.rmId));
        setError("");
        setPartners(result.rows);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load partners.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadPartnersData]);

  const handleOpenAddModal = () => {
    setEntityName("");
    setEmail("");
    setPassword("");
    setModalError("");
    setShowAddModal(true);
  };

  const handleRegisterPartner = async (e) => {
    e.preventDefault();
    if (!entityName.trim() || !email.trim() || !password) {
      setModalError("Entity name, email, and password are required.");
      return;
    }

    setIsSubmitting(true);
    setModalError("");
    setSuccessMsg("");

    try {
      const decoded = user || (authToken ? jwtDecode(authToken) : null);
      const rmId = resolvedRmId ?? decoded?.rmId ?? decoded?.id ?? decoded?.userId ?? null;

      const res = await axios.post(
        `${API}/register-partner`,
        {
          entity_name: entityName.trim(),
          email: email.trim(),
          password,
          rm_id: rmId ? Number(rmId) : null,
        },
        authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {}
      );

      const message = res.data?.message || "";
      if (
        res.data?.partnerId ||
        message.toLowerCase().includes("created successfully")
      ) {
        setShowAddModal(false);
        setSuccessMsg(message || "Partner Account Created Successfully");
        await fetchPartners();
      } else {
        setModalError(message || "Unable to create partner account.");
      }
    } catch (err) {
      setModalError(
        err.response?.data?.message || "Unable to create partner account."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const query = searchTerm.trim().toLowerCase();
  const filteredPartners = partners.filter((p) => {
    if (!query) return true;
    return [p.entity_name, p.email, p.contact_no, p.arn, p.aprn]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(query));
  });

  if (selectedPartner) {
    return (
      <RMPartnerProfile
        partnerId={selectedPartner.id}
        initialPartner={selectedPartner}
        onBack={() => setSelectedPartner(null)}
      />
    );
  }

  return (
    <div className="p-8 space-y-6 poppins-sans">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="pt-serif text-3xl font-bold text-black">Partners</h1>
          <p className="text-sm text-black/65 mt-1">
            Partners assigned to your Relationship Manager account.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-semibold px-4 py-2 rounded-none text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Partner</span>
          </button>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, email, ARN..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-none focus:outline-none focus:border-[#E0B12D]"
            />
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 rounded-none flex items-center justify-between">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg("")}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-none">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Total Partners
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading ? "..." : partners.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Partners With ARN
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading ? "..." : partners.filter((p) => Boolean(p.arn)).length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-black/60 font-semibold">
            Partners With APRN
          </p>
          <p className="pt-serif text-3xl font-bold text-black mt-2">
            {loading ? "..." : partners.filter((p) => Boolean(p.aprn)).length}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-none p-5 shadow-2xs overflow-x-auto">
        {loading ? (
          <p className="text-sm text-black/60">Loading partners...</p>
        ) : filteredPartners.length === 0 ? (
          <p className="text-sm text-black/60">
            {partners.length === 0
              ? "No partners assigned yet."
              : "No partners match your search."}
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-black/70">
                <th className="py-2 pr-4 font-semibold">Entity Name</th>
                <th className="py-2 pr-4 font-semibold">Email</th>
                <th className="py-2 pr-4 font-semibold">Contact No.</th>
                <th className="py-2 pr-4 font-semibold">ARN</th>
                <th className="py-2 pr-4 font-semibold">EUIN (ARN)</th>
                <th className="py-2 font-semibold">APRN</th>
              </tr>
            </thead>
            <tbody>
              {filteredPartners.map((partner) => (
                <tr
                  key={partner.id}
                  onClick={() => setSelectedPartner(partner)}
                  className="border-b border-slate-100 last:border-0 hover:bg-[#FEF6DB]/45 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 pr-4 font-medium text-black underline decoration-slate-300 underline-offset-2">
                    {partner.entity_name || "-"}
                  </td>
                  <td className="py-2.5 pr-4 text-black/80">{partner.email || "-"}</td>
                  <td className="py-2.5 pr-4 text-black/80">{partner.contact_no || "-"}</td>
                  <td className="py-2.5 pr-4 text-black/80">{partner.arn || "-"}</td>
                  <td className="py-2.5 pr-4 text-black/80">{partner.euin_arn || "-"}</td>
                  <td className="py-2.5 text-black/80">{partner.aprn || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-xl p-6">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="pt-serif text-xl font-bold text-black">
                  Add Partner
                </h2>
                <p className="text-xs text-black/60 mt-0.5">
                  Create a new partner account assigned to you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-black cursor-pointer rounded-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterPartner} className="mt-4 space-y-3.5">
              {modalError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-none">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Entity Name *
                </label>
                <input
                  type="text"
                  required
                  value={entityName}
                  onChange={(e) => setEntityName(e.target.value)}
                  placeholder="e.g. Devansh Grover"
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-sm text-black focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. devanshgrover628@gmail.com"
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-sm text-black focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full border border-slate-200 rounded-none px-3 py-2 text-sm text-black focus:outline-none focus:border-[#E0B12D]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-none text-xs font-semibold text-black hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-semibold px-4 py-2 rounded-none text-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? "Creating..." : "Create Partner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RMPartners;
