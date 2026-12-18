import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import netlify from "@netlify/vite-plugin-tanstack-start";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    // No edge functions are used. Turning off their local emulation means
    // `npm run dev` doesn't need (or start) a local Deno runtime.
    netlify({ dev: { edgeFunctions: { enabled: false } } }),
    viteReact(),
  ],
});
