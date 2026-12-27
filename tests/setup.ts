// Node-Umgebung für die Store-Tests.
//
// Der Store nutzt die persist-Middleware von zustand, deren Default-Storage
// (zustand 5.1) als `() => window.localStorage` ausgeführt wird. In Node-
// Prozessen existiert weder window noch localStorage – deshalb werden hier
// vor dem ersten Store-Import In-Memory-Stubs installiert. Jede Test-Datei
// importiert './setup' ALS ERSTES.

const backing = new Map<string, string>();

const localStorageStub: Storage = {
  getItem: (key: string): string | null => (backing.has(key) ? (backing.get(key) as string) : null),
  setItem: (key: string, value: string): void => {
    backing.set(key, String(value));
  },
  removeItem: (key: string): void => {
    backing.delete(key);
  },
  clear: (): void => {
    backing.clear();
  },
  key: (index: number): string | null => Array.from(backing.keys())[index] ?? null,
  get length(): number {
    return backing.size;
  },
};

const globals = globalThis as unknown as { localStorage: Storage; window: { localStorage: Storage } };
globals.localStorage = localStorageStub;
globals.window = { localStorage: localStorageStub };

export {};
