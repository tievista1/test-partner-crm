import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Bot, SendHorizontal, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { API } from "../../../api/api";
import VoiceInput from "../../utils/VoiceInput.jsx";

const formatDateValue = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTodayBanner = () => {
  const formatted = new Date()
    .toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();
  return `TODAY · ${formatted}`;
};

const PartnerChatbot = ({ onClose }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, voiceProcessing]);

  const getAuthConfig = () => {
    const token = localStorage.getItem("token");
    return {
      withCredentials: true,
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    };
  };

  const handleVoiceApiResult = (apiResponse) => {
    const result = apiResponse?.data || apiResponse;
    const rows =
      !result?.needsClarification && Array.isArray(result?.rows)
        ? result.rows.map((row) => ({
            task_name: row?.task_name ?? "-",
            task: row?.task ?? "-",
            task_category: row?.task_category ?? "-",
            createdAt: row?.createdAt ?? null,
            updatedAt: row?.updatedAt ?? null,
            status: row?.status ?? "PENDING",
            remindAt: row?.remindAt ?? null,
          }))
        : null;

    setMessages((prev) => [
      ...prev,
      {
        id: `ai-${Date.now()}`,
        role: "assistant",
        tag: result?.needsClarification ? "Needs Clarification" : "Task Update",
        tagTone: result?.needsClarification ? "plain" : "gold",
        rows,
        statusMessage: result?.message || null,
        clarificationQuestion: result?.clarificationQuestion || null,
      },
    ]);
  };

  const handleSendText = async (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;

    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", text: trimmed },
    ]);
    setInputText("");
    setIsSending(true);

    try {
      const response = await axios.post(
        `${API}/voice/process`,
        { text: trimmed },
        getAuthConfig()
      );
      handleVoiceApiResult(response.data);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          tag: "Error",
          tagTone: "plain",
          errorText:
            error.response?.data?.message ||
            "Unable to process your request right now.",
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#FAF9F5] border border-slate-200 rounded-none poppins-sans text-slate-900">
      {/* Optional Modal Top Bar when opened from Dashboard */}
      {onClose && (
        <div className="flex items-center justify-between px-6 py-3.5 bg-white border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#C8961E]" />
            <span className="text-sm font-bold text-slate-900">
              TieVista AI
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chatbot"
            className="p-1.5 rounded-none text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Scrollable Chat Feed */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-5">
        {/* Date Pill */}
        <div className="flex justify-center">
          <span className="inline-block bg-white border border-slate-200 px-3.5 py-1 rounded-none text-[11px] font-semibold tracking-[0.08em] text-slate-600 uppercase">
            {formatTodayBanner()}
          </span>
        </div>

        {messages.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-none p-5 text-center text-sm text-slate-500">
            Ask or speak a command to view, create, update, or delete your partner tasks.
          </div>
        )}

        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[82%] bg-[#FBF3D5] border border-[#E5C878] rounded-none px-5 py-3.5 text-sm text-slate-900 leading-relaxed">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="w-full max-w-[88%] bg-white border border-slate-200 rounded-none p-5 shadow-2xs">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#C8961E]" />
                    <span className="text-xs font-bold text-slate-900">
                      TieVista AI
                    </span>
                  </div>
                  {msg.tag && (
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-none ${
                        msg.tagTone === "gold"
                          ? "bg-[#FBF3D5] text-[#8E6607]"
                          : "text-slate-500"
                      }`}
                    >
                      {msg.tag}
                    </span>
                  )}
                </div>

                {/* Error Message */}
                {msg.errorText && (
                  <p className="mt-3 text-sm text-rose-700">{msg.errorText}</p>
                )}

                {/* Rich Intro Paragraph (Demo / Snapshot Cards) */}
                {msg.intro && (
                  <p className="mt-3.5 text-sm text-slate-800 leading-relaxed">
                    {msg.intro}
                    {msg.introBold && (
                      <strong className="font-bold text-slate-900">
                        {msg.introBold}
                      </strong>
                    )}
                    {msg.introSuffix}
                  </p>
                )}

                {/* Metric Boxes */}
                {msg.metrics && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {msg.metrics.map((metric) => (
                      <div
                        key={metric.label}
                        className="bg-[#FAF9F6] border border-slate-200 rounded-none p-3.5"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-[0.07em] text-slate-500">
                          {metric.label}
                        </p>
                        <p
                          className={`mt-1.5 font-bold text-slate-900 ${
                            metric.compactValue ? "text-base" : "text-xl"
                          }`}
                        >
                          {metric.value}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {metric.sub}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Talking Points */}
                {msg.bullets && (
                  <div className="mt-4">
                    {msg.bulletsTitle && (
                      <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-500 mb-2">
                        {msg.bulletsTitle}
                      </p>
                    )}
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-800">
                      {msg.bullets.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Overdue / Snapshot List Card */}
                {msg.listCard && (
                  <div className="mt-4 border border-slate-200 rounded-none bg-[#FAF9F6]">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-white">
                      <span className="text-xs font-bold text-slate-900">
                        {msg.listCard.title}
                      </span>
                      <span className="text-[11px] font-bold text-rose-700 uppercase">
                        {msg.listCard.badge}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-200/80">
                      {msg.listCard.items.map((item) => (
                        <div
                          key={item.title}
                          className="flex items-center justify-between gap-3 px-4 py-3 bg-white"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-rose-700 whitespace-nowrap">
                            {item.meta}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Task Output (only task_name, task, task_category, createdAt, updatedAt, status, remindAt) */}
                {(msg.clarificationQuestion || msg.statusMessage || msg.rows) && (
                  <div className="mt-3.5 space-y-3">
                    {msg.clarificationQuestion && (
                      <div className="flex items-start gap-2 bg-[#FBF3D5]/70 border border-[#E5C878] rounded-none px-3.5 py-2.5 text-xs text-slate-800">
                        <AlertTriangle className="w-4 h-4 text-[#8E6607] shrink-0 mt-0.5" />
                        <span>{msg.clarificationQuestion}</span>
                      </div>
                    )}

                    {msg.statusMessage && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{msg.statusMessage}</span>
                      </div>
                    )}

                    {Array.isArray(msg.rows) && (
                      <div className="border border-slate-200 rounded-none bg-white">
                        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 bg-[#FAF9F6]">
                          <span className="text-xs font-bold text-slate-900">
                            Tasks
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600">
                            {msg.rows.length} items
                          </span>
                        </div>
                        {msg.rows.length === 0 ? (
                          <p className="px-4 py-3 text-xs text-slate-500">
                            No tasks found.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-200 max-h-72 overflow-y-auto">
                            {msg.rows.map((row, idx) => (
                              <div
                                key={`${row.task_name}-${idx}`}
                                className="px-4 py-3 text-xs space-y-2"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="font-bold text-slate-900 text-[13px]">
                                      {row.task_name}
                                    </p>
                                    <p className="text-slate-600 mt-0.5">
                                      {row.task}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="bg-[#FAF9F6] border border-slate-200 px-2 py-0.5 rounded-none text-[11px] font-semibold text-slate-700">
                                      {row.task_category || "-"}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-none text-[11px] font-semibold border ${
                                        String(row.status).toUpperCase() === "COMPLETED"
                                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                          : "bg-[#FBF3D5] border-[#E5C878] text-[#8E6607]"
                                      }`}
                                    >
                                      {row.status || "PENDING"}
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                                  <div>
                                    <span className="font-semibold text-slate-700">Remind At:</span>{" "}
                                    {formatDateValue(row.remindAt)}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-slate-700">Created:</span>{" "}
                                    {formatDateValue(row.createdAt)}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-slate-700">Updated:</span>{" "}
                                    {formatDateValue(row.updatedAt)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {(isSending || voiceProcessing || voiceListening) && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-none px-4 py-2.5 text-xs font-medium text-slate-600">
              {voiceListening
                ? "Listening... speak now"
                : "WealthPartner AI is thinking..."}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Input Bar */}
      <form
        onSubmit={handleSendText}
        className="bg-white border-t border-slate-200 px-5 sm:px-8 py-4 shrink-0"
      >
        <div className="flex items-stretch border border-slate-300 bg-white rounded-none focus-within:border-[#D9A726]">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask anything about your clients, meetings, or pipeline..."
            className="flex-1 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
          />

          <VoiceInput
            variant="icon"
            onListeningChange={setVoiceListening}
            onLoadingChange={setVoiceProcessing}
            onTranscript={(spoken) => {
              setMessages((prev) => [
                ...prev,
                { id: `user-${Date.now()}`, role: "user", text: spoken },
              ]);
            }}
            onResult={(res, spoken) => {
              handleVoiceApiResult(res, spoken);
            }}
            onError={(errMsg) => {
              setMessages((prev) => [
                ...prev,
                {
                  id: `verr-${Date.now()}`,
                  role: "assistant",
                  tag: "Voice Error",
                  tagTone: "plain",
                  errorText: errMsg,
                },
              ]);
            }}
          />

          <button
            type="submit"
            disabled={isSending || !inputText.trim()}
            className="bg-[#D9A726] hover:bg-[#C6951C] text-slate-900 font-semibold px-5 py-2.5 rounded-none flex items-center gap-2 text-sm cursor-pointer disabled:opacity-60 transition-colors"
          >
            <span>Send</span>
            <SendHorizontal className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default PartnerChatbot;