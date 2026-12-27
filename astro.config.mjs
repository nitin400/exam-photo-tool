import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";

// The only script we put into the pages by hand. Browsers run it only if its
// fingerprint is on the list.
const theme = readFileSync(new URL("./src/layouts/theme.js", import.meta.url), "utf8");
const fingerprint = createHash("sha256").update(theme).digest("base64");

// Static site: Astro writes plain files to dist/. There is no server.
export default defineConfig({
  // The public address, for search engines and shared links. Change it here when
  // the website moves to its own name.
  site: "https://exam-photo-tool.examsphotosresize.workers.dev",
  output: "static",
  integrations: [preact()],
  // Rules that the browser enforces on every page. Astro adds the exact scripts
  // and styles that may run. The rest of the rules are in public/_headers.
  security: {
    csp: {
      directives: [
        "default-src 'none'",
        "connect-src 'self'", // the page cannot send data to another website
        "img-src 'self' blob: data:", // blob: is the user's own picture
        "worker-src 'self'",
        "form-action 'none'",
        "base-uri 'none'",
      ],
      scriptDirective: { hashes: [`sha256-${fingerprint}`] },
    },
  },
  // We have no code samples. Its styles would break our security rules.
  markdown: { syntaxHighlight: false },
  // Its floating buttons cover part of the page while testing.
  devToolbar: { enabled: false },
  vite: {
    // The JPG compressor loads its own .wasm file, so Vite must not repack it.
    optimizeDeps: { exclude: ["@jsquash/jpeg"] },
    worker: { format: "es" },
  },
});
