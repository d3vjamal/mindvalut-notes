import { v } from 'convex/values';
import { action } from './_generated/server';

export const check = action({
  args: {
    text: v.string(),
  },
  handler: async (ctx, { text }) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('Grammar check unavailable.');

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

      if (!response.ok) throw new Error();
      const data = await response.json();
      const { hasErrors, corrected, errors } = JSON.parse(data.choices[0].message.content);
      if (typeof hasErrors !== 'boolean' || typeof corrected !== 'string' || !Array.isArray(errors))
        throw new Error();
      return { hasErrors, corrected, errors };
    } catch {
      throw new Error('Grammar check unavailable.');
    }
  },
});
