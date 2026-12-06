// A pretend share sheet for tests: remembers what it was given, and what the
// file held at that moment (it is removed once the sheet closes).
import { disk } from "./expo-file-system";

export const sheet = {
  available: true,
  shared: [] as { url: string; contents: string | undefined; options: unknown }[],
  reset() {
    this.available = true;
    this.shared = [];
  },
};

export const isAvailableAsync = jest.fn(async () => sheet.available);
export const shareAsync = jest.fn(async (url: string, options?: unknown) => {
  sheet.shared.push({ url, contents: disk.files.get(url), options });
});
