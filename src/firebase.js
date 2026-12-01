import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Web config is safe to ship in client code (it's not a secret).
const firebaseConfig = {
  apiKey: "AIzaSyBzjXnftKlCJqzi1wQ1Qk9FV3AYrLpWzjA",
  authDomain: "vibecoding-session3.firebaseapp.com",
  projectId: "vibecoding-session3",
  storageBucket: "vibecoding-session3.firebasestorage.app",
  messagingSenderId: "302654427437",
  appId: "1:302654427437:web:732eac60d03f5f3df983a4",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// ---- shared helpers ----
export const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const money = (n, cur = "PKR") =>
  `${cur} ${Number(n || 0).toLocaleString()}`;

export const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export const portalUrl = (slug) => `${location.origin}/realtor.html?u=${encodeURIComponent(slug)}`;

/**
 * Shrinks an image file to a JPEG data URL under ~180 KB so it can live
 * inside a Firestore document (works on the free Spark plan, no Storage needed).
 */
export async function compressImage(file, maxSide = 1200, maxBytes = 180_000) {
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = URL.createObjectURL(file);
  });
  let side = maxSide;
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.8, 0.65, 0.5]) {
      const url = c.toDataURL("image/jpeg", q);
      if (url.length * 0.75 < maxBytes) return url;
    }
    side = Math.round(side * 0.75);
  }
  throw new Error("Image is too large to compress.");
}
