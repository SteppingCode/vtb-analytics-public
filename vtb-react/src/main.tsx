import {createRoot} from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
import "./index.css";
import * as React from "react";
import {ThemeProvider} from "next-themes";

createRoot(document.getElementById("root")!).render(
    <ThemeProvider
        attribute="class"
        defaultTheme="system"
        storageKey="vtb-theme"
        enableSystem
    >
        <App />
    </ThemeProvider>
);
