import { db, esc, money } from "./firebase.js";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";

const $ = (id) => document.getElementById(id);
const slug = new URLSearchParams(location.search).get("u");
let listings = [];
let profile = null;

async function load() {
  if (!slug) return notFound();
  const s = await getDoc(doc(db, "slugs", slug));
  if (!s.exists()) return notFound();
  const uid = s.data().uid;
  const p = await getDoc(doc(db, "users", uid));
  profile = p.data() || {};
  document.title = `${profile.name} — Properties`;
  $("r-name").textContent = profile.name;
  $("r-bio").textContent = profile.bio || "";
  const phoneDigits = (profile.phone || "").replace(/[^\d+]/g, "");
  $("r-contact").innerHTML = [
    profile.phone && `<a class="btn light" href="tel:${esc(phoneDigits)}">📞 ${esc(profile.phone)}</a>`,
    profile.phone && `<a class="btn light" target="_blank" href="https://wa.me/${esc(phoneDigits.replace("+", ""))}">💬 WhatsApp</a>`,
    profile.publicEmail && `<a class="btn light" href="mailto:${esc(profile.publicEmail)}">✉️ ${esc(profile.publicEmail)}</a>`,
  ].filter(Boolean).join("");

  const snap = await getDocs(query(collection(db, "listings"), where("ownerUid", "==", uid)));
  listings = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  render();
}

function notFound() {
  $("r-name").textContent = "Realtor not found";
  $("r-bio").textContent = "Check the link and try again.";
}

function render() {
  const f = $("filter").value;
  const list = listings.filter((l) => !f || l.type === f);
  $("count").textContent = `(${list.length})`;
  $("empty").classList.toggle("hidden", list.length > 0);
  $("listings").innerHTML = list
    .map(
      (l) => `
    <article class="card clickable" data-id="${l.id}">
      <div class="card-img" style="background-image:url('${l.images?.[0] || ""}')">
        <span class="badge">${esc(l.type)}</span>
        ${l.status && l.status !== "Available" ? `<span class="badge status">${esc(l.status)}</span>` : ""}
      </div>
      <div class="card-body">
        <div class="price">${money(l.price, l.currency)}${l.type === "For Rent" ? "<small>/month</small>" : ""}</div>
        <h3>${esc(l.title)}</h3>
        <div class="muted">${esc(l.location || "")}</div>
        <div class="facts">${facts(l)}</div>
      </div>
    </article>`
    )
    .join("");
}

const facts = (l) =>
  [l.beds && `🛏 ${esc(l.beds)} bed`, l.baths && `🛁 ${esc(l.baths)} bath`, l.area && `📐 ${esc(l.area)}`]
    .filter(Boolean).join(" · ");

$("filter").onchange = render;

$("listings").addEventListener("click", (e) => {
  const card = e.target.closest("[data-id]");
  if (!card) return;
  const l = listings.find((x) => x.id === card.dataset.id);
  $("detail-body").innerHTML = `
    <button class="close" onclick="this.closest('dialog').close()">✕</button>
    <div class="gallery">${(l.images || []).map((src) => `<img src="${src}" alt="">`).join("")}</div>
    <div class="detail-text">
      <div class="price">${money(l.price, l.currency)}${l.type === "For Rent" ? "<small>/month</small>" : ""}</div>
      <h2>${esc(l.title)}</h2>
      <div class="muted">${esc(l.location || "")} · ${esc(l.type)} · ${esc(l.status || "Available")}</div>
      <div class="facts">${facts(l)}</div>
      <p class="desc">${esc(l.desc || "")}</p>
      ${profile.phone ? `<a class="btn" target="_blank" href="https://wa.me/${esc(profile.phone.replace(/[^\d]/g, ""))}?text=${encodeURIComponent(`Hi, I'm interested in: ${l.title}`)}">💬 Ask about this property</a>` : ""}
    </div>`;
  $("detail").showModal();
});

$("detail").addEventListener("click", (e) => { if (e.target === $("detail")) $("detail").close(); });

load().catch((err) => { $("r-name").textContent = "Couldn't load portal"; $("r-bio").textContent = err.message; });
