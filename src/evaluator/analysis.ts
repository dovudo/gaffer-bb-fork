import { z } from "zod";

const cell = z.string().trim().min(1).max(600);
const pair = (what: string) =>
	z.strictObject({
		is: cell.describe(`${what}: what IS`),
		isNot: cell.describe(
			`${what}: what IS NOT (what works, what is untouched)`,
		),
	});

// Kepner-Tregoe problem analysis of a stop (ADR 0062): a compact IS / IS NOT table, the likeliest cause and the
// cheapest test that would confirm it.
export const analysis = z.strictObject({
	what: pair("What fails"),
	where: pair("Where: criteria, files or system parts"),
	when: pair("When: since which round, before that"),
	extent: pair("Extent: how many criteria, how much"),
	cause: cell.describe("The most likely cause"),
	test: cell.describe("The cheapest test to confirm that cause"),
});

export type Analysis = z.infer<typeof analysis>;

const flat = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|");

// The stop comment's table.
export const analysisText = (value: Analysis): string =>
	[
		"| | IS | IS NOT |",
		"|---|---|---|",
		...(["what", "where", "when", "extent"] as const).map(
			(key) =>
				`| ${key[0]?.toUpperCase()}${key.slice(1)} | ${flat(value[key].is)} | ${flat(value[key].isNot)} |`,
		),
		"",
		`Most likely cause: ${value.cause}`,
		`Cheapest test to confirm it: ${value.test}`,
	].join("\n");
