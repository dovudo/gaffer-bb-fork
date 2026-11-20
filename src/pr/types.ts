// A pull request as `gh pr view --json` reports it; `mergeSha` and `base` are null until known.
export type Pr = {
	url: string;
	number: number;
	state: "OPEN" | "CLOSED" | "MERGED";
	mergeSha: string | null;
	base: string | null;
};

// A step result that failed with a reason a person can act on.
export type Failed = { error: string };

export type PrInput = {
	base: string;
	head: string;
	title: string;
	body: string;
	// Opens it as a draft (a goal's pull request, ADR 0075).
	draft?: boolean;
};
