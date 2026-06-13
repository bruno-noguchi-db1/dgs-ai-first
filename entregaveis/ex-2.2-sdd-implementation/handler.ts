import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { randomUUID } from "crypto";
import { z, ZodError } from "zod";
import { logger } from "../../shared/logger.js";
import { AppError, isAppError } from "../../shared/errors.js";

// Ajuste 1: Schema inline com .describe() explicitando limite de 6 mensagens (3 turnos)
const QueryRequestSchema = z.object({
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
    .max(6)
    .describe("Últimas 6 mensagens (3 turnos de user+assistant). Mensagens mais antigas são ignoradas pelo prompt-builder.")
    .optional(),
});

export async function queryHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const requestId = randomUUID();
  const startTime = Date.now();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch (parseErr) {
    // Ajuste 2: Log do erro de parse com logger.warn
    logger.warn({ requestId, parseErr }, "query body parse failed");
    return {
      status: 400,
      headers: { "X-Request-Id": requestId }, // Ajuste 3
      jsonBody: { error: "validation", message: "Request body must be valid JSON", requestId },
    };
  }

  const parsed = QueryRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const details = (parsed.error as ZodError).errors.map((e) => ({
      field: e.path.join("."),
      message: e.message,
    }));
    logger.warn({ requestId, details }, "query validation failed");
    return {
      status: 400,
      headers: { "X-Request-Id": requestId }, // Ajuste 3
      jsonBody: { error: "validation", details, requestId },
    };
  }

  const { question, sessionId, history } = parsed.data;
  const truncatedQuestion = question.slice(0, 100);

  logger.info({ requestId, sessionId, question: truncatedQuestion }, "query request received");

  try {
    // QE-002 a QE-005: a implementar em tasks subsequentes
    // Por ora retorna stub válido que satisfaz o schema de output
    const response = {
      answer: "Implementação pendente — aguardando tasks QE-002 a QE-005.",
      source_document: "STUB",
      confidence: "low" as const,
      chunks_used: 0,
    };

    const durationMs = Date.now() - startTime;
    logger.info({ requestId, durationMs, confidence: response.confidence }, "query completed");

    return {
      status: 200,
      headers: { "X-Request-Id": requestId }, // Ajuste 3
      jsonBody: response,
    };
  } catch (err) {
    if (isAppError(err)) {
      logger.error({ requestId, code: err.code, message: err.message }, "query app error");
      return {
        status: err.statusCode,
        headers: { "X-Request-Id": requestId }, // Ajuste 3
        jsonBody: { error: err.code, message: err.message, requestId },
      };
    }

    logger.error({ requestId, err }, "query unexpected error");
    return {
      status: 500,
      headers: { "X-Request-Id": requestId }, // Ajuste 3
      jsonBody: { error: "INTERNAL_ERROR", message: "An unexpected error occurred", requestId },
    };
  }
}

app.http("query", {
  methods: ["POST"],
  authLevel: "function",
  route: "query",
  handler: queryHandler,
});
