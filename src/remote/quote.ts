// A program and its arguments as one bash command line, each word single-quoted.
export const shellWords = (file: string, args: readonly string[]) =>
	[
		"exec",
		...[file, ...args].map((word) => `'${word.replaceAll("'", `'\\''`)}'`),
	].join(" ");
