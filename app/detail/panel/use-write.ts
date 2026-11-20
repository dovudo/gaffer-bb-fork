import { useMemo } from "react";
import type { Human } from "./use-human.js";
import { writeDetail } from "./write-detail.js";

/** A version conflict shows the task as it is now, with the conflict as the error. */
export const useWrite = (human: Human, key: string, version: number | null) =>
	useMemo(() => writeDetail(human, key, version), [human, key, version]);
