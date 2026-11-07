export const lines = (text: string) =>
	text.split("\n").filter((line) => line.length > 0);
