export const SECTION_IDS = ["identity", "pricing", "housekeeping"] as const;

export type SectionId = (typeof SECTION_IDS)[number];
