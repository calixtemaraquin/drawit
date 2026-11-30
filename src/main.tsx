import { createRoot } from "react-dom/client";
import App from "./App";
import { language } from "./i18n";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "./styles.css";

document.documentElement.lang = language;

createRoot(document.getElementById("root")!).render(<App />);
