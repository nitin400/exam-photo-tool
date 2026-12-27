import type { APIRoute } from "astro";
import { exams } from "../data";
import { LANGUAGES, pathIn, type Language } from "../i18n";

// The list of all pages for Google and other search engines. Every address names
// the same page in the other languages.
const paths = ["/", ...exams.map(({ id }) => `/exams/${id}/`), "/custom/", "/privacy/", "/credits/"];
const languages = Object.keys(LANGUAGES) as Language[];

export const GET: APIRoute = ({ site }) => {
  const address = (language: Language, path: string) => new URL(pathIn(language, path), site).href;
  const pages = paths.flatMap((path) => {
    const others = languages
      .map((code) => `<xhtml:link rel="alternate" hreflang="${code}" href="${address(code, path)}"/>`)
      .join("");
    return languages.map((language) => `<url><loc>${address(language, path)}</loc>${others}</url>`);
  });
  const text = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.join("\n")}
</urlset>
`;
  return new Response(text, { headers: { "Content-Type": "application/xml" } });
};
