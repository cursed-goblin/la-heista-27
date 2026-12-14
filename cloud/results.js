// La Heista '27 — result writes
// -----------------------------------------------------------------------------
// Gemini suggested checking for a duplicate position by running a query
// (`getDocs`) inside a `runTransaction`. That does not work: Firestore
// transactions can only read individual document references, never queries,
// and every read must happen before any write. The query would run outside the
// transaction snapshot, so two admins could still both take 1st place.
//
// The safe fix is structural: the document ID *is* the slot.
//
//     results/e-best-manager__p1
//     results/e-best-manager__p2
//     results/e-best-manager__p3
//
// Firestore document IDs are unique, and `cloud/firestore.rules` rejects any
// result whose ID does not equal "<eventId>__p<position>". Duplicate positions
// are therefore impossible even with simultaneous writes, with no transaction
// and no query. A transaction is still used below only to give the operator a
// friendly "this slot is taken" message before overwriting.

import {
  doc,
  runTransaction,
  deleteDoc,
  collection,
  addDoc,
} from "firebase/firestore";

/** Deterministic slot ID. Must match validResult() in firestore.rules. */
export function slotId(eventId, position) {
  return `${eventId}__p${position}`;
}

/**
 * Write one event-position result.
 *
 * @param {Firestore} db
 * @param {object} data  { eventId, teamId, position, names, score, points?, published? }
 * @param {object} opts  { overwrite = false }
 * @returns {Promise<{ id: string, replaced: boolean }>}
 * @throws if the slot already holds a different team and overwrite is false.
 */
export async function saveResult(db, data, { overwrite = false } = {}) {
  const { eventId, teamId, position } = data;
  if (!eventId || !teamId || ![1, 2, 3].includes(position)) {
    throw new Error("saveResult needs eventId, teamId and position 1–3");
  }

  const ref = doc(db, "results", slotId(eventId, position));

  const payload = {
    eventId,
    teamId,
    position,
    names: String(data.names ?? "").slice(0, 300),
    score: String(data.score ?? "").slice(0, 120),
    published: data.published !== false,
    at: new Date().toISOString(),
  };

  // `points` is optional: omit it to use the fest-wide points table.
  if (data.points !== undefined && data.points !== null && data.points !== "") {
    const pts = Number(data.points);
    if (!Number.isInteger(pts) || pts < 0 || pts > 100) {
      throw new Error("points override must be a whole number 0–100");
    }
    payload.points = pts;
  }

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref); // document ref only — this is allowed
    if (snap.exists() && !overwrite) {
      const current = snap.data();
      if (current.teamId !== teamId) {
        throw new Error(
          `Position ${position} is already taken by ${current.teamId}. ` +
            `Clear it first, or pass { overwrite: true }.`
        );
      }
    }
    tx.set(ref, payload);
    return { id: ref.id, replaced: snap.exists() };
  });
}

/** Remove a result from a slot. */
export async function clearResult(db, eventId, position) {
  await deleteDoc(doc(db, "results", slotId(eventId, position)));
}

/** Move a result between positions safely: clear the old slot, then write the new one. */
export async function moveResult(db, eventId, fromPosition, toPosition, data) {
  if (fromPosition === toPosition) return saveResult(db, data, { overwrite: true });
  await clearResult(db, eventId, fromPosition);
  return saveResult(db, { ...data, position: toPosition }, { overwrite: true });
}

/**
 * Append an audit entry. Rules force uid to equal the signed-in user and
 * forbid updates/deletes, so this log cannot be rewritten by anyone.
 */
export async function logAction(db, user, action, target, details = "") {
  await addDoc(collection(db, "audit"), {
    action: String(action).slice(0, 60),
    target: String(target).slice(0, 200),
    details: String(details).slice(0, 2000),
    uid: user.uid,
    email: user.email ?? "",
    at: new Date().toISOString(),
    // serverTimestamp is not used because rules validate `at` as a string.
  });
}

/** Convenience: save + audit in one call, so no write is ever unlogged. */
export async function saveResultAudited(db, user, data, opts) {
  const res = await saveResult(db, data, opts);
  await logAction(
    db,
    user,
    "result.save",
    res.id,
    `${data.teamId} · position ${data.position} · ${data.score ?? ""}`
  );
  return res;
}
