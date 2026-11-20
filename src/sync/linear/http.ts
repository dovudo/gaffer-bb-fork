export const LINEAR_URL = "https://api.linear.app/graphql";
export const TIMEOUT_MS = 20_000;

export type HttpAnswer = { status: number; text: string };

// One POST to Linear. Rejects on a network failure; a timeout rejects with an error named "TimeoutError".
export type LinearHttp = (request: {
	body: string;
	key: string;
	timeoutMs: number;
}) => Promise<HttpAnswer>;

export const realLinearHttp: LinearHttp = async (request) => {
	const response = await fetch(LINEAR_URL, {
		method: "POST",
		headers: { "Content-Type": "application/json", Authorization: request.key },
		body: request.body,
		signal: AbortSignal.timeout(request.timeoutMs),
	});

	return { status: response.status, text: await response.text() };
};
