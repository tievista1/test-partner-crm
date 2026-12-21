// STEP 11: Executes verified route navigation, route-scoped button actions, and AI cursor animation.
// DONE: Connected Socket.IO/HTTP navigation results to AICursor with path and button allowlists.
// NEXT: End-to-end verification of Socket.IO, AICursor movement/click, and ESLint/build.
// REFERENCE: Uses AssistantProvider.jsx, VoiceInput.jsx, AICursor.jsx, Dashboard.jsx, and useAuth.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, X } from "lucide-react";
import { useAuth } from "../../customHooks/useAuth";
import { useAssistant } from "./AssistantProvider";
import VoiceInput from "../../utils/VoiceInput";
import AICursor from "../../utils/AICursor";
import PartnerChatbot from "../../pages/PartnersPages/PartnerChatbot";

const ALLOWED_NAVIGATION_PATHS = new Set([
  "/partner/dashboard",
  "/partner/users",
  "/partner/pipeline",
]);

const ALLOWED_NAVIGATION_BUTTONS_FOR_ROUTES = {
  "/partner/dashboard": ["handleCreateTask", "showMyTask"],
};

const ALLOWED_BUTTON_ELEMENT_IDS = {
  handleCreateTask: "to-do",
  showMyTask: "my-task",
};

// Verify that the requested button action is explicitly allowlisted for the target route.
const isAllowedButtonForRoute = (routePath, buttonName) => {
  if (!routePath || !buttonName) return false;
  const allowed = ALLOWED_NAVIGATION_BUTTONS_FOR_ROUTES[routePath];
  if (Array.isArray(allowed)) return allowed.includes(buttonName);
  return allowed === buttonName;
};

// Navigate to verified partner routes, drive AICursor for allowed targets, and render voice controls.
const AssistantPartnerNavigation = () => {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();
  const {
    listening,
    processing,
    error,
    setError,
    clearError,
    lastCommand,
    statusMessage,
    navigationResult,
    clearNavigationResult,
    setPendingButtonAction,
    clearPendingButtonAction,
  } = useAssistant();
  const [cursorTask, setCursorTask] = useState(null);
  const [showChatbot, setShowChatbot] = useState(false);

  // Apply section highlight once AICursor reaches the target element.
  const handleCursorArrive = useCallback(() => {
    if (!cursorTask) return;
    if (cursorTask.button === "showMyTask") {
      setPendingButtonAction({ path: cursorTask.path, button: cursorTask.button });
    }
  }, [cursorTask, setPendingButtonAction]);

  // Clear cursor state and temporary section glow after AICursor finishes.
  const handleCursorComplete = useCallback(() => {
    if (cursorTask?.button === "showMyTask") {
      clearPendingButtonAction();
    }
    setCursorTask(null);
  }, [clearPendingButtonAction, cursorTask]);

  // Navigate only when the returned path and optional button belong to the frontend allowlists.
  useEffect(() => {
    if (!navigationResult?.success) return;

    const targetPath = navigationResult.path;
    const targetButton = navigationResult.button || null;

    if (!ALLOWED_NAVIGATION_PATHS.has(targetPath)) {
      setError("Command not allowed");
      clearNavigationResult();
      return;
    }

    if (targetButton) {
      if (!isAllowedButtonForRoute(targetPath, targetButton)) {
        setError("Command not allowed");
        clearNavigationResult();
        return;
      }

      const elementId = ALLOWED_BUTTON_ELEMENT_IDS[targetButton];
      if (elementId) {
        setTimeout(() => {
          setCursorTask({
            target: elementId,
            path: targetPath,
            button: targetButton,
            shouldClick: targetButton === "handleCreateTask",
          });
        }, 50);
      }
    }

    navigate(targetPath);
    clearNavigationResult();
  }, [clearNavigationResult, navigate, navigationResult, setError]);

  if (!isAuthenticated || role !== "partner") {
    return null;
  }

  return (
    <>
      <AICursor
        target={cursorTask?.target}
        shouldClick={Boolean(cursorTask?.shouldClick)}
        onArrive={handleCursorArrive}
        onComplete={handleCursorComplete}
      />

      <div className="fixed bottom-6 right-6 z-40 flex items-end gap-3 poppins-sans">
        <div className="max-w-xs bg-white border border-slate-200 rounded-none shadow-lg px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
              Voice Navigation
            </span>
            {(error || statusMessage) && (
              <button
                type="button"
                onClick={clearError}
                aria-label="Clear voice status"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <VoiceInput
            mode="navigation"
            placeholder='Say "open dashboard" or "open my-todo"'
          />

          {listening && (
            <p className="mt-1.5 text-[11px] font-medium text-rose-600">
              Listening...
            </p>
          )}
          {processing && (
            <p className="mt-1.5 text-[11px] font-medium text-amber-700">
              Processing command...
            </p>
          )}
          {lastCommand && !error && statusMessage && (
            <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
              {statusMessage}
            </p>
          )}
          {error && (
            <p className="mt-1.5 text-[11px] font-medium text-rose-600">
              {error}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowChatbot(true)}
          aria-label="Open TieVista AI Assistant"
          className="bg-[#E0B12D] hover:bg-[#D59D1C] text-black border border-[#C8961E] rounded-none px-4 py-3 shadow-lg flex items-center gap-2 font-bold text-sm cursor-pointer transition-colors shrink-0"
        >
          <Bot className="w-5 h-5 text-black" />
          <span>TieVista AI</span>
        </button>
      </div>

      {showChatbot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-4xl h-[85vh] rounded-none shadow-2xl overflow-hidden">
            <PartnerChatbot onClose={() => setShowChatbot(false)} />
          </div>
        </div>
      )}
    </>
  );
};

export default AssistantPartnerNavigation;
