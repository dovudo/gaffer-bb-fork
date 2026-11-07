import { createContext } from "react";
import type { GafferNav } from "../types/index.js";

export const GafferNavContext = createContext<GafferNav | null>(null);

export const LINK_CLASS =
	"cursor-pointer font-mono text-xs text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm";
