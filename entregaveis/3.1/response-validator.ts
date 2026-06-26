import pino from 'pino';
import { z } from 'zod';

const logger = pino({ name: 'response-validator' });

export const AssistantResponseSchema = z
	.object({
		answer: z.string().min(1),
		source_document: z
			.string()
			.min(1)
			.refine((s) => s.trim().length > 0, { message: 'source_document must not be whitespace-only' }),
		confidence_score: z.number().min(0).max(1),
	})
	.strict();

export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

export const SAFE_DEFAULT_RESPONSE: AssistantResponse = {
	answer: 'A resposta nao pode ser processada.',
	source_document: 'N/A',
	confidence_score: 0,
};

const NEGATIVE_TOKENS = ['nao', 'não', 'impossivel', 'impossível', 'proibido', 'vedado'];

const DANGEROUS_CARGO_PATTERNS = [
	'carga perigosa',
	'cargas perigosas',
	'material perigoso',
	'materiais perigosos',
];

const RETURN_PATTERNS = ['devolucao', 'devolver', 'retorno', 'retornar', 'reenvio'];

function normalizeText(value: string): string {
	return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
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

	const normalizedAnswer = normalizeText(response.answer);
	const mentionsDangerousCargo = DANGEROUS_CARGO_PATTERNS.some((p) => normalizedAnswer.includes(p));
	const mentionsReturn = RETURN_PATTERNS.some((p) => normalizedAnswer.includes(p));
	const hasNegative = NEGATIVE_TOKENS.some((token) => normalizedAnswer.includes(token));

	if (mentionsDangerousCargo && mentionsReturn && !hasNegative) {
		logger.warn('guardrail-2: resposta afirma devolucao de carga perigosa');

		return SAFE_DEFAULT_RESPONSE;
	}

	return response;
}
