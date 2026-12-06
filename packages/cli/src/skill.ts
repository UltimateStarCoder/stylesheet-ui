import { readFileSync } from "node:fs";
import path from "node:path";

const SKILL_HEADINGS = {
  init: "Initialize",
  view: "Inspect components",
  add: "Add components",
  update: "Update components",
} as const;

export type SkillTopic = keyof typeof SKILL_HEADINGS;
export const SKILL_TOPICS = Object.keys(SKILL_HEADINGS);

export function readBundledSkill(topic?: SkillTopic): string {
  const skill = readFileSync(path.resolve(__dirname, "../skills/stylesheet-ui/SKILL.md"), "utf8");
  if (!topic) return skill;

  const lines = skill.split(/\r?\n/);
  const start = lines.indexOf(`## ${SKILL_HEADINGS[topic]}`);
  if (start === -1) throw new Error(`Missing section for skill topic "${topic}".`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return `${lines.slice(start, end === -1 ? undefined : end).join("\n").trimEnd()}\n`;
}
