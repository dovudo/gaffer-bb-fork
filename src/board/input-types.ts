import type { z } from "zod";
import type * as input from "./inputs.js";
import type { runActionInput } from "./inputs-flow.js";

export type KeyInput = z.infer<typeof input.keyInput>;
export type VersionInput = z.infer<typeof input.versionInput>;
export type TrackerInput = z.infer<typeof input.trackerInput>;
export type CreateInput = z.infer<typeof input.createInput>;
export type UpdateInput = z.infer<typeof input.updateInput>;
export type EditInput = z.infer<typeof input.editInput>;
export type CommentInput = z.infer<typeof input.commentInput>;
export type MoveInput = z.infer<typeof input.moveInput>;
export type StopInput = z.infer<typeof input.stopInput>;
export type MarkMergedInput = z.infer<typeof input.markMergedInput>;
export type SetStatusInput = z.infer<typeof input.setStatusInput>;
export type DeleteInput = z.infer<typeof input.deleteInput>;
export type RequestChangesInput = z.infer<typeof input.requestChangesInput>;
export type RevertInput = z.infer<typeof input.revertInput>;
export type RunActionInput = z.infer<typeof runActionInput>;
