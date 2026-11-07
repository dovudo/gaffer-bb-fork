import type { z } from "zod";
import { agentBlocks } from "./catalogue-agent.js";
import { gitBlocks } from "./catalogue-git.js";
import { simpleBlocks } from "./catalogue-simple.js";
import type { Block, BlockKind } from "./types.js";

export const catalogue = {
	...simpleBlocks,
	...agentBlocks,
	...gitBlocks,
} satisfies Record<BlockKind, Block>;

// The params schema of a kind, for checks that run before an effect is built.
export const paramsSchemaOf = (kind: BlockKind): z.ZodType =>
	catalogue[kind].schema;
