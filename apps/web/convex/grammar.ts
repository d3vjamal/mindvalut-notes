import { v } from 'convex/values';
import { action } from './_generated/server';

export const check = action({
  args: {
    text: v.string(),
  },
  handler: async (ctx, { text }) => {
    const apiKey = process.env.GROQ_API_KEY;
    console.log("[grammar:check] Starting check for text length:", text.length);
    
    if (!apiKey) {
      console.error("[grammar:check] GROQ_API_KEY is missing from environment variables.");
      throw new Error('GROQ_API_KEY is not set in Convex environment variables.');
    }

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: `You are a grammar and spelling correction assistant. 
Analyze the provided text and return a JSON object with the following structure:
{
  "hasErrors": boolean,
  "corrected": "the full corrected text",
  "errors": [
    {
      "original": "the original error",
      "suggestion": "the correction",
      "reason": "short explanation"
    }
  ]
}
If there are no errors, set hasErrors to false and errors to an empty array.`,
            },
            {
              role: 'user',
              content: text,
            },
          ],
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        console.error("[grammar:check] Groq API error response:", error);
        throw new Error(`Groq API error: ${error.error?.message || response.statusText}`);
      }

      const data = await response.json();
      console.log("[grammar:check] Success. hasErrors:", data.choices[0].message.content.includes('"hasErrors": true'));
      return JSON.parse(data.choices[0].message.content);
    } catch (e: any) {
      console.error("[grammar:check] Unexpected error:", e);
      throw e;
    }
  },
});
