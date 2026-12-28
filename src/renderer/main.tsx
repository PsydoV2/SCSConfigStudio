import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./lib/api";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { StudioProvider } from "./state/studio";
import { ConfirmProvider, ToastProvider } from "./components/feedback";

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");

createRoot(root).render(
  <StrictMode>
    <StudioProvider>
      <ToastProvider>
        <ConfirmProvider>
          <App />
        </ConfirmProvider>
      </ToastProvider>
    </StudioProvider>
  </StrictMode>,
);
