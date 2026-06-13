import { z } from "zod";

export const QueryRequestSchema = z.object({
  question: z
    .string({ required_error: "question is required" })
    .min(1, "question cannot be empty")
    .max(500, "question must be 500 characters or less"),
  sessionId: z.string().uuid("sessionId must be a valid UUID").optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1),
      })
    )
    .max(6, "history is limited to 3 turns (6 messages)")
    .optional(),
});

export const QueryResponseSchema = z.object({
  answer: z.string().min(1),
  source_document: z.string().min(1),
  confidence: z.enum(["high", "medium", "low"]),
  chunks_used: z.number().int().min(0).optional(),
});

export type ValidatedQueryRequest = z.infer<typeof QueryRequestSchema>;
export type ValidatedQueryResponse = z.infer<typeof QueryResponseSchema>;
