// STEP 12: Application root wrapping App with BrowserRouter, AuthProvider, SocketProvider, and AssistantProvider.
// DONE: Connected global auth, socket, and voice assistant providers for all routes.
// NEXT: App.jsx renders routes and AssistantPartnerNavigation.jsx.
// REFERENCE: Uses AuthContext.jsx, SocketProvider.jsx, AssistantProvider.jsx, and App.jsx.

import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./provider/assistant/SocketProvider";
import { AssistantProvider } from "./provider/assistant/AssistantProvider";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <AssistantProvider>
            <App />
          </AssistantProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
