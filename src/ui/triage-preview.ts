type Preview = {
	total: number;
	inGaffer: number;
	outside: number;
	unchanged: number;
	cheap: string | null;
	strong: string | null;
	maxProposals: number;
	hermes: boolean;
};

const HERMES =
	" Hermes too: its review of the last 48 h (the last one if it finished within the hour); every card waiting for you or with Hermes at work becomes a task in the Hermes project.";

// The confirmation's sentence: what a click will run.
export const previewText = (preview: Preview): string => {
	const base = `${preview.total} thread${preview.total === 1 ? "" : "s"} to check (${preview.inGaffer} already in Gaffer, ${preview.outside} outside)`;
	const models = `cheap model ${preview.cheap ?? "none available"}, strong model ${preview.strong ?? "none available"} for the unfinished ones, at most ${preview.maxProposals} proposals`;
	const same =
		preview.unchanged > 0
			? `. ${preview.unchanged} unchanged since the last check are skipped`
			: "";

	return `${base}, ${models}${same}.${preview.hermes ? HERMES : ""}`;
};

// Whether Run is off: a run already goes, or (without Hermes) there is nothing to check or no model.
export const previewBlocked = (
	preview: (Preview & { busy: boolean; problem: string | null }) | null,
) =>
	preview === null ||
	preview.busy ||
	(!preview.hermes && (preview.problem !== null || preview.total === 0));
