// The owner's decision card (ADR 0068): what happened, 2-3 options with their consequences, the recommended one.
export const ASK_BRIEF_OPTIONS = {
	option: {
		type: "string",
		placeholder: "label :: consequence",
		repeatable: true,
		description:
			'One option for the owner as "<option> :: <what happens if it is chosen>"; give it 2 or 3 times, or not at all',
	},
	recommend: {
		type: "integer",
		min: 1,
		max: 3,
		placeholder: "n",
		description:
			"The number (1-based) of the --option you recommend; needs --option",
	},
	why: {
		type: "string",
		placeholder: "text",
		description:
			"Why you recommend that option, one short sentence (up to 300 characters); needs --recommend",
	},
	context: {
		type: "string",
		placeholder: "text",
		description:
			"What happened that raises the question, at most two sentences (up to 400 characters)",
	},
} as const;
