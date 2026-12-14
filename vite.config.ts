import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Na GitHub Pages běží appka v podsložce /osobni-aplikace/.
// S vlastní doménou stačí nastavit VITE_BASE=/ při buildu.
const base = process.env.VITE_BASE ?? "/osobni-aplikace/";
const version = `${process.env.npm_package_version ?? "0"}${process.env.GITHUB_SHA ? `+${process.env.GITHUB_SHA.slice(0, 7)}` : ""}`;

// Vzhled widgetu Kalendáře pro Scriptable: zavaděč v telefonu si ho stahuje z <appka>/widgets/untrois-kalendar.js.
const widgetLook = (): Plugin => ({
  name: "untrois-widget",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "widgets/untrois-kalendar.js", source: readFileSync("widgets/scriptable/untrois-kalendar.js", "utf8") });
  },
});

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    widgetLook(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "untrois",
        short_name: "untrois",
        lang: "cs",
        description: "untrois – osobní appka: hlášky, piva, meditace, tréninky, lidé a další.",
        theme_color: "#1C1B19",
        // barva při spuštění appky = podklad úvodní obrazovky ve výchozím vzhledu Černý (index.html), ať nic nepřebliká
        background_color: "#1C1B19",
        display: "standalone",
        start_url: base,
        scope: base,
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2}"],
        // Písma pro azbuku a další abecedy se stáhnou jen v případě potřeby.
        globIgnores: ["**/*cyrillic*", "**/*greek*", "**/*vietnamese*", "push-sw.js", "widgets/**"],
        // příjem upozornění a ťuknutí na ně (public/push-sw.js)
        importScripts: ["push-sw.js"],
      },
    }),
  ],
});
