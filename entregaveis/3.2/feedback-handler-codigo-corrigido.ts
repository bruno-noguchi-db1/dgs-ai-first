import { app, HttpRequest, HttpResponseInit } from '@azure/functions';
import { CosmosClient } from '@azure/cosmos';
import pino from 'pino';
import { z } from 'zod';

const logger = pino({ name: 'feedback-handler' });

const connectionString = process.env.COSMOS_CONNECTION_STRING;
if (!connectionString) {
	throw new Error('COSMOS_CONNECTION_STRING environment variable is not set');
}

const container = new CosmosClient(connectionString)
	.database('novatech')
	.container('feedbacks');

const FeedbackBodySchema = z.object({
	queryId: z.string().min(1),
	rating: z.number().int().min(1).max(5),
	comment: z.string().optional(),
	attendantEmail: z.string().email(),
});

export async function feedbackHandler(
	request: HttpRequest,
): Promise<HttpResponseInit> {
	const rawBody = await request.json();
	const parsed = FeedbackBodySchema.safeParse(rawBody);

	if (!parsed.success) {
		logger.warn({ issues: parsed.error.issues }, 'invalid feedback payload');
		return { status: 400, body: 'Invalid request body' };
	}

	const { queryId, rating, comment, attendantEmail } = parsed.data;

	const feedback = {
		queryId,
		rating,
		comment,
		attendantEmail,
		timestamp: new Date().toISOString(),
	};

	await container.items.create(feedback);

	// attendantEmail is intentionally omitted from the log
	logger.info({ queryId, rating }, 'feedback saved');

	return { status: 200, body: 'OK' };
}

app.http('feedback', {
	methods: ['POST'],
	handler: feedbackHandler,
});
