import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
// Feldspar's styles first, ours after: where both define a class, ours wins, so the palette
// in tailwind.config.js (contrast, ADR-0059) applies to feldspar's components too.
import "@eyra/feldspar/dist/styles.css";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");
const root = ReactDOM.createRoot(rootElement);
root.render(
  <StrictMode>
    <App />
  </StrictMode>
);
