import type { APIRoute } from "astro";

// Every search engine may read every page. This also tells them where the list is.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", site).href}\n`);
