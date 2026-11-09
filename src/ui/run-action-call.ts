// The runAction RPC input. An absent comment leaves its key out: the bridge rejects an undefined value
// ("rpc input at $input.comment is not a JSON value").
export const runActionCall = (
	key: string,
	version: number,
	effect: string,
	comment?: string,
) => ({
	key,
	version,
	effect,
	...(comment === undefined ? {} : { comment }),
});
