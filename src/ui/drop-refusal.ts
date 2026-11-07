export const dropRefusal = (key: string, locked: boolean) =>
	locked
		? `${key} is approved and waits for the merge; it cannot be moved.`
		: null;
