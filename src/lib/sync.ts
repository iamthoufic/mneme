// Local-first sync. IndexedDB (Dexie) is always the source of truth for the UI.
// When signed in with Google, dirty records are pushed to Firestore and remote
// changes are merged back in. Last write wins per record, except revision ticks,
// which are unioned so a tick made on any device is never lost.
import { liveQuery } from "dexie";
import { db, TABLES, type TableName, type Topic } from "./db";
import { mergeDone } from "./schedule";
import { createStore } from "./store";
import type { User } from "firebase/auth";

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const cloudAvailable = Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);

export type SyncStatus = "local" | "connecting" | "syncing" | "synced" | "offline" | "error";

export interface AccountState {
  user: { uid: string; name: string | null; email: string | null; photo: string | null } | null;
  status: SyncStatus;
  lastSync?: number;
  error?: string;
}

export const account = createStore<AccountState>({ user: null, status: "local" });

type FB = {
  auth: typeof import("firebase/auth");
  fs: typeof import("firebase/firestore");
  authInst: import("firebase/auth").Auth;
  store: import("firebase/firestore").Firestore;
};

let fb: FB | null = null;
let stop: (() => void)[] = [];

async function firebase(): Promise<FB> {
  if (fb) return fb;
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
  ]);
  const app = initializeApp(cfg);
  const authInst = auth.initializeAuth(app, {
    persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence],
    popupRedirectResolver: auth.browserPopupRedirectResolver,
  });
  const store = fs.initializeFirestore(app, { ignoreUndefinedProperties: true });
  fb = { auth, fs, authInst, store };
  return fb;
}

export async function initAccount() {
  if (!cloudAvailable) return;
  account.set((a) => ({ ...a, status: "connecting" }));
  try {
    const { auth, authInst } = await firebase();
    auth.getRedirectResult(authInst).catch(() => {});
    auth.onAuthStateChanged(authInst, (u) => {
      stopSync();
      if (u) startSync(u);
      else account.set({ user: null, status: "local" });
    });
  } catch (e) {
    account.set({ user: null, status: "error", error: String(e) });
  }
}

export async function signIn() {
  const { auth, authInst } = await firebase();
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await auth.signInWithPopup(authInst, provider);
  } catch (e: unknown) {
    const code = (e as { code?: string }).code ?? "";
    if (code.includes("popup-blocked") || code.includes("operation-not-supported")) {
      await auth.signInWithRedirect(authInst, provider);
    } else if (!code.includes("popup-closed") && !code.includes("cancelled-popup")) {
      throw e;
    }
  }
}

export async function signOut() {
  const { auth, authInst } = await firebase();
  await auth.signOut(authInst);
}

function stopSync() {
  stop.forEach((f) => f());
  stop = [];
}

const strip = <T extends { dirty?: unknown }>(r: T) => {
  const { dirty: _d, ...rest } = r;
  void _d;
  return rest;
};

function startSync(u: User) {
  account.set({
    user: { uid: u.uid, name: u.displayName, email: u.email, photo: u.photoURL },
    status: navigator.onLine ? "syncing" : "offline",
  });
  const { fs, store } = fb!;
  const col = (t: TableName) => fs.collection(store, "users", u.uid, t);

  // ---- pull: listen to every table ----
  for (const t of TABLES) {
    const unsub = fs.onSnapshot(
      col(t),
      async (snap) => {
        const changes = snap.docChanges().filter((c) => c.type !== "removed" && !c.doc.metadata.hasPendingWrites);
        if (!changes.length) return markSynced();
        await db.transaction("rw", db.table(t), async () => {
          for (const c of changes) {
            const remote = c.doc.data() as Record<string, unknown> & { id: string; updatedAt: number };
            const local = (await db.table(t).get(remote.id)) as (typeof remote & { dirty: 0 | 1 }) | undefined;
            if (t === "topics" && local) {
              const l = local as unknown as Topic;
              const r = remote as unknown as Topic;
              const merged = mergeDone(l.done, r.done);
              const same = (a: Topic["done"]) => JSON.stringify(mergeDone({}, a)) === JSON.stringify(merged);
              if (r.updatedAt > l.updatedAt) {
                // remote wins the fields; push back only if we had ticks it lacks
                await db.topics.put({ ...r, done: merged, dirty: same(r.done) ? 0 : 1 });
              } else if (!same(l.done) || !same(r.done)) {
                // local wins the fields; keep remote ticks too and make sure they get pushed
                await db.topics.put({ ...l, done: merged, dirty: same(r.done) ? l.dirty : 1 });
              }
              continue;
            }
            if (!local || remote.updatedAt > local.updatedAt) {
              await db.table(t).put({ ...remote, dirty: 0 });
            }
          }
        });
        markSynced();
      },
      (err) => account.set((a) => ({ ...a, status: "error", error: err.message })),
    );
    stop.push(unsub);
  }

  // ---- push: whenever anything is dirty ----
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pushing = false;
  const push = async () => {
    if (pushing || !navigator.onLine) return;
    pushing = true;
    try {
      for (const t of TABLES) {
        const dirty = await db.table(t).where("dirty").equals(1).toArray();
        for (let i = 0; i < dirty.length; i += 400) {
          const chunk = dirty.slice(i, i + 400);
          const batch = fs.writeBatch(store);
          chunk.forEach((r) => batch.set(fs.doc(col(t), r.id), strip(r)));
          account.set((a) => ({ ...a, status: "syncing" }));
          await batch.commit();
          // only clear the flag if the record was not edited again meanwhile
          await db.transaction("rw", db.table(t), async () => {
            for (const r of chunk) {
              const cur = await db.table(t).get(r.id);
              if (cur && cur.updatedAt === r.updatedAt) await db.table(t).update(r.id, { dirty: 0 });
            }
          });
        }
      }
      markSynced();
    } catch (e) {
      account.set((a) => ({ ...a, status: "error", error: (e as Error).message }));
    } finally {
      pushing = false;
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(push, 600);
  };
  const sub = liveQuery(() => Promise.all(TABLES.map((t) => db.table(t).where("dirty").equals(1).count()))).subscribe(
    (counts) => counts.some((n) => n > 0) && schedule(),
  );
  const online = () => {
    account.set((a) => ({ ...a, status: "syncing" }));
    schedule();
  };
  const offline = () => account.set((a) => ({ ...a, status: "offline" }));
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  stop.push(() => {
    sub.unsubscribe();
    clearTimeout(timer);
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
  });
}

function markSynced() {
  account.set((a) => (a.user ? { ...a, status: navigator.onLine ? "synced" : "offline", lastSync: Date.now(), error: undefined } : a));
}
