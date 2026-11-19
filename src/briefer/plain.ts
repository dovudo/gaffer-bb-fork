import {
	BRANDS,
	DESCRIBED_AFTER,
	KEY_PATTERN,
	PLAIN_RULES,
} from "./plain-rules.js";

// More Latin words than this in one owner-facing field reads as English, not as a brand name or two.
export const MAX_LATIN_WORDS = 2;

const CYRILLIC = /\p{Script=Cyrillic}/gu;
const LATIN = /[A-Za-z]/g;
const LATIN_WORD = /\b[A-Za-z]{3,}\b/g;

type Found = { piece: string; problem: string };

const count = (text: string, pattern: RegExp) =>
	text.match(pattern)?.length ?? 0;

// One problem per offending piece: the first rule that finds it names it, a part of it is not named again,
// and a brand is not an identifier.
const ruleProblems = (field: string, text: string): Found[] => {
	const named: string[] = [];

	return PLAIN_RULES.flatMap((rule) =>
		[...text.matchAll(rule.pattern)]
			.map((match) => match[0])
			.filter(
				(piece) =>
					!BRANDS.has(piece) && !named.some((it) => it.includes(piece)),
			)
			.map((piece) => {
				named.push(piece);

				return {
					piece,
					problem: `${field}: "${piece}" is ${rule.name}: ${rule.fix}`,
				};
			}),
	);
};

// A key of this board needs a few words about the task right after it; any other key is an outside ticket.
const keyProblems = (
	field: string,
	text: string,
	boardKeys: ReadonlySet<string>,
): Found[] =>
	[...text.matchAll(KEY_PATTERN)].flatMap((match) => {
		const piece = match[0];
		const after = text.slice((match.index ?? 0) + piece.length);

		if (!boardKeys.has(piece)) {
			return [
				{
					piece,
					problem: `${field}: "${piece}" is an outside ticket id: move it to details and say in words what it is`,
				},
			];
		}

		return DESCRIBED_AFTER.test(after)
			? []
			: [
					{
						piece,
						problem: `${field}: "${piece}" needs a few words about that task right after it, like «${piece} (разбор ошибок в письмах)»`,
					},
				];
	});

// Text a person reads on the card: Russian, no paths, identifiers, outside tickets, hashes, flags or jargon.
// The language is judged on what is left once the pieces named above are taken out.
export const plainProblems = (
	field: string,
	text: string,
	boardKeys: ReadonlySet<string>,
): string[] => {
	const found = [
		...ruleProblems(field, text),
		...keyProblems(field, text, boardKeys),
	];
	const rest = found.reduce(
		(left, item) => left.split(item.piece).join(" "),
		text,
	);
	const latin = count(rest, LATIN_WORD);

	return [
		...russianProblems(field, rest, true),
		...found.map((item) => item.problem),
		...(latin > MAX_LATIN_WORDS
			? [
					`${field}: ${latin} English words; write it in Russian (at most ${MAX_LATIN_WORDS} names may stay in Latin letters)`,
				]
			: []),
	];
};

// `strict`: most letters must be Cyrillic; else (verified, details, rule) some Russian words must be there.
export const russianProblems = (
	field: string,
	text: string,
	strict: boolean,
): string[] => {
	const cyrillic = count(text, CYRILLIC);
	const latin = count(text, LATIN);
	const russian = strict ? cyrillic > latin : cyrillic >= 3;

	return text.trim() === "" || russian ? [] : [`${field}: write it in Russian`];
};
