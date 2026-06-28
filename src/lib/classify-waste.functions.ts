import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ClassifyInput = z.object({
  imageUrl: z.string().url(),
});

export interface ClassifyResult {
  waste_type: string;
  confidence: number;
  notes: string;
  error?: string;
}

const WASTE_TYPES = [
  "plastic",
  "paper",
  "glass",
  "metal",
  "organic",
  "e-waste",
  "hazardous",
  "construction",
  "mixed",
  "bulky",
] as const;

export const classifyWaste = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ClassifyInput.parse(input))
  .handler(async ({ data }): Promise<ClassifyResult> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) {
      return {
        waste_type: "mixed",
        confidence: 0,
        notes: "AI service unavailable",
        error: "missing_api_key",
      };
    }

    try {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content:
                "You are a waste classification expert. Analyze the photo and identify the type of waste. Always call the classify_waste tool with your answer.",
            },
            {
              role: "user",
              content: [
                { type: "text", text: "Classify the type of waste shown in this image." },
                { type: "image_url", image_url: { url: data.imageUrl } },
              ],
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "classify_waste",
                description: "Return the classification of the waste in the image.",
                parameters: {
                  type: "object",
                  properties: {
                    waste_type: {
                      type: "string",
                      enum: WASTE_TYPES as unknown as string[],
                      description: "Primary waste type detected",
                    },
                    confidence: {
                      type: "number",
                      description: "Confidence between 0 and 1",
                    },
                    notes: {
                      type: "string",
                      description: "Short note about what is in the image and any handling tips",
                    },
                  },
                  required: ["waste_type", "confidence", "notes"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "classify_waste" } },
        }),
      });

      if (response.status === 429) {
        return {
          waste_type: "mixed",
          confidence: 0,
          notes: "Rate limit reached, please try again shortly",
          error: "rate_limit",
        };
      }
      if (response.status === 402) {
        return {
          waste_type: "mixed",
          confidence: 0,
          notes: "AI credits exhausted",
          error: "payment_required",
        };
      }
      if (!response.ok) {
        const text = await response.text();
        console.error("AI gateway error", response.status, text);
        return {
          waste_type: "mixed",
          confidence: 0,
          notes: "AI classification failed",
          error: "ai_error",
        };
      }

      const json = (await response.json()) as {
        choices?: Array<{
          message?: {
            tool_calls?: Array<{ function?: { arguments?: string } }>;
          };
        }>;
      };
      const argsStr = json.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
      if (!argsStr) {
        return {
          waste_type: "mixed",
          confidence: 0,
          notes: "No classification returned",
          error: "no_result",
        };
      }
      const parsed = JSON.parse(argsStr) as ClassifyResult;
      return {
        waste_type: parsed.waste_type ?? "mixed",
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0,
        notes: parsed.notes ?? "",
      };
    } catch (e) {
      console.error("classifyWaste error", e);
      return {
        waste_type: "mixed",
        confidence: 0,
        notes: "Unexpected error during classification",
        error: e instanceof Error ? e.message : "unknown",
      };
    }
  });