/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { Readable } from "node:stream";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * On Vercel, files in api/ run as server functions. This runs api/scout-chat.ts the same way under
 * `npm run dev`, with the keys from .env, so the Scout chat works locally too.
 */
function localApiFunctions(): Plugin {
  return {
    name: "local-api-functions",
    apply: "serve",
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ""));
      server.middlewares.use("/api/scout-chat", async (req, res) => {
        const { POST } = (await server.ssrLoadModule("/api/scout-chat.ts")) as typeof import("./api/scout-chat.ts");
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) {
          if (typeof value === "string") headers.set(name, value);
        }
        const request = new Request(`http://localhost${req.originalUrl ?? ""}`, {
          method: "POST",
          headers,
          body: Readable.toWeb(req) as ReadableStream,
          duplex: "half",
        } as RequestInit);
        const response = await POST(request);
        res.statusCode = response.status;
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(await response.text());
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiFunctions()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // e2e/ holds the Playwright simulated users, run with `npm run simulate`.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
