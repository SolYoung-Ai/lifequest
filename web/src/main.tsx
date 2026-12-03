import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "@/lib/theme";
import { GameFeedbackProvider } from "@/components/game";
import { ErrorBoundary } from "@/components/error-boundary";
import "./styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <GameFeedbackProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </GameFeedbackProvider>
    </ThemeProvider>
  </StrictMode>,
);
