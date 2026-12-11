import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = new URL("./", import.meta.url);
const runtimeAssets = [
  "assets/image/character",
  "assets/image/calendar/vault-rooms.webp",
  "assets/image/sodacan",
  "assets/image/tab",
  "assets/sound",
  "assets/loadingScreen",
  "activity-codes.json",
  "src/fallout/vault.css",
  "src/nicola/net.css",
  "src/bloxy/bloxy.css",
  "src/ecola/ecola.css",
  "src/slurm/slurm.css",
  "src/buzz/buzz.css",
  "bonk.css",
  "vendor/three/LICENSE",
];

export default defineConfig({
  base: "./",
  publicDir: false,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith("/three.core.min.js")) return "three-core";
          if (id.endsWith("/three.module.min.js")) return "three-renderer";
        },
      },
    },
  },
  plugins: [{
    name: "copy-calendar-assets",
    apply: "build",
    async writeBundle({ dir }) {
      await Promise.all(runtimeAssets.map((item) =>
        cp(fileURLToPath(new URL(item, root)), `${dir}/${item}`, {
          recursive: true,
          filter: (source) => !source.endsWith("all_test_tab01.png"),
        }),
      ));
    },
  }],
});
