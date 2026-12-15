import "fake-indexeddb/auto";
import { beforeEach, expect, test, vi } from "vitest";

// A stand-in for Firebase: records uploads and lets a test sign accounts in and out.
const cloud = vi.hoisted(() => ({ uploads: [] as string[], onUser: (_u: unknown) => {}, pull: {} as Record<string, (snap: unknown) => void> }));
vi.mock("firebase/app", () => ({ initializeApp: () => ({}) }));
vi.mock("firebase/auth", () => ({
  initializeAuth: () => ({}),
  indexedDBLocalPersistence: {},
  browserLocalPersistence: {},
  browserPopupRedirectResolver: {},
  getRedirectResult: async () => null,
  onAuthStateChanged: (_a: unknown, f: (u: unknown) => void) => void (cloud.onUser = f),
  signOut: async () => cloud.onUser(null),
}));
vi.mock("firebase/firestore", () => ({
  initializeFirestore: () => ({}),
  collection: (_s: unknown, ...path: string[]) => path.join("/"),
  doc: (col: string, id: string) => `${col}/${id}`,
  onSnapshot: (col: string, f: (snap: unknown) => void) => ((cloud.pull[col] = f), () => delete cloud.pull[col]),
  writeBatch: () => {
    const refs: string[] = [];
    return { set: (ref: string) => refs.push(ref), commit: async () => void cloud.uploads.push(...refs) };
  },
}));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
vi.stubGlobal("navigator", { onLine: true });
for (const k of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "APP_ID"]) vi.stubEnv(`VITE_FIREBASE_${k}`, "test");

const { db } = await import("./db");
const { account, flushSync, initAccount, signOut, unsyncedCount } = await import("./sync");
const { ensureDefaultSubjects } = await import("./repo");
await initAccount();
expect(account.get().error).toBeUndefined();

const person = (uid: string) => ({ uid, displayName: uid, email: `${uid}@example.com`, photoURL: null });
const note = (id: string) => db.notes.put({ id, body: "private", updatedAt: Date.now(), dirty: 1 });

beforeEach(async () => {
  cloud.onUser(null);
  store.clear();
  cloud.uploads = [];
  await Promise.all([db.notes.clear(), db.subjects.clear()]);
});

test("a second account never receives the first account's unsynced notes", async () => {
  cloud.onUser(person("asha"));
  await signOut();
  await note("2026-12-15");
  cloud.onUser(person("ravi"));
  expect(account.get()).toMatchObject({ user: null, blocked: { email: "ravi@example.com" } });
  await new Promise((r) => setTimeout(r, 900)); // longer than the upload delay
  expect(cloud.uploads).toEqual([]);
  expect(await unsyncedCount()).toBe(1);
  await signOut();
  expect(account.get().blocked).toBeUndefined();
});

test("the same account picks up where it left off", async () => {
  cloud.onUser(person("asha"));
  await signOut();
  await note("2026-12-15");
  cloud.onUser(person("asha"));
  expect(await flushSync()).toBe(0);
  expect(cloud.uploads).toEqual(["users/asha/notes/2026-12-15"]);
});

test("notes made before any sign-in still upload to the first account", async () => {
  await note("2026-12-14");
  cloud.onUser(person("asha"));
  expect(await flushSync()).toBe(0);
  expect(cloud.uploads).toEqual(["users/asha/notes/2026-12-14"]);
});

test("offline sign-out reports what hasn't been uploaded", async () => {
  cloud.onUser(person("asha"));
  vi.stubGlobal("navigator", { onLine: false });
  await note("2026-12-13");
  expect(await flushSync()).toBe(1);
  vi.stubGlobal("navigator", { onLine: true });
});

test("a fresh device keeps the person's own subject names", async () => {
  await ensureDefaultSubjects();
  expect(await unsyncedCount()).toBe(0);
  cloud.onUser(person("asha"));
  const mine = { id: "s_ent", name: "Ear, nose, throat", short: "ENT", color: "#123456", order: 0, updatedAt: 5 };
  cloud.pull["users/asha/subjects"]({ docChanges: () => [{ type: "added", doc: { metadata: { hasPendingWrites: false }, data: () => mine } }] });
  await vi.waitFor(async () => expect((await db.subjects.get("s_ent"))?.name).toBe("Ear, nose, throat"));
  expect(cloud.uploads).toEqual([]);
});
