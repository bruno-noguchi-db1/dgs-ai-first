import pino from 'pino';
import { z } from 'zod';

const logger = pino({ name: 'response-validator' });

export const AssistantResponseSchema = z
	.object({
		answer: z.string().min(1),
		source_document: z.string().min(1),
		confidence_score: z.number().min(0).max(1),
	})
	.strict();

export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

export const SAFE_DEFAULT_RESPONSE = {
	answer: 'A resposta nao pode ser processada.',
	source_document: '',
	confidence_score: 0,
} as AssistantResponse;

const NEGATIVE_TOKENS = ['nao', 'não', 'impossivel', 'impossível', 'proibido', 'vedado'];

function normalizeText(value: string): string {
	return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function validateResponse(raw: unknown): AssistantResponse {
	const parsedResponse = AssistantResponseSchema.safeParse(raw);

	if (!parsedResponse.success) {
		logger.warn(
			{ issues: parsedResponse.error.issues, raw },
			'invalid assistant response schema',
		);

		return SAFE_DEFAULT_RESPONSE;
	}

	const response = parsedResponse.data;

	if (response.source_document.trim().length === 0) {
		logger.warn('guardrail-1: source_document ausente');

		return SAFE_DEFAULT_RESPONSE;
	}

	const normalizedAnswer = normalizeText(response.answer);
	const mentionsDangerousCargo = normalizedAnswer.includes('carga perigosa');
	const mentionsReturn = normalizedAnswer.includes('devolucao');
	const hasNegative = NEGATIVE_TOKENS.some((token) => normalizedAnswer.includes(token));

	if (mentionsDangerousCargo && mentionsReturn && !hasNegative) {
		logger.warn('guardrail-2: resposta afirma devolucao de carga perigosa');

		return SAFE_DEFAULT_RESPONSE;
	}

	return response;
}
