import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { randomUUID } from "crypto";
import { ZodError } from "zod";
import { logger } from "../../shared/logger.js";
import { AppError, isAppError } from "../../shared/errors.js";
import { QueryRequestSchema } from "./validator.js";

export async function queryHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const requestId = randomUUID();
  const startTime = Date.now();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      status: 400,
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

    return { status: 200, jsonBody: response };
  } catch (err) {
    if (isAppError(err)) {
      logger.error({ requestId, code: err.code, message: err.message }, "query app error");
      return {
        status: err.statusCode,
        jsonBody: { error: err.code, message: err.message, requestId },
      };
    }

    logger.error({ requestId, err }, "query unexpected error");
    return {
      status: 500,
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

