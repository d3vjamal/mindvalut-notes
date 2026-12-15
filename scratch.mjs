const res = await fetch("https://api.notion.com/v1/databases/test/query", {
  method: "POST",
  headers: { "Content-Type": "application/json", "Notion-Version": "2022-06-28" }
});
console.log(res.status);
console.log(await res.text());
