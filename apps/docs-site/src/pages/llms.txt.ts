import type { APIRoute } from "astro";
import { getPublicDocs } from "../docs-entries";

export const GET: APIRoute = async ({ site, url }) => {
  const entries = (await getPublicDocs()).sort((a, b) => a.id.localeCompare(b.id));
  const links = (files: typeof entries) =>
    files.map(({ id, data }) => {
      const href = new URL(`/markdown/${id}.md`, site ?? url);
      return `- [${data.title}](${href})${data.description ? `: ${data.description}` : ""}`;
    });

  const body = [
    "# stylesheet-ui",
    "",
    "> Copy-paste React Native components with plain StyleSheet, theme tokens, and dark mode. The CLI copies editable TypeScript into your Expo project.",
    "",
    "For a known component, run `npx stylesheet-ui view select --usage` with its name for the configured import, a typechecked example, and missing or incompatible peer declarations. Before init, the example uses the default import path. Use `npx stylesheet-ui list` to find a name and `npx stylesheet-ui skill` for the installed CLI's workflow.",
    "",
    "## Guides",
    "",
    ...links(entries.filter(({ id }) => !id.startsWith("components/"))),
    "",
    "## Components",
    "",
    ...links(entries.filter(({ id }) => id.startsWith("components/"))),
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
