// A fake of expo-sqlite's key-value store, kept in memory. jest.setup.ts
// empties it before each test. `store.failNext` makes the next read or write
// throw, like a broken disk.
const values = new Map<string, string>();

export const store = {
  values,
  failNext: false,
  reset() {
    values.clear();
    store.failNext = false;
  },
};

function check() {
  if (store.failNext) {
    store.failNext = false;
    throw new Error("disk");
  }
}

const Storage = {
  getItemSync(key: string): string | null {
    check();
    return values.get(key) ?? null;
  },
  setItemSync(key: string, value: string): void {
    check();
    values.set(key, value);
  },
  removeItemSync(key: string): boolean {
    check();
    return values.delete(key);
  },
  clearSync(): boolean {
    check();
    values.clear();
    return true;
  },
};

export default Storage;
