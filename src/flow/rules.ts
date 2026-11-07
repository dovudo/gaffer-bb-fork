import { EffectName as E, StageName } from "./types.js";

export const isStageName = (value: string): value is StageName =>
	Object.values<string>(StageName).includes(value);

export const isEffectName = (value: string): value is E =>
	Object.values<string>(E).includes(value);
