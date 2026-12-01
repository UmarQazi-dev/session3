// End-to-end check against the real Firebase project: signup, profile+slug,
// listing create/update, public read, security rules, then cleanup.
// Run: node scripts/smoke-test.mjs
import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut, deleteUser, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, addDoc, updateDoc, deleteDoc, collection, query, where, getDocs, runTransaction, serverTimestamp } from "firebase/firestore";

const app = initializeApp({
  apiKey: "AIzaSyBzjXnftKlCJqzi1wQ1Qk9FV3AYrLpWzjA",
  authDomain: "vibecoding-session3.firebaseapp.com",
  projectId: "vibecoding-session3",
});
const auth = getAuth(app);
const db = getFirestore(app);

const id = Math.random().toString(36).slice(2, 8);
const email = `smoke-${id}@example.com`;
const password = `T3st-${crypto.randomUUID()}`;
const slug = `smoke-${id}`;
let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log("  ✔", m); };
const bad = (m, e) => { fail++; console.log("  ✘", m, e?.code || e?.message || ""); };
async function expectDenied(label, fn) {
  try { await fn(); bad(`${label} (was allowed!)`); } catch (e) { e.code === "permission-denied" ? ok(`${label} blocked`) : bad(label, e); }
}

const { user } = await createUserWithEmailAndPassword(auth, email, password);
ok("signup");

await runTransaction(db, async (tx) => {
  const r = doc(db, "slugs", slug);
  if ((await tx.get(r)).exists()) throw new Error("taken");
  tx.set(r, { uid: user.uid });
  tx.set(doc(db, "users", user.uid), { name: "Smoke Realty", slug, phone: "+923001234567", bio: "test", updatedAt: serverTimestamp() });
});
ok("profile + slug saved");

const listingRef = await addDoc(collection(db, "listings"), {
  ownerUid: user.uid, title: "Test House", price: 15000000, currency: "PKR", type: "For Sale",
  images: ["data:image/jpeg;base64,/9j/"], createdAt: serverTimestamp(),
});
ok("listing created");
await updateDoc(listingRef, { price: 14500000 });
ok("listing updated");

await expectDenied("writing another user's profile", () => setDoc(doc(db, "users", "someone-else"), { name: "x" }));
await expectDenied("listing with fake owner", () => addDoc(collection(db, "listings"), { ownerUid: "someone-else", title: "x" }));

// Public (logged-out) read, like a visitor opening the portal link
await signOut(auth);
const s = await getDoc(doc(db, "slugs", slug));
const uid = s.data().uid;
const prof = (await getDoc(doc(db, "users", uid))).data();
const ls = await getDocs(query(collection(db, "listings"), where("ownerUid", "==", uid)));
prof.name === "Smoke Realty" && ls.size === 1 && ls.docs[0].data().price === 14500000
  ? ok("public portal read (logged out)") : bad("public portal read");
await expectDenied("logged-out edit of listing", () => updateDoc(listingRef, { price: 1 }));

// Cleanup
await signInWithEmailAndPassword(auth, email, password);
await deleteDoc(listingRef);
await deleteDoc(doc(db, "slugs", slug));
await deleteDoc(doc(db, "users", user.uid));
await deleteUser(auth.currentUser);
ok("cleanup (test data + test account deleted)");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
