import { getCollection } from "astro:content";

export function getPublicDocs() {
  return getCollection("docs", ({ id, data }) => id !== "index" && !data.draft);
}
