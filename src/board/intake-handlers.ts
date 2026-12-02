import type { IntakeService } from "../intake/service.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): IntakeService => {
	if (!ports.intake) {
		throw new Error("Gaffer: the task interview is unavailable");
	}

	return ports.intake;
};

export const intakeHandlers = (ports: BoardPorts) => ({
	intakeStart: async (input: {
		tracker: string;
		text: string;
		preset?: string | undefined;
	}) => need(ports).start(input),
	intakeState: async (input: { id: string }) => need(ports).state(input.id),
	intakeAnswer: async (input: { id: string; text: string }) => {
		await need(ports).answer(input.id, input.text);

		return { ok: true as const };
	},
	intakeRevise: async (input: { id: string; comment: string }) => {
		await need(ports).revise(input.id, input.comment);

		return { ok: true as const };
	},
	intakeApprove: async (input: {
		id: string;
		brief: unknown;
		acceptRunbook?: boolean;
		tracker?: string;
	}) =>
		need(ports).approve(
			input.id,
			input.brief,
			input.acceptRunbook === true,
			input.tracker,
		),
	intakeDiscard: async (input: { id: string }) => {
		await need(ports).discard(input.id);

		return { ok: true as const };
	},
});
