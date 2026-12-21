// STEP 10: Sends voice navigation JSON-RPC 2.0 requests and manages assistant voice state.
// DONE: Tracks listening, processing, error, lastCommand, and navigationResult across socket and HTTP POST fallback.
// NEXT: VoiceInput.jsx captures speech text and passes it here; AssistantPartnerNavigation.jsx executes navigation.
// REFERENCE: Uses SocketProvider.jsx, AuthContext, and POST /api/voice/navigation.

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";
import { useSocket } from "./SocketProvider";

// eslint-disable-next-line react-refresh/only-export-components
export const AssistantContext = createContext(null);

const SOCKET_RPC_TIMEOUT_MS = 5000;

// Sanitize control characters and trim voice command text on the client before sending.
const cleanVoiceText = (rawText) => {
  if (typeof rawText !== "string") return "";
  let cleaned = "";
  for (let i = 0; i < rawText.length; i += 1) {
    const code = rawText.charCodeAt(i);
    cleaned += code < 32 || code === 127 ? " " : rawText[i];
  }
  return cleaned.replace(/\s+/g, " ").trim();
};

// Emit a JSON-RPC 2.0 voice.navigate event over Socket.IO with a timeout fallback.
const emitVoiceNavigateSocket = (socket, rpcRequest) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Socket timeout"));
    }, SOCKET_RPC_TIMEOUT_MS);

    socket.emit("voice.navigate", rpcRequest, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });

// Provide voice assistant state and command dispatch to descendant components.
export const AssistantProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const { socket, connected } = useSocket();

  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [lastCommand, setLastCommand] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [navigationResult, setNavigationResult] = useState(null);
  const [pendingButtonAction, setPendingButtonAction] = useState(null);

  // Listen to server-pushed Socket.IO voice.navigation.result events.
  useEffect(() => {
    if (!socket) return undefined;

    const handleSocketResult = (rpcResponse) => {
      if (rpcResponse?.result?.success) {
        setNavigationResult(rpcResponse.result);
        setStatusMessage(
          rpcResponse.result.message || `Opened ${rpcResponse.result.path}`
        );
        setError(null);
      }
    };

    socket.on("voice.navigation.result", handleSocketResult);
    return () => {
      socket.off("voice.navigation.result", handleSocketResult);
    };
  }, [socket]);

  // Clear the pending navigation result after AssistantPartnerNavigation consumes it.
  const clearNavigationResult = useCallback(() => {
    setNavigationResult(null);
  }, []);

  // Clear the pending component button action after the target page handles it.
  const clearPendingButtonAction = useCallback(() => {
    setPendingButtonAction(null);
  }, []);

  // Clear any displayed assistant error or status message.
  const clearError = useCallback(() => {
    setError(null);
    setStatusMessage("");
  }, []);

  // Send a voice transcript as JSON-RPC 2.0 via Socket.IO or POST /api/voice/navigation.
  const sendCommand = useCallback(
    async (rawText) => {
      const cleaned = cleanVoiceText(rawText);
      if (!cleaned) {
        setError("Voice text is required");
        return null;
      }

      if (cleaned.length > 200) {
        setError("Voice text must be at most 200 characters");
        return null;
      }

      if (!isAuthenticated || !token) {
        setError("Please log in to use voice navigation");
        return null;
      }

      const rpcRequest = {
        jsonrpc: "2.0",
        method: "voice.navigate",
        params: { text: cleaned },
        id: Date.now(),
      };

      setLastCommand(cleaned);
      setProcessing(true);
      setError(null);

      try {
        let rpcResponse = null;

        if (socket && connected) {
          try {
            rpcResponse = await emitVoiceNavigateSocket(socket, rpcRequest);
          } catch {
            rpcResponse = null;
          }
        }

        if (!rpcResponse) {
          const httpRes = await axios.post(`${API}/voice/navigation`, rpcRequest, {
            headers: { Authorization: `Bearer ${token}` },
            withCredentials: true,
          });
          rpcResponse = httpRes.data;
        }

        if (rpcResponse?.error) {
          const message = rpcResponse.error.message || "Command not recognized";
          setError(message);
          setStatusMessage("");
          setNavigationResult(null);
          return rpcResponse;
        }

        if (rpcResponse?.result?.success) {
          setNavigationResult(rpcResponse.result);
          setStatusMessage(
            rpcResponse.result.message || `Opened ${rpcResponse.result.path}`
          );
          setError(null);
          return rpcResponse;
        }

        setError("Command not recognized");
        setStatusMessage("");
        setNavigationResult(null);
        return rpcResponse;
      } catch (err) {
        const message =
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          "Command not recognized";
        setError(message);
        setNavigationResult(null);
        return null;
      } finally {
        setProcessing(false);
      }
    },
    [connected, isAuthenticated, socket, token]
  );

  return (
    <AssistantContext.Provider
      value={{
        listening,
        setListening,
        processing,
        error,
        setError,
        clearError,
        lastCommand,
        statusMessage,
        navigationResult,
        clearNavigationResult,
        pendingButtonAction,
        setPendingButtonAction,
        clearPendingButtonAction,
        sendCommand,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
};

// Consume voice assistant state and actions from AssistantContext.
// eslint-disable-next-line react-refresh/only-export-components
export const useAssistant = () => {
  const context = useContext(AssistantContext);
  if (!context) {
    throw new Error("useAssistant must be used inside AssistantProvider");
  }
  return context;
};

export default AssistantProvider;
