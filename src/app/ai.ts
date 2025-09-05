import { createGoogleGenerativeAI } from "@ai-sdk/google";

const google = createGoogleGenerativeAI({
  apiKey: process.env.NEXT_PUBLIC_GOOGLE_GENERATIVE_AI_API_KEY!,
});

import { generateObject } from "ai";
import { z } from "zod";

const generateTasks = async (prompt: string) => {
  return await generateObject({
    model: google("gemini-2.5-flash"),
    schema: z.object({
      todos: z
        .object({
          title: z.string(),
          steps: z
            .array(z.string())
            .optional()
            .describe(
              "Optional array of step-by-step instructions to complete this todo"
            ),
        })
        .array(),
    }),
    system:
      "Generate a list of related todos and sub-tasks. For each todo, optionally include detailed steps if the task is complex enough to benefit from breaking it down into smaller actionable steps.",
    prompt,
  });
};

export { generateTasks };
