// A ticket id at the start of a goal's title (`TRA-641: …`, `[TRA-641] …`), as Linear and the owner write them.
const TICKET = /^\s*\[?([A-Za-z][A-Za-z0-9]*-\d+)\]?\s*[:.\-–—]?\s*(.*)$/s;
const SLUG_WORDS = 5;

const slugOf = (text: string) =>
	text
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim()
		.split(" ")
		.filter((word) => word !== "")
		.slice(0, SLUG_WORDS)
		.join("-");

// The branch Gaffer names for a goal (ADR 0075): from the ticket in its title (`gaffer/tra-641-<slug>`), else
// from the goal's key (`gaffer/goal-tp-19`).
export const goalBranchName = (title: string, goalKey: string): string => {
	const ticket = TICKET.exec(title);

	if (ticket?.[1]) {
		const slug = slugOf(ticket[2] ?? "");
		const id = ticket[1].toLowerCase();

		return slug === "" ? `gaffer/${id}` : `gaffer/${id}-${slug}`;
	}

	return `gaffer/goal-${goalKey.toLowerCase()}`;
};

const BRANCH = /^[A-Za-z0-9._/-]+$/;

// Why a branch name the owner typed cannot be a git branch, or null (a subset of git check-ref-format: no
// spaces or special characters, no `..`, no leading `-` or `/`, no trailing `/`, `.` or `.lock`).
export const branchNameProblem = (name: string): string | null => {
	if (!BRANCH.test(name)) {
		return "a branch name may hold only letters, digits and . _ / -";
	}

	if (
		name.includes("..") ||
		name.includes("//") ||
		name.startsWith("-") ||
		name.startsWith("/") ||
		name.endsWith("/") ||
		name.endsWith(".") ||
		name.endsWith(".lock") ||
		name.split("/").some((part) => part.startsWith("."))
	) {
		return `"${name}" is not a valid git branch name`;
	}

	return null;
};
