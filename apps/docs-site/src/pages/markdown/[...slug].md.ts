import type { APIRoute, GetStaticPaths } from "astro";
import type { CollectionEntry } from "astro:content";
import { getPublicDocs } from "../../docs-entries";

export const getStaticPaths = (async () =>
  (await getPublicDocs()).map((entry) => ({
    params: { slug: entry.id },
    props: { entry },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: CollectionEntry<"docs"> }> = ({ props: { entry } }) => {
  const { title, description } = entry.data;
  const content = [`# ${title}`, description, entry.body?.trim()].filter(Boolean).join("\n\n");
  return new Response(`${content}\n`, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
