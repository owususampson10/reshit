// Saved display settings (theme, text size) never leak from one test into the next.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { store } = require("expo-sqlite/kv-store");

beforeEach(() => store.reset());
