import { z } from "zod";
import type { BoardData } from "../../src/flow/index.js";

// Core task data as the database could hold it, unchecked: for malformed pins.
export const rawData = (value: unknown): BoardData =>
	z.custom<BoardData>().parse(value);
