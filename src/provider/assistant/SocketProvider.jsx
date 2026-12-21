// STEP 9: Manages the authenticated Socket.IO client connection for agentic voice navigation.
// DONE: Connects with verified JWT in handshake auth, restricts URL to backend origin, and tracks connection state.
// NEXT: AssistantProvider.jsx uses this socket (with HTTP fallback) to send JSON-RPC voice commands.
// REFERENCE: Uses AuthContext via useAuth and api.js; used by AssistantProvider.jsx.

import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API } from "../../../api/api";
import { useAuth } from "../../customHooks/useAuth";

// eslint-disable-next-line react-refresh/only-export-components
export const SocketContext = createContext(null);

const SOCKET_URL = API.replace(/\/api\/?$/, "");

// Provide an authenticated Socket.IO instance to child components.
export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [socketError, setSocketError] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      return undefined;
    }

    const client = io(SOCKET_URL, {
      auth: { token },
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    // Mark socket connected and clear prior connection errors.
    const handleConnect = () => {
      setSocket(client);
      setConnected(true);
      setSocketError(null);
    };

    // Mark socket disconnected when the connection closes.
    const handleDisconnect = () => {
      setConnected(false);
    };

    // Record socket authentication or transport error safely.
    const handleConnectError = (err) => {
      setConnected(false);
      setSocketError(err?.message || "Socket connection failed");
    };

    client.on("connect", handleConnect);
    client.on("disconnect", handleDisconnect);
    client.on("connect_error", handleConnectError);

    return () => {
      client.off("connect", handleConnect);
      client.off("disconnect", handleDisconnect);
      client.off("connect_error", handleConnectError);
      client.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [isAuthenticated, token]);

  return (
    <SocketContext.Provider value={{ socket, connected, socketError }}>
      {children}
    </SocketContext.Provider>
  );
};

// Consume socket connection state from SocketContext.
// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useSocket must be used inside SocketProvider");
  }
  return context;
};

export default SocketProvider;
