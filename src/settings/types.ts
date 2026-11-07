import type { z } from "zod";
import type { settingsPatch, settingsSchema, verifyCommand } from "./schema.js";

export type VerifyCommand = z.infer<typeof verifyCommand>;

export type Settings = z.infer<typeof settingsSchema>;

export type SettingsPatch = z.infer<typeof settingsPatch>;
