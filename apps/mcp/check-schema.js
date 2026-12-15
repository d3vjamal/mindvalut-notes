// Read only. Never print settings, credentials, page contents or provider responses.
import { notionAdapter } from "./notion.js";

async function check() {
  const { MYNOTES_API_URL, MYNOTES_API_KEY } = process.env;
  if (!/^https:\/\/[a-z0-9-]+\.convex\.site\/?$/.test(MYNOTES_API_URL) || !MYNOTES_API_KEY)
    return "Set MYNOTES_API_URL and MYNOTES_API_KEY in apps/mcp/.env.";
  const response = await fetch(new URL("/api/user/settings", MYNOTES_API_URL), {
    headers: { Authorization: "Bearer " + MYNOTES_API_KEY.trim() },
    redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return `MindVault settings returned HTTP ${response.status}. Check the account key and deployment.`;
  const notion = (await response.json()).integrations?.notion;
  if (!notion?.enabled || !notion.token || !notion.databaseId)
    return "Connect Notion and confirm a destination in MindVault Settings.";
  const db = await notionAdapter(notion).describe();
  const properties = db.properties;
  if (!properties) return "Database properties unavailable. Check for multiple data sources.";
  const issues = [];
  if (!Object.values(properties).some(p => p.type === "title")) issues.push("Missing Title property");
  for (const [name, type] of Object.entries({ Date: "date", Source: "select", "Capture ID": "rich_text" })) {
    if (properties[name]?.type !== type)
      issues.push(`${name} requires ${type}, found ${properties[name]?.type || "no matching property"}`);
  }
  if (issues.length) return issues.join("\n");
  if (!properties.Source.select?.options?.some(o => o.name === "chatgpt"))
    console.warn("Source lacks chatgpt. Add it if the integration cannot create select options.");
  console.log("Capture property types match. No write attempted.");
}

try {
  const issue = await check();
  if (issue) {
    console.error(issue);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.status ? `Notion returned HTTP ${error.status}.` : "Could not read settings or database metadata.");
  process.exitCode = 1;
}
