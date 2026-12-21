import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import {
  Calendar,
  NotebookText,
  Plus,
  X,
  Check,
  Trash,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { API } from "../../../api/api.js";
import { ProspectClientProfile, toLocalDateStr } from "./ProspectClientProfile.jsx";
import { useAssistant } from "../../provider/assistant/AssistantProvider.jsx";
import VoiceInput from "../../utils/VoiceInput.jsx";

// ─────────────────────────────────────────────────────────────────────────────
// LIVE MARKET TICKER CONSTANTS & HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const MARKET_REFRESH_INTERVAL_MS = 8000;
const DEFAULT_MARKET_INDEX = "NIFTY 50";

const NSE_INDEX_GROUPS = [
  {
    label: "Indices Eligible in Derivatives",
    options: [
      "NIFTY 50",
      "NIFTY BANK",
      "NIFTY FINANCIAL SERVICES",
      "NIFTY INDIA FPI 150",
      "NIFTY MIDCAP SELECT",
      "NIFTY NEXT 50",
    ],
  },
  {
    label: "Broad Market Indices",
    options: [
      "NIFTY 100",
      "NIFTY 200",
      "NIFTY 500",
      "NIFTY LARGEMIDCAP 250",
      "NIFTY MICROCAP 250",
      "NIFTY MIDCAP 100",
      "NIFTY MIDCAP 150",
      "NIFTY MIDCAP 50",
      "NIFTY MIDSMALLCAP400 50:50",
      "NIFTY MIDSMALLCAP 400",
      "NIFTY SMALLCAP 500",
      "NIFTY SMALLCAP 100",
      "NIFTY SMALLCAP 250",
      "NIFTY SMALLCAP 50",
      "NIFTY TOTAL MARKET",
      "NIFTY500 LARGEMIDSMALL EQUAL-CAP WEIGHTED",
      "NIFTY500 MULTICAP 50:25:25",
    ],
  },
  {
    label: "Sectoral Market Indices",
    options: [
      "NIFTY AUTO",
      "NIFTY CEMENT",
      "NIFTY CHEMICALS",
      "NIFTY CONSUMER DURABLES",
      "NIFTY FINANCIAL SERVICES EX-BANK",
      "NIFTY FINANCIAL SERVICES 25/50",
      "NIFTY FMCG",
      "NIFTY HEALTHCARE INDEX",
      "NIFTY IT",
      "NIFTY MEDIA",
      "NIFTY METAL",
      "NIFTY MIDSMALL HEALTHCARE",
      "NIFTY MIDSMALL FINANCIAL SERVICES",
      "NIFTY MIDSMALL IT & TELECOM",
      "NIFTY OIL & GAS",
      "NIFTY PHARMA",
      "NIFTY PSU BANK",
      "NIFTY PRIVATE BANK",
      "NIFTY REALTY",
      "NIFTY REITS & REALTY",
      "NIFTY500 HEALTHCARE",
    ],
  },
  {
    label: "Thematic Market Indices",
    options: [
      "NIFTY CAPITAL MARKETS",
      "NIFTY COMMODITIES",
      "NIFTY INDIA CONSUMPTION",
      "NIFTY CORE HOUSING",
      "NIFTY INDIA SELECT 5 CORPORATE GROUPS (MAATR)",
      "NIFTY CPSE",
      "NIFTY ENERGY",
      "NIFTY EV & NEW AGE AUTOMOTIVE",
      "NIFTY HOUSING",
      "NIFTY INDIA DEFENCE",
      "NIFTY INDIA DIGITAL",
      "NIFTY INDIA TOURISM",
      "NIFTY INDIA MANUFACTURING",
      "NIFTY INFRASTRUCTURE",
      "NIFTY INDIA INFRASTRUCTURE & LOGISTICS",
      "NIFTY INDIA INTERNET",
      "NIFTY IPO",
      "NIFTY MIDCAP LIQUID 15",
      "NIFTY MNC",
      "NIFTY MOBILITY",
      "NIFTY MIDSMALL INDIA CONSUMPTION",
      "NIFTY500 MULTICAP INFRASTRUCTURE 50:30:20",
      "NIFTY500 MULTICAP INDIA MANUFACTURING 50:30:20",
      "NIFTY INDIA NEW AGE CONSUMPTION",
      "NIFTY NON-CYCLICAL CONSUMER",
      "NIFTY PSE",
      "NIFTY INDIA RAILWAYS PSU",
      "NIFTY RURAL",
      "NIFTY SERVICES SECTOR",
      "NIFTY SHARIAH 25",
      "NIFTY SME EMERGE",
      "NIFTY INDIA CORPORATE GROUP INDEX - TATA GROUP 25% CAP",
      "NIFTY TRANSPORTATION & LOGISTICS",
      "NIFTY WAVES",
      "NIFTY100 ENHANCED ESG",
      "NIFTY100 ESG",
      "NIFTY100 LIQUID 15",
      "NIFTY50 SHARIAH",
      "NIFTY500 SHARIAH",
      "NIFTY CONGLOMERATE 50",
    ],
  },
  {
    label: "Strategy Market Indices",
    options: [
      "NIFTY ALPHA 50",
      "NIFTY ALPHA LOW-VOLATILITY 30",
      "NIFTY ALPHA QUALITY LOW-VOLATILITY 30",
      "NIFTY ALPHA QUALITY VALUE LOW-VOLATILITY 30",
      "NIFTY DIVIDEND OPPORTUNITIES 50",
      "NIFTY GROWTH SECTORS 15",
      "NIFTY HIGH BETA 50",
      "NIFTY LOW VOLATILITY 50",
      "NIFTY MIDCAP150 QUALITY 50",
      "NIFTY500 MULTICAP MOMENTUM QUALITY 50",
      "NIFTY QUALITY LOW-VOLATILITY 30",
      "NIFTY SMALLCAP250 QUALITY 50",
      "NIFTY TOTAL MARKET MOMENTUM QUALITY 50",
      "NIFTY TOP 10 EQUAL WEIGHT",
      "NIFTY TOP 15 EQUAL WEIGHT",
      "NIFTY TOP 20 EQUAL WEIGHT",
      "NIFTY100 ALPHA 30",
      "NIFTY100 EQUAL WEIGHT",
      "NIFTY100 LOW VOLATILITY 30",
      "NIFTY100 QUALITY 30",
      "NIFTY200 ALPHA 30",
      "NIFTY200 QUALITY 30",
      "NIFTY200 VALUE 30",
      "NIFTY200 MOMENTUM 30",
      "NIFTY50 EQUAL WEIGHT",
      "NIFTY50 VALUE 20",
      "NIFTY500 EQUAL WEIGHT",
      "NIFTY500 FLEXICAP QUALITY 30",
      "NIFTY500 LOW VOLATILITY 50",
      "NIFTY500 MULTIFACTOR MQVLV 50",
      "NIFTY500 QUALITY 50",
      "NIFTY500 VALUE 50",
      "NIFTY500 MOMENTUM 50",
      "NIFTY MIDCAP150 MOMENTUM 50",
      "NIFTY MIDSMALLCAP400 MOMENTUM QUALITY 100",
      "NIFTY SMALLCAP250 MOMENTUM QUALITY 100",
    ],
  },
  {
    label: "Others",
    options: ["PERMITTED TO TRADE", "SECURITIES IN F&O"],
  },
];

const MONTHS_ABBR = {
  JAN: "01",
  FEB: "02",
  MAR: "03",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AUG: "08",
  SEP: "09",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

const parseMarketNumber = (val) => {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(/,/g, "").replace(/[₹$%\s]/g, "").trim();
  if (!cleaned || cleaned === "-" || cleaned === "--" || cleaned === "NA") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
};

const normalizeMarketSymbol = (val) =>
  String(val || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .trim();

const formatIndianPrice = (val) => {
  const num = parseMarketNumber(val);
  if (num === null) return "—";
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatSignedPriceChange = (val) => {
  const num = parseMarketNumber(val);
  if (num === null) return "—";
  const formatted = Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (num > 0) return `+₹${formatted}`;
  if (num < 0) return `−₹${formatted}`;
  return "₹0.00";
};

const formatSignedPercentChange = (val) => {
  const num = parseMarketNumber(val);
  if (num === null) return "—";
  const formatted = Math.abs(num).toFixed(2);
  if (num > 0) return `+${formatted}%`;
  if (num < 0) return `−${formatted}%`;
  return "0.00%";
};

const resolveMarketTrend = (changeVal, percentVal, directionVal) => {
  const change = parseMarketNumber(changeVal);
  const pct = parseMarketNumber(percentVal);
  if (change !== null) {
    if (change > 0) return "up";
    if (change < 0) return "down";
  }
  if (pct !== null) {
    if (pct > 0) return "up";
    if (pct < 0) return "down";
  }
  const dir = String(directionVal ?? "").trim().toLowerCase();
  if (dir === "1" || dir === "up" || dir === "positive" || dir === "+") return "up";
  if (dir === "-1" || dir === "down" || dir === "negative" || dir === "-") return "down";
  return "neutral";
};

const parseMarketTimestamp = (raw) => {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }
  const str = String(raw).trim();
  if (!str) return null;

  // Handle DD-MMM-YYYY HH:mm:ss (e.g. "01-Dec-2026 10:30:00" from NSE equity-stockIndices)
  const dMonYMatch = str.match(
    /^(\d{1,2})[-/\s]([A-Za-z]{3})[-/\s](\d{4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (dMonYMatch) {
    const mon = MONTHS_ABBR[dMonYMatch[2].toUpperCase()];
    if (mon) {
      const year = dMonYMatch[3];
      const day = dMonYMatch[1].padStart(2, "0");
      const hour = String(dMonYMatch[4] ?? "00").padStart(2, "0");
      const minute = String(dMonYMatch[5] ?? "00").padStart(2, "0");
      const second = String(dMonYMatch[6] ?? "00").padStart(2, "0");
      const d = new Date(`${year}-${mon}-${day}T${hour}:${minute}:${second}+05:30`);
      if (!isNaN(d.getTime())) return d;
    }
  }

  // Handle naive YYYY-MM-DD HH:mm:ss in IST (+05:30)
  const ymdMatch = str.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/i
  );
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, "0");
    const day = ymdMatch[3].padStart(2, "0");
    const hour = String(ymdMatch[4] ?? "00").padStart(2, "0");
    const minute = String(ymdMatch[5] ?? "00").padStart(2, "0");
    const second = String(ymdMatch[6] ?? "00").padStart(2, "0");
    const d = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+05:30`);
    if (!isNaN(d.getTime())) return d;
  }

  // Handle DD-MM-YYYY HH:mm:ss or DD/MM/YYYY HH:mm:ss
  const dmyMatch = str.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (dmyMatch) {
    const year = dmyMatch[3];
    const month = dmyMatch[2].padStart(2, "0");
    const day = dmyMatch[1].padStart(2, "0");
    const hour = String(dmyMatch[4] ?? "00").padStart(2, "0");
    const minute = String(dmyMatch[5] ?? "00").padStart(2, "0");
    const second = String(dmyMatch[6] ?? "00").padStart(2, "0");
    const d = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+05:30`);
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed;
};

const formatISTTimestamp = (dateInput) => {
  const d = parseMarketTimestamp(dateInput);
  if (!d) return null;
  return `${d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })} IST`;
};

const getAuthenticatedPartnerId = () => {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const decoded = jwtDecode(token);
    return decoded?.partnerId ?? decoded?.id ?? null;
  } catch {
    return null;
  }
};

const Dashboard = () => {
  const [partner, setPartner] = useState(null);
  const [partnerId, setPartnerId] = useState(getAuthenticatedPartnerId);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  // ── My To-dos (Personal Tasks) State ─────────────────────────────────────────
  const [partnerTasks, setPartnerTasks] = useState([]);
  const [partnerTasksLoading, setPartnerTasksLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const { pendingButtonAction, clearPendingButtonAction } = useAssistant();
  const isAddTodoOpen =
    showAddModal ||
    (pendingButtonAction?.path === "/partner/dashboard" &&
      pendingButtonAction?.button === "handleCreateTask");
  const isMyTaskGlowing =
    pendingButtonAction?.path === "/partner/dashboard" &&
    pendingButtonAction?.button === "showMyTask";

  const closeAddTodoModal = () => {
    setShowAddModal(false);
    clearPendingButtonAction();
  };
  const [targetType, setTargetType] = useState("personal"); // "personal" or lead_id
  const [newTaskWho, setNewTaskWho] = useState("ME");
  const [newTaskCategory, setNewTaskCategory] = useState("BD");
  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskDue, setNewTaskDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateStr(d);
  });
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);

  // ── Client / Prospect To-dos State ──────────────────────────────────────────
  const [leadTasks, setLeadTasks] = useState([]);
  const [leadTasksLoading, setLeadTasksLoading] = useState(false);
  const [leadsList, setLeadsList] = useState([]);
  const [waitingOnClientsCount, setWaitingOnClientsCount] = useState(0);
  const [pipelineSummary, setPipelineSummary] = useState({
    total_aum: 0,
    total_sip: 0,
    total_leads: 0,
  });

  const formatIndianCurrencyShort = (value) => {
    const num = Number(value) || 0;
    if (num >= 10000000) return `₹${Number((num / 10000000).toFixed(2))} Cr`;
    if (num >= 100000) return `₹${Number((num / 100000).toFixed(2))} L`;
    return `₹${num.toLocaleString("en-IN")}`;
  };

  // ── Live Market Ticker State (Backend GET /api/indices-data) ──────────────
  const [selectedMarketIndex, setSelectedMarketIndex] = useState(DEFAULT_MARKET_INDEX);
  const [marketStocksRaw, setMarketStocksRaw] = useState([]);
  const [marketIndexSummary, setMarketIndexSummary] = useState(null);
  const [marketAdvance, setMarketAdvance] = useState(null);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketRefreshing, setMarketRefreshing] = useState(false);
  const [marketError, setMarketError] = useState(null);
  const [marketFeedTimeRaw, setMarketFeedTimeRaw] = useState(null);
  const [marketLastUpdatedRaw, setMarketLastUpdatedRaw] = useState(null);
  const isMarketFetchingRef = useRef(false);
  const marketAbortRef = useRef(null);

  const effectivePartnerId = partner?.id || partnerId;

  const fetchMarketData = useCallback(
    async (symbolToFetch = selectedMarketIndex) => {
      if (!effectivePartnerId) return;
      if (isMarketFetchingRef.current) return;
      isMarketFetchingRef.current = true;

      const controller = new AbortController();
      marketAbortRef.current = controller;

      try {
        const token = localStorage.getItem("token");
        const config = {
          signal: controller.signal,
          timeout: 8000,
          params: {
            partnerId: Number(effectivePartnerId),
            symbol: symbolToFetch,
          },
          ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        };

        const response = await axios.get(`${API}/indices-data`, config);

        if (controller.signal.aborted) return;

        const resBody = response?.data;
        if (resBody?.success && Array.isArray(resBody.data)) {
          setMarketStocksRaw(resBody.data);
          setMarketIndexSummary(resBody.indexSummary || null);
          setMarketAdvance(resBody.advance || null);
          setMarketFeedTimeRaw(resBody.feedTime || null);
          setMarketLastUpdatedRaw(resBody.lastUpdated || null);
          setMarketError(
            resBody.stale
              ? resBody.error ||
              `Showing cached data for ${symbolToFetch} (upstream feed delayed).`
              : null
          );
        } else {
          setMarketError(
            resBody?.message || `Unable to fetch market data for ${symbolToFetch}.`
          );
        }
      } catch (err) {
        if (!axios.isCancel(err)) {
          setMarketError(
            err?.response?.data?.message ||
            err?.message ||
            `Unable to fetch market data for ${symbolToFetch}.`
          );
        }
      } finally {
        isMarketFetchingRef.current = false;
        setMarketLoading(false);
        setMarketRefreshing(false);
      }
    },
    [effectivePartnerId, selectedMarketIndex]
  );

  const handleManualMarketRefresh = useCallback(() => {
    if (!effectivePartnerId || isMarketFetchingRef.current) return;
    setMarketRefreshing(true);
    fetchMarketData(selectedMarketIndex);
  }, [effectivePartnerId, fetchMarketData, selectedMarketIndex]);

  const handleMarketIndexChange = (e) => {
    const nextIndex = e.target.value;
    marketAbortRef.current?.abort();
    isMarketFetchingRef.current = false;
    setSelectedMarketIndex(nextIndex);
    setMarketLoading(true);
    setMarketError(null);
  };

  useEffect(() => {
    if (!effectivePartnerId) return;

    const triggerInitialFetch = setTimeout(() => {
      fetchMarketData(selectedMarketIndex);
    }, 0);
    const intervalId = setInterval(() => {
      fetchMarketData(selectedMarketIndex);
    }, MARKET_REFRESH_INTERVAL_MS);

    return () => {
      clearTimeout(triggerInitialFetch);
      clearInterval(intervalId);
      marketAbortRef.current?.abort();
      isMarketFetchingRef.current = false;
    };
  }, [effectivePartnerId, selectedMarketIndex, fetchMarketData]);

  const { activeMarketItems, summaryBadge, activeUpdateIST } = useMemo(() => {
    const seenKeys = new Set();
    const parsedItems = [];

    marketStocksRaw.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const symbol = String(item.symbol || "").trim();
      const companyName = String(item.companyName || "").trim();
      const displayName = companyName || symbol;
      const price = parseMarketNumber(item.lastPrice);
      if (!displayName || price === null) return;

      const normSymbol = normalizeMarketSymbol(symbol || displayName);
      if (!normSymbol || seenKeys.has(normSymbol)) return;
      seenKeys.add(normSymbol);

      const change = parseMarketNumber(item.change);
      const pct = parseMarketNumber(item.pChange);
      const trend = resolveMarketTrend(change, pct, item.direction);

      const tooltipParts = [
        item.industry ? `Industry: ${item.industry}` : null,
        item.open !== null && item.open !== undefined
          ? `Open: ${formatIndianPrice(item.open)}`
          : null,
        item.previousClose !== null && item.previousClose !== undefined
          ? `Prev Close: ${formatIndianPrice(item.previousClose)}`
          : null,
        item.dayHigh || item.dayLow
          ? `Day Range: ${formatIndianPrice(item.dayLow)} – ${formatIndianPrice(item.dayHigh)}`
          : null,
        item.yearHigh || item.yearLow
          ? `52W: ${formatIndianPrice(item.yearLow)} – ${formatIndianPrice(item.yearHigh)}`
          : null,
        item.perChange30d !== null && item.perChange30d !== undefined
          ? `30D: ${formatSignedPercentChange(item.perChange30d)}`
          : null,
        item.perChange365d !== null && item.perChange365d !== undefined
          ? `1Y: ${formatSignedPercentChange(item.perChange365d)}`
          : null,
        item.totalTradedVolume
          ? `Vol: ${Number(parseMarketNumber(item.totalTradedVolume) || 0).toLocaleString("en-IN")}`
          : null,
      ].filter(Boolean);

      parsedItems.push({
        uid: `nse-${normSymbol}`,
        kind:
          normSymbol === normalizeMarketSymbol(selectedMarketIndex)
            ? "index"
            : "stock",
        title: displayName,
        symbol: symbol && companyName && symbol !== companyName ? symbol : null,
        priceFormatted: formatIndianPrice(price),
        changeFormatted: formatSignedPriceChange(change),
        percentFormatted: formatSignedPercentChange(pct),
        trend,
        tooltip: tooltipParts.join(" · "),
      });
    });

    const summaryPrice = parseMarketNumber(marketIndexSummary?.lastPrice);
    const summaryChange = parseMarketNumber(marketIndexSummary?.change);
    const summaryPct = parseMarketNumber(marketIndexSummary?.pChange);
    const computedSummary =
      marketIndexSummary && summaryPrice !== null
        ? {
          name: marketIndexSummary.name || selectedMarketIndex,
          priceFormatted: formatIndianPrice(summaryPrice),
          changeFormatted: formatSignedPriceChange(summaryChange),
          percentFormatted: formatSignedPercentChange(summaryPct),
          trend: resolveMarketTrend(
            summaryChange,
            summaryPct,
            marketIndexSummary.direction
          ),
          advance: marketAdvance,
        }
        : null;

    let latestFeedDate =
      parseMarketTimestamp(marketFeedTimeRaw) ||
      parseMarketTimestamp(marketIndexSummary?.lastUpdateTime);
    for (const item of marketStocksRaw) {
      const candidate = parseMarketTimestamp(item?.lastUpdateTime);
      if (candidate && (!latestFeedDate || candidate.getTime() > latestFeedDate.getTime())) {
        latestFeedDate = candidate;
      }
    }

    return {
      activeMarketItems: parsedItems,
      summaryBadge: computedSummary,
      activeUpdateIST:
        formatISTTimestamp(latestFeedDate) ||
        formatISTTimestamp(marketLastUpdatedRaw),
    };
  }, [
    marketStocksRaw,
    marketIndexSummary,
    marketAdvance,
    selectedMarketIndex,
    marketFeedTimeRaw,
    marketLastUpdatedRaw,
  ]);

  const activeTickerDurationSec = Math.max(
    24,
    Math.round(activeMarketItems.length * 3.5)
  );

  // Fetch Partner Profile
  const fetchPartnerProfile = async (pId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/partner`,
        { id: pId },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (response.data) setPartner(response.data);
    } catch (error) {
      console.error("Failed to fetch partner data:", error);
    }
  };

  // Sort tasks so PENDING tasks appear first, and COMPLETED tasks move to the bottom
  const sortTasksList = (list) => {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      const aComp = String(a?.status || "").toUpperCase() === "COMPLETED" ? 1 : 0;
      const bComp = String(b?.status || "").toUpperCase() === "COMPLETED" ? 1 : 0;
      if (aComp !== bComp) return aComp - bComp;

      // Within same status, sort by remindAt ASC
      const aTime = a?.remindAt ? new Date(a.remindAt).getTime() : Infinity;
      const bTime = b?.remindAt ? new Date(b.remindAt).getTime() : Infinity;
      if (aTime !== bTime) return aTime - bTime;

      return Number(b?.task_id || b?.id || 0) - Number(a?.task_id || a?.id || 0);
    });
  };

  // Fetch Personal Tasks (router.post('/partner/tasks', getAllTasksByPartnerIdController))
  const fetchPartnerTasks = async (pId, showLoading = false) => {
    if (!pId) return;
    try {
      if (showLoading) setPartnerTasksLoading(true);
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/partner/tasks`,
        { partner_id: Number(pId), id: Number(pId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (Array.isArray(response.data)) {
        const valid = response.data.filter((t) => t && (t.id != null || t.task_id != null));
        setPartnerTasks(sortTasksList(valid));
      } else {
        setPartnerTasks([]);
      }
    } catch (error) {
      console.error("Failed to fetch partner tasks:", error);
      setPartnerTasks([]);
    } finally {
      if (showLoading) setPartnerTasksLoading(false);
    }
  };

  // Fetch Total AUM, SIP & Leads Count (router.post('/partner/total-lumpsum-sip'))
  const fetchPipelineSummary = async (pId) => {
    if (!pId) return;
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/partner/total-lumpsum-sip`,
        { partner_id: Number(pId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (response.data?.success && response.data?.data) {
        const { total_aum = 0, total_sip = 0, total_leads = 0 } = response.data.data;
        setPipelineSummary({
          total_aum: Number(total_aum) || 0,
          total_sip: Number(total_sip) || 0,
          total_leads: Number(total_leads) || 0,
        });
      }
    } catch (error) {
      console.error("Failed to fetch pipeline AUM and SIP:", error);
    }
  };

  // Fetch Waiting on Clients Count (router.post('/partner/get-waitingonclient', getWaitingOnLeadsController))
  const fetchWaitingOnClients = async (pId) => {
    if (!pId) return;
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/partner/get-waitingonclient`,
        { partner_id: Number(pId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (response.data?.success && response.data?.data) {
        setWaitingOnClientsCount(Number(response.data.data.count ?? 0));
      } else {
        setWaitingOnClientsCount(0);
      }
    } catch (error) {
      console.error("Failed to fetch waiting on clients count:", error);
      setWaitingOnClientsCount(0);
    }
  };

  // Fetch Lead Tasks (router.post('/partner/leads/tasks', getAllLeadTaskByPartnerIdController))
  const fetchLeadTasks = async (pId, showLoading = false) => {
    if (!pId) return;
    fetchWaitingOnClients(pId);
    try {
      if (showLoading) setLeadTasksLoading(true);
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API}/partner/leads/tasks`,
        { id: Number(pId), partner_id: Number(pId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      if (Array.isArray(response.data)) {
        const valid = response.data.filter((t) => t && (t.task_id != null || t.id != null));
        setLeadTasks(sortTasksList(valid));
      } else {
        setLeadTasks([]);
      }
    } catch (error) {
      console.error("Failed to fetch lead tasks:", error);
      setLeadTasks([]);
    } finally {
      if (showLoading) setLeadTasksLoading(false);
    }
  };

  // Fetch Leads List for dropdown
  const fetchLeadsList = async (pId) => {
    try {
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const [prospectsRes, clientsRes] = await Promise.allSettled([
        axios.post(`${API}/partner/leads/prospects`, { partner_id: Number(pId) }, headers),
        axios.post(`${API}/partner/leads/clients`, { partner_id: Number(pId) }, headers),
      ]);

      let combined = [];
      if (prospectsRes.status === "fulfilled" && Array.isArray(prospectsRes.value.data)) {
        combined = [...combined, ...prospectsRes.value.data];
      }
      if (clientsRes.status === "fulfilled" && Array.isArray(clientsRes.value.data)) {
        combined = [...combined, ...clientsRes.value.data];
      }

      // Deduplicate by lead id
      const map = new Map();
      combined.forEach((item) => {
        if (item && item.id && !map.has(item.id)) {
          map.set(item.id, item);
        }
      });
      setLeadsList(Array.from(map.values()));
    } catch (err) {
      console.error("Failed to fetch leads for dropdown:", err);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    let id;
    if (token) {
      try {
        const decoded = jwtDecode(token);
        id = decoded?.partnerId || decoded?.id;
      } catch (err) {
        console.error("Token decode error:", err);
      }
    }
    setPartnerId(id);
    fetchPartnerProfile(id);
    fetchPartnerTasks(id, true);
    fetchLeadTasks(id, true);
    fetchLeadsList(id);
    fetchPipelineSummary(id);
  }, []);

  // Toggle Partner Task status
  const handleTogglePartnerTask = async (task) => {
    const isComp = String(task.status).toUpperCase() === "COMPLETED";
    const nextStatus = isComp ? "PENDING" : "COMPLETED";
    const targetTaskId = Number(task.id);
    const pId = Number(task.partner_id || partnerId);

    // Instant optimistic update with immediate re-sort (COMPLETED drops to bottom immediately)
    setPartnerTasks((prev) => {
      const updated = prev.map((t) =>
        Number(t.id) === targetTaskId ? { ...t, status: nextStatus } : t
      );
      return sortTasksList(updated);
    });

    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API}/partner/task/update`,
        {
          id: targetTaskId,
          partner_id: pId,
          task_name: task.task_name,
          task: task.task || task.task_name,
          status: nextStatus,
          remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
          task_category: task.task_category || "BD",
        },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      // Re-fetch in background without full-page reload
      await fetchPartnerTasks(pId, false);
    } catch (err) {
      console.error("Failed to update partner task:", err);
      fetchPartnerTasks(pId, false);
    }
  };

  // Toggle Lead Task status
  const handleToggleLeadTask = async (task) => {
    const isComp = String(task.status).toUpperCase() === "COMPLETED";
    const nextStatus = isComp ? "PENDING" : "COMPLETED";
    const targetTaskId = Number(task.task_id || task.id);
    const pId = Number(task.partner_id || partnerId);
    const lId = Number(task.lead_id);

    // Instant optimistic update with immediate re-sort (COMPLETED drops to bottom immediately)
    setLeadTasks((prev) => {
      const updated = prev.map((t) =>
        Number(t.task_id || t.id) === targetTaskId ? { ...t, status: nextStatus } : t
      );
      return sortTasksList(updated);
    });

    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API}/partner/lead/task/update`,
        {
          task_id: targetTaskId,
          lead_id: lId,
          partner_id: pId,
          task_name: task.task_name || task.task,
          task: task.task || task.task_name,
          who: task.who || "ME",
          task_category: task.task_category || "BD",
          status: nextStatus,
          remindAt: toLocalDateStr(task.remindAt) || toLocalDateStr(new Date()),
        },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
      // Re-fetch in background without full-page reload
      await fetchLeadTasks(pId, false);
    } catch (err) {
      console.error("Failed to update lead task:", err);
      fetchLeadTasks(pId, false);
    }
  };

  // Delete Personal Partner Task
  const handleDeletePartnerTask = async (taskId) => {
    try {
      setPartnerTasks((prev) => prev.filter((t) => Number(t.id) !== Number(taskId)));
      const token = localStorage.getItem("token");
      await axios.post(
        `${API}/partner/task/delete`,
        { id: Number(taskId), partner_id: Number(partnerId) },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
    } catch (err) {
      console.error("Failed to delete partner task:", err);
      fetchPartnerTasks(partnerId);
    }
  };

  // Delete Client/Prospect Lead Task
  const handleDeleteLeadTask = async (task) => {
    const tId = task.task_id || task.id;
    try {
      setLeadTasks((prev) => prev.filter((t) => Number(t.task_id || t.id) !== Number(tId)));
      const token = localStorage.getItem("token");
      await axios.post(
        `${API}/partner/lead/task/delete`,
        {
          task_id: Number(tId),
          lead_id: Number(task.lead_id),
          partner_id: Number(task.partner_id || partnerId),
        },
        token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      );
    } catch (err) {
      console.error("Failed to delete lead task:", err);
      fetchLeadTasks(partnerId);
    }
  };

  // Create new task (Personal or Client/Prospect)
  const handleCreateTask = async (e) => {
    if (e) e.preventDefault();
    if (!newTaskName.trim()) return;
    if (!targetType) return;

    try {
      setIsSubmittingTask(true);
      const token = localStorage.getItem("token");
      const headers = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const dueDate = toLocalDateStr(newTaskDue) || toLocalDateStr(new Date());

      if (targetType === "personal") {
        // Personal to-do: router.post('/partner/task/create', createTaskByPartnerIdController)
        await axios.post(
          `${API}/partner/task/create`,
          {
            partner_id: Number(partnerId),
            task_name: newTaskName.trim(),
            task: newTaskDesc.trim() || newTaskName.trim(),
            remindAt: dueDate,
            task_category: newTaskCategory || "BD",
          },
          headers
        );
        await fetchPartnerTasks(partnerId);
      } else {
        // Client / Prospect to-do: router.post('/partner/lead/task/create', createTaskByPartnerIdandLeadIdController)
        await axios.post(
          `${API}/partner/lead/task/create`,
          {
            partner_id: Number(partnerId),
            lead_id: Number(targetType),
            task_name: newTaskName.trim(),
            task: newTaskDesc.trim() || newTaskName.trim(),
            who: newTaskWho || "ME",
            task_category: newTaskCategory || "BD",
            status: "PENDING",
            remindAt: dueDate,
          },
          headers
        );
        await fetchLeadTasks(partnerId);
      }

      setNewTaskName("");
      setNewTaskDesc("");
      setTargetType("personal");
      setNewTaskWho("ME");
      setNewTaskCategory("BD");
      closeAddTodoModal();
    } catch (error) {
      console.error("Failed to create task:", error);
    } finally {
      setIsSubmittingTask(false);
    }
  };

  // Calculate overdue / due info
  const getDueInfo = (remindAt, status) => {
    if (String(status || "").toUpperCase() === "COMPLETED") return { text: "Completed", isOverdue: false };
    if (!remindAt) return null;
    try {
      const dateStr = toLocalDateStr(remindAt);
      if (!dateStr) return null;
      const [year, month, day] = dateStr.split("-").map(Number);
      const dueDay = new Date(year, month - 1, day);
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const diffTime = dueDay.getTime() - today.getTime();
      const diffDays = Math.round(diffTime / (1000 * 3600 * 24));

      if (diffDays < 0) {
        const daysOverdue = Math.abs(diffDays);
        return {
          text: `Overdue · ${daysOverdue} ${daysOverdue === 1 ? "day" : "days"}`,
          isOverdue: true,
        };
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

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const partnerName = partner?.entity_name
    ? partner.entity_name.trim().split(" ")[0]
    : "Partner";

  const openPartnerTasks = partnerTasks.filter(
    (t) => String(t.status || "").toUpperCase() !== "COMPLETED"
  );
  const openLeadTasks = leadTasks.filter(
    (t) => String(t.status || "").toUpperCase() !== "COMPLETED"
  );
  const totalOpenTasks = openPartnerTasks.length + openLeadTasks.length;

  if (selectedLeadId) {
    return (
      <ProspectClientProfile
        leadId={selectedLeadId}
        prospectId={selectedLeadId}
        onBack={() => {
          setSelectedLeadId(null);
          fetchLeadTasks(partnerId);
          fetchPartnerTasks(partnerId);
        }}
      />
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-6 lg:p-8 poppins-sans text-black">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* ── Live Market Ticker Carousel ─────────────────────────────────── */}
        <div className="bg-white border border-slate-200 rounded-none shadow-2xs overflow-hidden">
          <style>{`
            @keyframes market-ticker-scroll {
              0% {
                transform: translate3d(0, 0, 0);
              }
              100% {
                transform: translate3d(-50%, 0, 0);
              }
            }
            .market-ticker-viewport {
              overflow: hidden;
              position: relative;
              width: 100%;
            }
            .market-ticker-track {
              display: flex;
              width: max-content;
              will-change: transform;
              animation: market-ticker-scroll var(--ticker-duration, 90s) linear infinite;
            }
            .market-ticker-viewport:hover .market-ticker-track,
            .market-ticker-viewport:focus-within .market-ticker-track {
              animation-play-state: paused;
            }
            @media (prefers-reduced-motion: reduce) {
              .market-ticker-track {
                animation: none;
                width: 100%;
                overflow-x: auto;
              }
              .market-ticker-duplicate {
                display: none;
              }
            }
          `}</style>

          {/* Header Bar */}
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${activeMarketItems.length > 0 && !marketError
                      ? "bg-emerald-500"
                      : activeMarketItems.length > 0
                        ? "bg-[#D4AF37]"
                        : "bg-slate-300"
                    }`}
                />
                <h2 className="pt-serif text-[16px] font-bold text-black tracking-tight">
                  TieVista Pulse
                </h2>
              </div>

              {/* Categorized NSE Index Parameter Dropdown */}
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Select NSE market index"
                  value={selectedMarketIndex}
                  onChange={handleMarketIndexChange}
                  className="max-w-[260px] sm:max-w-[320px] bg-white border border-slate-200 hover:border-[#D4AF37] focus:border-[#D4AF37] focus:outline-none rounded-none px-3 py-1.5 text-[12px] font-semibold text-black shadow-2xs cursor-pointer transition-colors"
                >
                  {NSE_INDEX_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                {activeMarketItems.length > 0 && (
                  <span className="text-[10.5px] px-2 py-1 leading-none rounded-full bg-[#D4AF37]/20 text-black font-bold">
                    {activeMarketItems.length}
                  </span>
                )}
              </div>

              {/* Selected Index Summary Pill */}
              {summaryBadge && (
                <div className="hidden md:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-none px-3 py-1 text-[11.5px] tabular-nums">
                  <span className="font-bold text-black">{summaryBadge.priceFormatted}</span>
                  <span
                    className={`font-semibold ${summaryBadge.trend === "up"
                        ? "text-emerald-700"
                        : summaryBadge.trend === "down"
                          ? "text-red-700"
                          : "text-slate-600"
                      }`}
                  >
                    {summaryBadge.changeFormatted} ({summaryBadge.percentFormatted})
                  </span>
                  {summaryBadge.advance && (
                    <span className="text-[10.5px] text-slate-500 border-l border-slate-200 pl-2">
                      A:{summaryBadge.advance.advances ?? 0} · D:
                      {summaryBadge.advance.declines ?? 0}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {activeUpdateIST && (
                <span className="text-[11.5px] text-black/65 font-medium">
                  Updated: <span className="text-black font-semibold">{activeUpdateIST}</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleManualMarketRefresh}
                disabled={!effectivePartnerId || marketLoading || marketRefreshing}
                className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-black hover:text-[#D59D1C] border border-slate-200 hover:border-[#D4AF37] rounded-none px-2.5 py-1 bg-white transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh market feed (auto-refreshes every 8 seconds)"
              >
                <RefreshCw
                  className={`w-3 h-3 ${marketLoading || marketRefreshing ? "animate-spin text-[#D4AF37]" : ""
                    }`}
                />
                <span>{marketRefreshing ? "Refreshing" : "Refresh"}</span>
              </button>
            </div>
          </div>

          {/* Non-intrusive Stale / Error Banner when cached cards are still shown */}
          {marketError && activeMarketItems.length > 0 && (
            <div className="px-4 sm:px-5 py-2 bg-amber-50/70 border-b border-amber-200/70 flex items-center gap-2 text-[11.5px] text-amber-950 font-medium">
              <AlertCircle className="w-3.5 h-3.5 text-[#D59D1C] shrink-0" />
              <span>
                Showing last available data · {marketError}
              </span>
            </div>
          )}

          {/* Body: Loading / Error / Empty / Seamless Carousel */}
          <div className="p-3.5 sm:p-4">
            {!effectivePartnerId ? (
              <div className="py-5 text-center text-[13px] text-black/60 font-medium">
                Partner authentication required to load market prices.
              </div>
            ) : marketLoading && activeMarketItems.length === 0 ? (
              <div className="flex items-stretch gap-3 overflow-hidden">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="min-w-[195px] h-[94px] rounded-none border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between animate-pulse shrink-0"
                  >
                    <div className="h-3 w-28 bg-slate-200 rounded-none" />
                    <div className="h-5 w-24 bg-slate-200 rounded-none" />
                    <div className="h-3 w-32 bg-slate-200 rounded-none" />
                  </div>
                ))}
              </div>
            ) : activeMarketItems.length === 0 && marketError ? (
              <div className="rounded-none border border-amber-200 bg-amber-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-[12.5px] text-slate-800">
                  <AlertCircle className="w-4 h-4 text-[#D59D1C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-black">
                      Unable to load {selectedMarketIndex} feed
                    </p>
                    <p className="text-slate-700 mt-0.5 leading-relaxed">
                      {marketError}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleManualMarketRefresh}
                  className="bg-white border border-[#D4AF37] hover:bg-[#F3D34F]/20 text-black text-[12px] font-semibold px-3 py-1.5 rounded-none shrink-0 cursor-pointer transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : activeMarketItems.length === 0 ? (
              <div className="py-5 text-center text-[13px] text-black/60 font-medium">
                No market records available for {selectedMarketIndex} right now.
              </div>
            ) : (
              <div
                className="market-ticker-viewport"
                role="region"
                aria-label={`${selectedMarketIndex} market ticker carousel`}
              >
                <div className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-white to-transparent z-10" />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-white to-transparent z-10" />

                <div
                  key={selectedMarketIndex}
                  className="market-ticker-track"
                  style={{ "--ticker-duration": `${activeTickerDurationSec}s` }}
                >
                  {[false, true].map((isDuplicate) => (
                    <div
                      key={isDuplicate ? "dup" : "primary"}
                      aria-hidden={isDuplicate ? "true" : undefined}
                      className={`flex items-stretch gap-3 pr-3 shrink-0 ${isDuplicate ? "market-ticker-duplicate" : ""
                        }`}
                    >
                      {activeMarketItems.map((item) => {
                        const isUp = item.trend === "up";
                        const isDown = item.trend === "down";
                        const TrendIcon = isUp
                          ? TrendingUp
                          : isDown
                            ? TrendingDown
                            : Minus;
                        const deltaColor = isUp
                          ? "text-emerald-700"
                          : isDown
                            ? "text-red-700"
                            : "text-slate-600";
                        const badgeStyle = isUp
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : isDown
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-slate-100 text-slate-600 border-slate-200";

                        return (
                          <div
                            key={`${isDuplicate ? "d-" : "p-"}${item.uid}`}
                            title={item.tooltip || item.title}
                            className="min-w-[195px] max-w-[235px] rounded-none border border-slate-200 bg-slate-50/50 hover:bg-[#FFFDF5] hover:border-[#D4AF37]/70 transition-colors px-3.5 py-2.5 flex flex-col justify-between gap-1.5 shrink-0"
                          >
                            {/* Top: Name & Symbol / Index badge */}
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11.5px] font-bold text-black uppercase tracking-wide truncate">
                                {item.title}
                              </span>
                              {item.kind === "index" ? (
                                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-none bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-black uppercase shrink-0 leading-none">
                                  Index
                                </span>
                              ) : item.symbol ? (
                                <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded-none bg-white border border-slate-200 text-slate-700 uppercase shrink-0 leading-none">
                                  {item.symbol}
                                </span>
                              ) : null}
                            </div>

                            {/* Middle: Current Price in ₹ */}
                            <div className="text-[17px] sm:text-[18px] font-bold text-black tracking-tight tabular-nums leading-tight" style={{ fontFamily: "Lora, serif" }}>
                              {item.priceFormatted}
                            </div>

                            {/* Bottom: Absolute Change | % Change + Direction */}
                            <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold tabular-nums">
                              <span className={`${deltaColor} truncate`}>
                                {item.changeFormatted}
                                <span className="text-slate-300 mx-1">|</span>
                                {item.percentFormatted}
                              </span>
                              <span
                                className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-none border shrink-0 leading-none ${badgeStyle}`}
                                aria-label={
                                  isUp ? "Up" : isDown ? "Down" : "Unchanged"
                                }
                                title={
                                  isUp ? "Positive" : isDown ? "Negative" : "Unchanged"
                                }
                              >
                                <TrendIcon className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hero / Welcome Card */}
        <div
          className="bg-white rounded-none border border-slate-200 p-6 sm:p-7 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-5 relative overflow-hidden"
          style={{
            backgroundImage:
              "linear-gradient(to right, #edf2f7 1.5px, transparent 1.5px), linear-gradient(to bottom, #edf2f7 1.5px, transparent 1.5px)",
            backgroundSize: "24px 24px",
          }}
        >
          <div>
            <p className="text-[11px] sm:text-[12px] font-bold tracking-[0.16em] uppercase text-black/70 mb-1.5 poppins-sans">
              {formattedDate}
            </p>
            <h1 className="pt-serif text-[30px] sm:text-[34px] font-bold text-black leading-tight mb-1.5 tracking-tight">
              {getGreeting()}, {partnerName}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-black font-medium poppins-sans">
              1 meeting · {totalOpenTasks} to-dos due · 1 form awaiting signature
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              id="to-do"
              data-ai-target="to-do"
              type="button"
              onClick={() => setShowAddModal(true)}
              className="bg-white hover:bg-[#F3D34F]/20 text-black border border-[#D59D1C] rounded-none px-4 py-2.5 text-[14px] font-semibold flex items-center gap-2 shadow-2xs transition-colors cursor-pointer poppins-sans"
            >
              <NotebookText className="w-4 h-4 text-black" strokeWidth={2} />
              <span>+ Add to-do</span>
            </button>

            <button
              type="button"
              className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black border border-[#D59D1C] rounded-none px-4 py-2.5 text-[14px] font-bold flex items-center gap-2 shadow-2xs transition-colors cursor-pointer poppins-sans"
            >
              <NotebookText className="w-4 h-4 text-black" strokeWidth={2} />
              <span>Log a meeting</span>
            </button>
          </div>
        </div>

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-none border border-slate-200 p-5 shadow-2xs flex flex-col justify-between min-h-[135px]">
            <span className="text-[13px] font-semibold text-black poppins-sans">Meetings today</span>
            <span className="pt-serif text-[32px] font-bold text-black leading-none my-2">1</span>
            <span className="text-[12px] text-black/70 font-medium poppins-sans">1 in-person meeting</span>
          </div>
          <div className="bg-white rounded-none border border-slate-200 p-5 shadow-2xs flex flex-col justify-between min-h-[135px]">
            <span className="text-[13px] font-semibold text-black poppins-sans">To-dos due</span>
            <span className="pt-serif text-[32px] font-bold text-black leading-none my-2">{totalOpenTasks}</span>
            <span className="text-[12px] text-black font-semibold poppins-sans">
              {openLeadTasks.length} client · {openPartnerTasks.length} personal
            </span>
          </div>
          <div className="bg-white rounded-none border border-slate-200 p-5 shadow-2xs flex flex-col justify-between min-h-[135px]">
            <span className="text-[13px] font-semibold text-black poppins-sans">Waiting on clients</span>
            <span className="pt-serif text-[32px] font-bold text-black leading-none my-2">{waitingOnClientsCount}</span>
            <span className="text-[12px] text-black/70 font-medium poppins-sans">5 documents · 1 form</span>
          </div>
          <div className="bg-white rounded-none border border-slate-200 p-5 shadow-2xs flex flex-col justify-between min-h-[135px]">
            <span className="text-[13px] font-semibold text-black poppins-sans">Needs attention</span>
            <span className="pt-serif text-[32px] font-bold text-black leading-none my-2">6</span>
            <span className="text-[12px] text-black/70 font-medium poppins-sans">KYC, expiries, quiet prospects</span>
          </div>
          <div className="bg-white rounded-none border border-slate-200 p-5 shadow-2xs flex flex-col justify-between min-h-[135px]">
            <span className="text-[13px] font-semibold text-black poppins-sans">
              Active pipeline · {pipelineSummary.total_leads}{" "}
              {pipelineSummary.total_leads === 1 ? "prospect" : "prospects"}
            </span>
            <span style={{ fontFamily: 'Laura, serif' }} className="text-[26px] sm:text-[28px] font-bold text-black leading-none my-2 tracking-tight">
              {formatIndianCurrencyShort(pipelineSummary.total_aum)}
            </span>
            <span className="text-[12px] text-black/70 font-medium poppins-sans">
              + {formatIndianCurrencyShort(pipelineSummary.total_sip)}/mo in SIPs
            </span>
          </div>
        </div>

        {/* ── Main Dashboard Content (Two Columns Layout Below KPI Cards) ─────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start mt-2">

          {/* ═══════════════════════════════════════════════════════════════════
              LEFT COLUMN: Today's Meetings + My to-dos
          ═══════════════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-7 flex flex-col gap-5">

            {/* 1. Today's meetings Card */}
            <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h2 className="pt-serif font-bold text-[18px] text-black">Today's meetings</h2>
                  <span className="text-[13px] font-semibold text-black/60">1</span>
                </div>
                <button
                  type="button"
                  className="flex items-center gap-1.5 text-[12.5px] font-semibold text-black hover:text-[#D59D1C] cursor-pointer transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-black" />
                  <span>Schedule</span>
                </button>
              </div>

              {/* Meeting Item Box */}
              <div className="border border-[#E0B12D]/40 bg-[#F3D34F]/10 rounded-none p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col shrink-0 min-w-[70px]">
                    <span className="pt-serif font-bold text-[14px] text-black">Any time</span>
                    <span className="text-[11.5px] text-black/70 font-medium">In person · 60m</span>
                  </div>
                  <div className="h-9 w-px bg-[#E0B12D]/40 hidden sm:block" />
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[14.5px] text-black">Arvind Rao</span>
                      <span className="border border-[#D59D1C] bg-[#F5D958]/40 text-black text-[10.5px] font-bold px-2 py-0.5 rounded-none leading-none">
                        NRI · Singapore
                      </span>
                    </div>
                    <span className="text-[12px] text-black/70 font-medium mt-0.5">Meeting</span>
                  </div>
                </div>

                <div className="shrink-0">
                  <span className="bg-[#F5D958] border border-[#D59D1C] text-black text-[11px] font-bold px-3 py-1 rounded-full shadow-2xs">
                    Notes logged
                  </span>
                </div>
              </div>

              {/* NEXT 7 DAYS Section */}
              <div className="mt-5">
                <p className="text-[11px] font-bold tracking-wider uppercase text-black/60 mb-2.5">
                  NEXT 7 DAYS
                </p>
                <div className="flex items-center justify-between py-2.5 border-t border-slate-100">
                  <div className="flex flex-col">
                    <span className="font-semibold text-[13.5px] text-black">
                      Arvind Rao <span className="font-normal text-black/60">· In person</span>
                    </span>
                    <span className="text-[12px] text-black/70 font-medium mt-0.5">
                      11 Nov, 11:00 am · Follow-up
                    </span>
                  </div>
                  <button
                    type="button"
                    className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black text-[12px] font-semibold px-3 py-1 rounded-none transition-colors cursor-pointer"
                  >
                    Brief
                  </button>
                </div>
                
              </div>
            </div>

            {/* 2. My to-dos Card (Using router.post('/partner/tasks')) */}
            <div
              id="my-task"
              data-ai-target="my-task"
              onClick={() => isMyTaskGlowing && clearPendingButtonAction()}
              className={`bg-white rounded-none border p-6 transition-all duration-300 ${
                isMyTaskGlowing
                  ? "border-[#E0B12D] ring-2 ring-[#E0B12D]/70 shadow-[0_0_24px_rgba(224,177,45,0.45)]"
                  : "border-slate-200 shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h2 className="pt-serif font-bold text-[18px] text-black">My to-dos</h2>
                  <span className="text-[13px] font-semibold text-black/60">
                    {openPartnerTasks.length} open
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black text-[12px] font-semibold px-3 py-1 rounded-none transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-black" />
                  <span>Add to-do</span>
                </button>
              </div>

              {partnerTasksLoading && partnerTasks.length === 0 ? (
                <div className="py-8 text-center text-black/60 text-[13px] font-medium">
                  Loading personal to-dos...
                </div>
              ) : partnerTasks.length === 0 ? (
                <div className="border border-dashed border-[#E0B12D]/40 bg-[#F3D34F]/10 rounded-none p-8 text-center text-black text-[13px] font-medium">
                  No personal to-dos yet. Click "+ Add to-do" to create one.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100">
                  {partnerTasks.map((task) => {
                    const isCompleted = String(task.status || "").toUpperCase() === "COMPLETED";
                    const dueInfo = getDueInfo(task.remindAt, task.status);
                    return (
                      <div
                        key={task.id}
                        className="py-3.5 flex items-start justify-between gap-3 group"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={() => handleTogglePartnerTask(task)}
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
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-none leading-none bg-[#F5D958]/40 border border-[#E0B12D] text-black">
                                Personal
                              </span>
                              {task.task_category && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-black">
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
                                className={`text-[12.5px] mt-0.5 leading-snug break-words ${isCompleted ? "line-through text-black/40" : "text-black/80"
                                  }`}
                              >
                                {task.task}
                              </span>
                            )}

                            {dueInfo && (
                              <span className="text-[11.5px] mt-1 font-medium text-black/70">
                                {dueInfo.text}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePartnerTask(task)}
                            className="border border-[#D59D1C] hover:bg-[#F3D34F]/20 text-black text-[11px] font-semibold px-2.5 py-1 rounded-none transition-colors cursor-pointer"
                          >
                            {isCompleted ? "Completed" : "Mark done"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePartnerTask(task.id)}
                            className="p-1 rounded-none hover:bg-red-50 text-red-500 cursor-pointer transition-colors"
                            title="Delete to-do"
                          >
                            <Trash color="red" className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════════════
              RIGHT COLUMN: Client / Prospect To-dos (router.post('/partner/leads/tasks'))
          ═══════════════════════════════════════════════════════════════════ */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-white rounded-none border border-slate-200 p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="pt-serif font-bold text-[18px] text-black">
                    Client/Prospect to-dos
                  </h2>
                  <span className="text-[13px] font-semibold text-black/60">
                    {openLeadTasks.length} open
                  </span>
                </div>
              </div>

              {/* OVERDUE subheader */}
              <div className="text-[11px] font-bold tracking-wider uppercase text-[#a32a2a] mb-2 pt-1">
                OVERDUE
              </div>

              {leadTasksLoading && leadTasks.length === 0 ? (
                <div className="py-8 text-center text-black/60 text-[13px] font-medium">
                  Loading client/prospect to-dos...
                </div>
              ) : leadTasks.length === 0 ? (
                <div className="border border-dashed border-[#E0B12D]/40 bg-[#F3D34F]/10 rounded-none p-8 text-center text-black text-[13px] font-medium">
                  No client or prospect to-dos found.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100">
                  {leadTasks.map((task) => {
                    const isCompleted = String(task.status || "").toUpperCase() === "COMPLETED";
                    const dueInfo = getDueInfo(task.remindAt, task.status);
                    return (
                      <div
                        key={task.task_id || task.id}
                        className="py-3 flex items-start justify-between gap-3 group"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={() => handleToggleLeadTask(task)}
                            className="mt-0.5 w-4 h-4 rounded-none border-slate-300 accent-[#E0B12D] focus:ring-0 cursor-pointer shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[13px] leading-snug break-words ${isCompleted
                                    ? "line-through text-black/40"
                                    : "text-black font-semibold"
                                  }`}
                              >
                                {task.task_name || task.task}
                              </span>
                              {task.who && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-[#F5D958]/40 border border-[#E0B12D] text-black">
                                  {task.who}
                                </span>
                              )}
                              {task.task_category && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-none leading-none bg-slate-100 border border-slate-300 text-black">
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

                            <div className="flex items-center gap-1.5 flex-wrap text-[12px] mt-0.5">
                              <span
                                onClick={() => {
                                  if (task.lead_id) {
                                    setSelectedLeadId(task.lead_id);
                                  }
                                }}
                                className="font-bold text-black underline hover:text-[#D59D1C] cursor-pointer"
                                title={`View ${task.lead_name || "lead"} profile`}
                              >
                                {task.lead_name || "Lead"}
                              </span>
                              {dueInfo && (
                                <span className="text-black/70 font-medium">
                                  · {dueInfo.text}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteLeadTask(task)}
                          className="p-1 rounded-none hover:bg-red-50 text-red-500 cursor-pointer transition-colors shrink-0"
                          title="Delete to-do"
                        >
                          <Trash color="red" className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── To-do Modal ──────────────────────────────────────── */}
        {isAddTodoOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs poppins-sans">
            <div className="bg-white rounded-none max-w-xl w-full p-6 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                <h3 className="pt-serif font-bold text-[18px] text-black">To-do</h3>
                <button
                  type="button"
                  onClick={closeAddTodoModal}
                  className="text-black hover:text-[#D59D1C] p-1 cursor-pointer rounded-none"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="flex flex-col gap-3.5 pt-4">

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1.5">
                    Category
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Business Development", value: "BD" },
                      { label: "Operations", value: "OPS" },
                      { label: "Portfolio Analysis", value: "PA" },
                      { label: "Others", value: "OT" },
                    ].map((cat) => {
                      const isSelected = newTaskCategory === cat.value;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => setNewTaskCategory(cat.value)}
                          className={`px-3 py-1.5 rounded-none text-[12px] font-semibold transition-all cursor-pointer border ${isSelected
                              ? "bg-[#E0B12D] text-black border-[#D59D1C] shadow-2xs font-bold"
                              : "bg-white text-black border-slate-200 hover:border-[#E0B12D] hover:bg-[#F3D34F]/15"
                            }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">
                    Select Client/Prospect/Personal <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value)}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] bg-white text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs cursor-pointer"
                    required
                  >
                    <option value="">Choose...</option>
                    <option value="personal">Personal</option>
                    {leadsList.map((lead) => (
                      <option key={lead.id} value={lead.id}>
                        {lead.lead_name}
                      </option>
                    ))}
                  </select>
                </div>

                {targetType && targetType !== "personal" && (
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
                )}

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">
                    Task name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Follow up on fund analysis"
                    value={newTaskName}
                    onChange={(e) => setNewTaskName(e.target.value)}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs"
                    required
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[12px] font-semibold text-black mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Details about this task"
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    className="w-full border border-slate-200 rounded-none px-3 py-2 text-[13px] text-black focus:outline-none focus:border-[#E0B12D] shadow-2xs resize-none"
                  />
                </div>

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

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeAddTodoModal}
                    className="px-4 py-2 border border-slate-200 rounded-none text-[13px] font-semibold text-black hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTask || !newTaskName.trim() || !targetType}
                    className="px-5 py-2 bg-[#E0B12D] hover:bg-[#D59D1C] text-black font-bold rounded-none text-[13px] cursor-pointer shadow-2xs disabled:opacity-50 transition-colors"
                  >
                    {isSubmittingTask ? "Adding..." : "Add to-do"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
