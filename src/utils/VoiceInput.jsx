// STEP 1: Captures speech when the mic is on, converts it to text, and forwards it to AssistantProvider or custom handlers.
// DONE: Uses clean click-to-speak Web Speech API capture without background wake-word polling.
// NEXT: AssistantProvider.jsx sends captured text over Socket.IO or POST /api/voice/navigation.
// REFERENCE: Used by AssistantPartnerNavigation.jsx and PartnerChatbot.jsx.

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Mic, MicOff } from "lucide-react";
import { API } from "../../api/api";
import { AssistantContext } from "../provider/assistant/AssistantProvider";

// Render a microphone button that converts speech to text and dispatches voice commands.
export default function VoiceInput({
  endpoint = `${API}/voice/process`,
  lang = "en-IN",
  placeholder = "Click mic and speak",
  variant = "default",
  mode = "auto",
  onTranscript,
  onResult,
  onListeningChange,
  onLoadingChange,
  onError,
}) {
  const assistant = useContext(AssistantContext);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const recognitionRef = useRef(null);

  const shouldUseAssistant =
    mode === "navigation" || (mode === "auto" && !onResult && Boolean(assistant));

  // Abort active speech recognition if the component unmounts.
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
    };
  }, []);

  // Sync local listening state and optional parent/assistant listeners.
  const updateListeningState = useCallback(
    (nextListening) => {
      setListening(nextListening);
      onListeningChange?.(nextListening);
      if (shouldUseAssistant) {
        assistant?.setListening?.(nextListening);
      }
    },
    [assistant, onListeningChange, shouldUseAssistant]
  );

  // Stop the active speech recognition session.
  const stopRecording = () => {
    recognitionRef.current?.stop?.();
  };

  // Dispatch captured speech text either to AssistantProvider or the configured backend endpoint.
  const dispatchCapturedText = async (rawText) => {
    const text = String(rawText || "").trim();
    if (!text) return;

    setTranscript(text);
    onTranscript?.(text);

    if (shouldUseAssistant && assistant?.sendCommand) {
      await assistant.sendCommand(text);
      return;
    }

    setLoading(true);
    onLoadingChange?.(true);

    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        endpoint,
        { text },
        {
          withCredentials: true,
          ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        }
      );

      onResult?.(response.data, text);
    } catch (error) {
      console.error("Voice API error:", error);
      const msg = error.response?.data?.message || "Failed to process voice input.";
      setErrorMessage(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  };

  // Start Web Speech API capture and dispatch final text after stopping the mic.
  const startRecording = () => {
    if (listening) {
      stopRecording();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      const msg = "Speech recognition is not supported in this browser.";
      setErrorMessage(msg);
      onError?.(msg);
      if (shouldUseAssistant) assistant?.setError?.(msg);
      return;
    }

    setErrorMessage("");
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;

    // Handle recognition start event 
    recognition.onstart = () => {
      updateListeningState(true);
    };

    // Stop the mic on final speech result and forward captured text.
    recognition.onresult = async (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim() || "";
      stopRecording();
      updateListeningState(false);

      if (!text) return;
      await dispatchCapturedText(text);
    };

    // Ignore intentional aborts/silence and report real speech errors safely.
    recognition.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") {
        updateListeningState(false);
        return;
      }

      console.error("Speech recognition error:", event.error);
      const msg = `Voice error: ${event.error} Try Using Google Chrome`;
      setErrorMessage(msg);
      onError?.(msg);
      if (shouldUseAssistant) assistant?.setError?.(msg);
      updateListeningState(false);
    };

    // Reset listening state when recognition ends.
    recognition.onend = () => {
      updateListeningState(false);
      recognitionRef.current = null;
    };

    recognition.start();
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={startRecording}
        disabled={loading}
        title={listening ? "Stop recording" : "Speak using microphone"}
        aria-label={listening ? "Stop recording" : "Start voice recording"}
        className={`px-3 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          listening
            ? "text-rose-600 bg-rose-50"
            : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
        }`}
      >
        {listening ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3 poppins-sans">
      <button
        type="button"
        onClick={startRecording}
        disabled={loading}
        aria-label={listening ? "Stop recording" : "Start voice recording"}
        className={`p-3 rounded-full text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          listening
            ? "bg-rose-600 hover:bg-rose-700"
            : "bg-[#E0B12D] hover:bg-[#D59D1C] text-black"
        }`}
      >
        {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
      </button>

      <div className="min-w-0">
        <p className="text-sm text-slate-800 break-words">
          {transcript || placeholder}
        </p>
        {listening && (
          <span className="text-xs font-medium text-rose-600">Listening...</span>
        )}
        {loading && (
          <span className="text-xs font-medium text-amber-700">Processing...</span>
        )}
        {errorMessage && (
          <p className="text-xs text-rose-600 mt-0.5">{errorMessage}</p>
        )}
      </div>
    </div>
  );
}
