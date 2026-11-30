import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import webSearch from "./server/vite-plugin-websearch.js";
import { modelDownloaderPlugin } from "./server/modelDownloader.js";

export default defineConfig({
  plugins: [react(), webSearch(), modelDownloaderPlugin()],
});
