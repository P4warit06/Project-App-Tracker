/** Calls one database function. Throws on failure so the caller answers with a 500. */
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;

export function createRpc(url: string, secretKey: string): Rpc {
	const headers: Record<string, string> = {
		apikey: secretKey,
		'Content-Type': 'application/json'
	};
	// Legacy service_role keys are JWTs and must also be sent as a bearer token.
	if (secretKey.startsWith('eyJ')) headers.Authorization = `Bearer ${secretKey}`;

	return async (name, args) => {
		const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
			method: 'POST',
			headers,
			body: JSON.stringify(args)
		});
		if (!response.ok) throw new Error(`${name} failed with status ${response.status}`);
		const text = await response.text();
		return text ? JSON.parse(text) : null;
	};
}

/** Reads a request body, giving up as soon as it is larger than allowed. */
export async function readBody(request: Request, maxBytes: number): Promise<string | null> {
	if (!request.body) return '';
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of request.body) {
		size += chunk.byteLength;
		if (size > maxBytes) return null;
		chunks.push(chunk);
	}
	return new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
}
