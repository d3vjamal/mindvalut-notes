# MindVault

MindVault is a cross-assistant knowledge capture service. It lets a user explicitly save a selected part of an AI conversation to a structured knowledge base such as Notion.

The product is **not** intended to archive every conversation automatically. The user controls what is saved by issuing an explicit instruction such as `/save`.

## Core user experience

During a conversation, the user can say or type:

- `/save` — save the current relevant discussion, not the entire chat by default.
- `/save this` — save the context immediately surrounding the command.
- `/save: <text>` — save only the supplied text.
- `/save summary` — save a concise summary of the current topic.
- `/save decision` — save the decision, rationale, and action items.
- `/save full discussion` — explicitly save the whole discussion.
- `/save with context` — save the selected point plus enough preceding context to make it understandable.

The connected AI assistant interprets the instruction, prepares a bounded capture payload, and calls the MindVault MCP tool. MindVault validates the payload and persists it.

> Important platform constraint: an MCP server cannot independently read an AI client's entire conversation transcript. The client/assistant must pass the relevant content to the MCP tool. A literal slash command is a conversational convention unless the particular client provides a native command interface.

## MVP goals

1. Capture only explicitly selected content.
2. Preserve the user's intended meaning and important technical details.
3. Create a structured Notion page.
4. Prevent accidental duplicate saves.
5. Return a clear success or failure result with the Notion page link.

## MVP non-goals

- Automatically ingesting every conversation.
- Replacing ChatGPT, Claude, or Gemini with another chatbot.
- Training or fine-tuning foundation models.
- Browser scraping or bypassing AI platform restrictions.
- Building a complex knowledge graph in the first release.

## Documentation

- [Setup, Notion, MCP clients and deployment](MINDVAULT_SETUP.md)
- [Product design principles](PRODUCT.md) and [visual design system](DESIGN.md)
- [Product requirements](PRD.md)
- [Architecture](ARCHITECTURE.md)
- [MCP tools and contracts](MCP_TOOLS.md)
- [Implementation plan](IMPLEMENTATION_PLAN.md)

## First milestone

MindVault uses the Node.js MCP SDK, Zod, Convex and React.
ChatGPT is the first target via streaming HTTP behind an authenticated gateway.
Local clients can use stdio. For temporary Lambda testing and verification,
see the [setup guide](MINDVAULT_SETUP.md).
