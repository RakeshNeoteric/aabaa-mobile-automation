/**
 * Reusable test data. Account credentials come from .env (config/env.ts), never from here.
 */
export const testData = {
  /** QA Kutcom owned by the main test account, at the emulator's Hyderabad GPS fix. */
  joinTarget: {
    kutcomName: process.env.JOIN_TARGET_KUTCOM ?? 'QA Lotus Residency',
    existingHouse: process.env.JOIN_TARGET_EXISTING_HOUSE ?? '12A',
  },
  houseNumbers: {
    withSymbols: { typed: 'A/12-#3@!', kept: 'A/12-#3' },
    long40: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcd',
    /** Unique per run, e.g. "QA4821". */
    unique: () => `QA${Math.floor(1000 + Math.random() * 9000)}`,
  },
  locations: {
    noResultSearch: 'zzqqxx123',
  },
} as const;
