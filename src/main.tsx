import { createRoot } from "react-dom/client";
import App from "./App";
import { language } from "./i18n";
import { startLayout } from "./mobileLayout";
import "@fontsource-variable/figtree/wght.css";
import "./styles.css";

document.documentElement.lang = language;
startLayout();

createRoot(document.getElementById("root")!).render(<App />);
