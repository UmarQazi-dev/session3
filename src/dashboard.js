import { auth, db, esc, money, slugify, portalUrl, compressImage } from "./firebase.js";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  doc, getDoc, setDoc, deleteDoc, addDoc, updateDoc, collection, query, where,
  getDocs, serverTimestamp, runTransaction,
} from "firebase/firestore";

const $ = (id) => document.getElementById(id);
const MAX_IMAGES = 4;

let user = null;
let profile = null;
let listings = [];
let editingId = null;
let images = []; // data URLs for the listing being edited

const show = (el, on = true) => $(el).classList.toggle("hidden", !on);
const say = (el, text, ok = false) => { $(el).textContent = text; $(el).className = `msg ${ok ? "ok" : "err"}`; };

$("slug-prefix").textContent = `${location.host}/realtor.html?u=`;
$("logout").onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  if (!u) return location.replace("/");
  user = u;
  $("who").textContent = u.email;
  const snap = await getDoc(doc(db, "users", u.uid));
  show("loading", false);
  if (snap.exists()) {
    profile = snap.data();
    openMain();
  } else {
    openProfile(true);
  }
});

// ---------- profile ----------
function openProfile(firstTime) {
  $("profile-title").textContent = firstTime ? "Set up your portal" : "Edit profile";
  $("p-name").value = profile?.name || user.displayName || "";
  $("p-slug").value = profile?.slug || slugify(user.displayName || user.email.split("@")[0]);
  $("p-phone").value = profile?.phone || "";
  $("p-email").value = profile?.publicEmail || user.email;
  $("p-bio").value = profile?.bio || "";
  show("profile-cancel", !firstTime);
  show("profile-card");
  show("main", false);
  say("profile-msg", "");
}

$("p-name").addEventListener("input", () => {
  if (!profile) $("p-slug").value = slugify($("p-name").value);
});
$("profile-cancel").onclick = openMain;
$("edit-profile").onclick = () => openProfile(false);

$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const slug = slugify($("p-slug").value);
  if (!slug) return say("profile-msg", "Please choose a link name.");
  const data = {
    name: $("p-name").value.trim(),
    slug,
    phone: $("p-phone").value.trim(),
    publicEmail: $("p-email").value.trim(),
    bio: $("p-bio").value.trim(),
    updatedAt: serverTimestamp(),
  };
  try {
    // Reserve the slug atomically so two realtors can't get the same link.
    await runTransaction(db, async (tx) => {
      const slugRef = doc(db, "slugs", slug);
      const s = await tx.get(slugRef);
      if (s.exists() && s.data().uid !== user.uid) throw new Error("taken");
      if (profile?.slug && profile.slug !== slug) tx.delete(doc(db, "slugs", profile.slug));
      tx.set(slugRef, { uid: user.uid });
      tx.set(doc(db, "users", user.uid), data, { merge: true });
    });
    profile = { ...profile, ...data };
    openMain();
  } catch (err) {
    say("profile-msg", err.message === "taken" ? "That link name is taken, try another." : err.message);
  }
});

// ---------- main ----------
async function openMain() {
  show("profile-card", false);
  show("main");
  const url = portalUrl(profile.slug);
  $("my-link").href = url;
  $("my-link").textContent = url;
  await loadListings();
}

$("copy-link").onclick = async () => {
  await navigator.clipboard.writeText(portalUrl(profile.slug));
  $("copy-link").textContent = "Copied!";
  setTimeout(() => ($("copy-link").textContent = "Copy link"), 1500);
};

async function loadListings() {
  const q = query(collection(db, "listings"), where("ownerUid", "==", user.uid));
  const snap = await getDocs(q);
  listings = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  renderListings();
}

function renderListings() {
  $("count").textContent = `(${listings.length})`;
  show("empty", listings.length === 0);
  $("listings").innerHTML = listings
    .map(
      (l) => `
    <article class="card">
      <div class="card-img" style="background-image:url('${l.images?.[0] || ""}')">
        <span class="badge">${esc(l.type)}</span>
        ${l.status && l.status !== "Available" ? `<span class="badge status">${esc(l.status)}</span>` : ""}
      </div>
      <div class="card-body">
        <div class="price">${money(l.price, l.currency)}</div>
        <h3>${esc(l.title)}</h3>
        <div class="muted">${esc(l.location || "")}</div>
        <div class="row">
          <button class="btn ghost small" data-edit="${l.id}">Edit</button>
          <button class="btn danger small" data-del="${l.id}">Delete</button>
        </div>
      </div>
    </article>`
    )
    .join("");
}

$("listings").addEventListener("click", async (e) => {
  const editId = e.target.dataset.edit;
  const delId = e.target.dataset.del;
  if (editId) openListing(listings.find((l) => l.id === editId));
  if (delId && confirm("Delete this property? This can't be undone.")) {
    await deleteDoc(doc(db, "listings", delId));
    await loadListings();
  }
});

// ---------- add / edit listing ----------
const fields = ["title", "price", "currency", "type", "location", "beds", "baths", "area", "status", "desc"];

function openListing(l = null) {
  editingId = l?.id || null;
  $("listing-title").textContent = l ? "Edit property" : "Add property";
  fields.forEach((f) => ($(`l-${f}`).value = l?.[f] ?? $(`l-${f}`).querySelector?.("option")?.value ?? ""));
  if (!l) fields.forEach((f) => { if ($(`l-${f}`).tagName !== "SELECT") $(`l-${f}`).value = ""; });
  images = [...(l?.images || [])];
  $("l-images").value = "";
  renderThumbs();
  say("listing-msg", "");
  show("listing-card");
  $("listing-card").scrollIntoView({ behavior: "smooth" });
}

$("new-listing").onclick = () => openListing();
$("l-cancel").onclick = () => show("listing-card", false);

function renderThumbs() {
  $("thumbs").innerHTML = images
    .map((src, i) => `<div class="thumb" style="background-image:url('${src}')"><button type="button" data-rm="${i}">✕</button></div>`)
    .join("");
}

$("thumbs").addEventListener("click", (e) => {
  if (e.target.dataset.rm !== undefined) {
    images.splice(Number(e.target.dataset.rm), 1);
    renderThumbs();
  }
});

$("l-images").addEventListener("change", async (e) => {
  const files = [...e.target.files].slice(0, MAX_IMAGES - images.length);
  if (e.target.files.length > files.length) say("listing-msg", `Max ${MAX_IMAGES} photos per property.`);
  say("listing-msg", "Processing photos…", true);
  for (const f of files) {
    try { images.push(await compressImage(f)); } catch (err) { say("listing-msg", err.message); }
  }
  e.target.value = "";
  renderThumbs();
  say("listing-msg", "");
});

$("listing-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = { ownerUid: user.uid, images, updatedAt: serverTimestamp() };
  fields.forEach((f) => (data[f] = $(`l-${f}`).value.trim()));
  data.price = Number(data.price) || 0;
  $("l-save").disabled = true;
  say("listing-msg", "Saving…", true);
  try {
    if (editingId) await updateDoc(doc(db, "listings", editingId), data);
    else await addDoc(collection(db, "listings"), { ...data, createdAt: serverTimestamp() });
    show("listing-card", false);
    await loadListings();
  } catch (err) {
    say("listing-msg", err.message);
  } finally {
    $("l-save").disabled = false;
  }
});
