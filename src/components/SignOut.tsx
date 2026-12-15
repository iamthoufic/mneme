import { useCallback, useEffect, useState } from "react";
import { LogOut, Users } from "lucide-react";
import { account, flushSync, signOut, unsyncedCount } from "../lib/sync";
import { clearDevice, signOutAndClear } from "../lib/tasks";
import { useStore } from "../lib/store";
import { Modal, toast } from "./ui";

const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

/** Signing out asks what happens to the notes here, because the device may be shared. */
export function SignOut() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0); // changes that would be lost
  const close = useCallback(() => !busy && setOpen(false), [busy]);

  const run = async (clear: boolean, force = false) => {
    setBusy(true);
    try {
      if (!clear) return await signOut();
      const waiting = force ? 0 : await flushSync();
      if (!waiting) return await signOutAndClear();
      setLeft(waiting);
    } catch (e) {
      toast(`Couldn't sign out: ${(e as Error).message}`);
    }
    setBusy(false);
  };

  return (
    <>
      <div>
        <button className="btn" onClick={() => (setLeft(0), setOpen(true))}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
      {open && (
        <Modal onClose={close} className="sm">
          <div className="cell-head">
            <span className="ic">
              <LogOut size={18} />
            </span>
            <h3>{left ? "Some changes haven't synced" : "Sign out"}</h3>
          </div>
          {left ? (
            <p className="muted" style={{ margin: "10px 0 18px" }}>
              {changes(left)} couldn't be uploaded to your account. If you remove everything now, {left === 1 ? "it is" : "they are"} lost for good. Check your connection and try again.
            </p>
          ) : (
            <p className="muted" style={{ margin: "10px 0 18px" }}>
              On a shared computer, remove your notes, settings and AI keys from this device. Your synced notes stay in your account and come back when you sign in. If you keep them here, anyone using this
              device can see them.
            </p>
          )}
          <div className="hstack" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
            {left ? (
              <>
                <button className="btn ghost danger" disabled={busy} onClick={() => run(true, true)}>
                  Remove anyway
                </button>
                <button className="btn primary" disabled={busy} onClick={() => run(true)}>
                  {busy ? "Syncing…" : "Try again"}
                </button>
              </>
            ) : (
              <>
                <button className="btn ghost" disabled={busy} onClick={() => run(false)}>
                  Keep on this device
                </button>
                <button className="btn primary" disabled={busy} onClick={() => run(true)}>
                  {busy ? "Signing out…" : "Remove and sign out"}
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Shown when someone signs in while another account's notes are still on this device. */
export function OtherAccount() {
  const { blocked } = useStore(account);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    setBusy(false);
    if (blocked) unsyncedCount().then(setWaiting);
  }, [blocked]);
  const act = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      setBusy(false);
      toast((e as Error).message);
    }
  };
  const cancel = () => void (!busy && act(signOut));
  if (!blocked) return null;
  return (
    <Modal onClose={cancel} className="sm">
      <div className="cell-head">
        <span className="ic">
          <Users size={18} />
        </span>
        <h3>Another account's notes are here</h3>
      </div>
      <p className="muted" style={{ margin: "10px 0 18px" }}>
        This device still has notes from a different Google account. To use {blocked.email ?? "this account"} here, remove them first. What that account already synced stays safe in it.
        {waiting > 0 && (
          <>
            {" "}
            <strong>{changes(waiting)} never synced and will be lost.</strong> To keep {waiting === 1 ? "it" : "them"}, cancel and sign in with the other account first.
          </>
        )}
      </p>
      <div className="hstack" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button className="btn ghost" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button className="btn danger-solid" disabled={busy} onClick={() => act(clearDevice)}>
          {busy ? "Removing…" : "Remove and continue"}
        </button>
      </div>
    </Modal>
  );
}
