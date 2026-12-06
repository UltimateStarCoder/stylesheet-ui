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
    "Run `npx stylesheet-ui skill` to read the workflow bundled with your CLI version. Run `npx stylesheet-ui list --json` to discover registry entries or `npx stylesheet-ui view select --json` to see a component's files, dependencies, and peer requirements before installing.",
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
