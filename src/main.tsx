import "@fontsource/fredoka/latin-500.css";
import "@fontsource/fredoka/latin-600.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthGate } from "./AuthGate.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthGate />
  </StrictMode>,
);
