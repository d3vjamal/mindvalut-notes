// Use the same Notion database API version as MindVault sync.
const text = content => ({ type: "text", text: { content } });
function blocks(value, code = false) {
  const parts = [];
  let chunk = "";
  for (const char of value) {
    if (chunk.length + char.length > 1900) {
      parts.push(text(chunk));
      chunk = "";
    }
    chunk += char;
  }
  if (chunk) parts.push(text(chunk));
  const result = [];
  while (parts.length) {
    const rich_text = parts.splice(0, 10);
    result.push(code ? { type: "code", code: { rich_text, language: "plain text" } }
      : { type: "paragraph", paragraph: { rich_text } });
  }
  return result;
}

export function pageBody(database_id, key, title, input) {
  const heading = name => ({ type: "heading_2", heading_2: { rich_text: [text(name)] } });
  const metadata = [
    input.category && "Category: " + input.category,
    input.tags?.length && "Tags: " + [...new Set(input.tags)].join(", "),
    input.source_url,
  ].filter(Boolean);
  return {
    parent: { database_id },
    properties: {
      title: { title: [text(title)] },
      Date: { date: { start: new Date().toISOString() } },
      Source: { select: { name: input.source_platform || "MCP" } },
      "Capture ID": { rich_text: [text(key)] },
    },
    children: [
      ...(input.summary && input.summary !== input.content ? [heading("Summary"), ...blocks(input.summary)] : []),
      heading(input.capture_type.replaceAll("_", " ")),
      ...blocks(input.content, input.capture_type === "code_note"),
      ...(metadata.length ? [heading("Details"), ...metadata.flatMap(line => blocks(line))] : []),
    ],
  };
}

export function captureSchemaIssues(properties) {
  if (!properties) return ["Database properties unavailable. Check for multiple data sources."];
  const issues = [];
  if (!Object.values(properties).some(p => p.type === "title")) issues.push("Missing Title property.");
  for (const [name, type, label] of [
    ["Date", "date", "Date"], ["Source", "select", "Select"], ["Capture ID", "rich_text", "Text"],
  ]) {
    const field = properties[name];
    if (!field) issues.push(`Add “${name}” as ${label}.`);
    else if (field.type !== type) issues.push(`“${name}” must be ${label}.`);
  }
  return issues;
}

export function notionAdapter({ databaseId, token }, request = fetch, timeout = 8000) {
  const database = encodeURIComponent(databaseId);
  async function send(path, body, diagnostic = false) {
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), diagnostic ? Math.min(timeout, 2000) : timeout);
      try {
        const res = await request("https://api.notion.com/v1/" + path, {
          method: body === undefined ? "GET" : "POST", signal: controller.signal, redirect: "error",
          headers: { Authorization: "Bearer " + token, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) return await res.json();
        const wait = Number(res.headers.get("retry-after") || 1);
        if (!diagnostic && res.status === 429 && !attempt && wait >= 0 && wait <= 3) {
          await new Promise(resolve => setTimeout(resolve, wait * 1000));
          continue;
        }
        throw Object.assign(new Error(), { status: res.status });
      } finally { clearTimeout(timer); }
    }
  }
  return {
    async diagnose() {
      const db = await send("databases/" + database, undefined, true);
      return captureSchemaIssues(db.properties).join(" ");
    },
    describe: () => send("databases/" + database),
    create: (key, title, input) => send("pages", pageBody(databaseId, key, title, input)),
    async find(key) {
      const data = await send("databases/" + database + "/query", {
        filter: { property: "Capture ID", rich_text: { equals: key } }, page_size: 1,
      });
      return data.results[0];
    },
  };
}
