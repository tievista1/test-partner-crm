import { useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { Search } from "lucide-react";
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

  useEffect(() => {
    if (!authToken) return;

    let ignore = false;
    const fetchPartners = async () => {
      try {
        const decoded = user || jwtDecode(authToken);
        const rmLookupId = decoded?.rmId ?? decoded?.id ?? decoded?.userId;
        const payload = {
          ...(rmLookupId ? { id: rmLookupId, rm_id: rmLookupId } : {}),
          ...(decoded?.userId ? { user_id: decoded.userId } : {}),
        };

        const res = await axios.post(`${API}/rm/partners`, payload, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });

        if (ignore) return;
        const rows = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
            ? res.data.data
            : Array.isArray(res.data?.partners)
              ? res.data.partners
              : [];
        setError("");
        setPartners(rows);
      } catch (err) {
        if (!ignore) {
          setError(err.response?.data?.message || "Failed to load partners.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchPartners();
    return () => {
      ignore = true;
    };
  }, [authToken, user]);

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
    </div>
  );
};

export default RMPartners;
