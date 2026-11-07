export const cycleText = (chain: readonly string[]) => {
	const steps = chain
		.slice(0, -1)
		.map((key, index) => `${key} waits for ${chain[index + 1]}`);

	return `${steps.join(", ")} — remove one Depends-on line or dependency relation to break the loop`;
};
