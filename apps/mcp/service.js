import { captureSchema, failure } from "./capture.js";

async function hash(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export async function capture(raw, scope, store, notion) {
  const parsed = captureSchema().safeParse(raw);
  if (!parsed.success) return failure("INVALID_CAPTURE", "Check the selected content and metadata.");
  const { idempotency_key, ...input } = parsed.data;
  const fingerprint = await hash(input);
  const key = await hash([scope, idempotency_key || fingerprint]);
  const title = input.title || Array.from(input.content.trim().split("\n")[0]).slice(0, 90).join("");
  const reservation = await store.reserve(key, fingerprint);
  if (reservation.fingerprint !== fingerprint)
    return failure("KEY_CONFLICT", "This key belongs to a different capture.");
  let page = reservation.page;
  if (!page) {
    try {
      // A lost response may mean the page exists. Never replay an uncertain POST.
      page = reservation.owner ? await notion.create(key, title, input) : await notion.find(key);
      if (!page?.id || !/^https:\/\/(www\.)?notion\.so\//.test(page.url)) throw new Error();
    } catch (error) {
      const denied = [401, 403, 404].includes(error.status);
      if (denied || [400, 429].includes(error.status)) {
        if (reservation.owner) await store.release(key);
        if (denied) return failure("NOTION_PERMISSION_DENIED", "Check the Notion integration and database access.");
        if (error.status === 429) return failure("NOTION_RATE_LIMIT", "Retry later with the same key.");
        // Preserve the original failure if the read-only schema check also fails.
        const hint = await notion.diagnose?.().catch(() => "");
        return failure("NOTION_INVALID_REQUEST", hint || "Check the Notion database schema and capture properties.");
      }
      return failure("NOTION_UNCONFIRMED", "Write pending or unconfirmed. Retry with identical input to check Notion.");
    }
    await store.confirm(key, { id: page.id, url: page.url });
  }
  return { success: true, status: "saved", title, notion_page_id: page.id, notion_url: page.url,
    message: "Knowledge saved to Notion." };
}
