export type CallResult =
	| { ok: true }
	| { ok: false; conflict: { message: string } };

export type VersionedCall = (version: number) => Promise<CallResult>;

export type Versioned = (
	key: string,
	call: VersionedCall,
) => Promise<string | null>;
