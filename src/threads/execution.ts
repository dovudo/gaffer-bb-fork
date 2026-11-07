import { z } from "zod";
import type { Preset } from "../store/index.js";

const execution = z.object({
	providerId: z.string().min(1),
	model: z.string().min(1),
	reasoningLevel: z.enum([
		"none",
		"low",
		"medium",
		"high",
		"xhigh",
		"ultracode",
		"max",
		"ultra",
	]),
	permissionMode: z.enum(["accept-edits", "auto", "full"]),
});

// Validates the preset's free-text fields at the bb boundary.
export const executionOf = (preset: Preset, model?: string) =>
	execution.parse({
		providerId: preset.providerId,
		model: model ?? preset.modelId,
		reasoningLevel: preset.reasoningLevel,
		permissionMode: preset.permissionMode,
	});
