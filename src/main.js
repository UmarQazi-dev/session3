import { auth } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";

const $ = (id) => document.getElementById(id);
const msg = $("message");

function show(text, type = "error") {
  msg.textContent = text;
  msg.className = `message ${type}`;
}

function friendly(err) {
  const map = {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/user-not-found": "No account with that email.",
    "auth/wrong-password": "Wrong password.",
    "auth/email-already-in-use": "That email is already registered.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Please enter a valid email.",
    "auth/too-many-requests": "Too many attempts. Try again later.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "auth/operation-not-allowed": "This sign-in method isn't enabled in Firebase Console.",
  };
  return map[err.code] || err.message;
}

function setTab(tab) {
  const login = tab === "login";
  $("tab-login").classList.toggle("active", login);
  $("tab-signup").classList.toggle("active", !login);
  $("login-form").classList.toggle("hidden", !login);
  $("signup-form").classList.toggle("hidden", login);
  show("", "");
}
$("tab-login").onclick = () => setTab("login");
$("tab-signup").onclick = () => setTab("signup");

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("login-email").value, $("login-password").value);
  } catch (err) {
    show(friendly(err));
  }
});

$("signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("signup-password").value !== $("signup-confirm").value) {
    return show("Passwords don't match.");
  }
  try {
    const { user } = await createUserWithEmailAndPassword(
      auth,
      $("signup-email").value,
      $("signup-password").value
    );
    await updateProfile(user, { displayName: $("signup-name").value });
    renderUser(user);
  } catch (err) {
    show(friendly(err));
  }
});

$("forgot").onclick = async () => {
  const email = $("login-email").value;
  if (!email) return show("Enter your email first.");
  try {
    await sendPasswordResetEmail(auth, email);
    show("Password reset email sent.", "success");
  } catch (err) {
    show(friendly(err));
  }
};

$("google-btn").onclick = async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    show(friendly(err));
  }
};

$("logout-btn").onclick = () => signOut(auth);

function renderUser(user) {
  $("user-info").textContent = `${user.displayName || "User"} — ${user.email}`;
}

onAuthStateChanged(auth, (user) => {
  if (user) return location.replace("/dashboard.html");
  $("auth-view").classList.toggle("hidden", !!user);
  $("user-view").classList.toggle("hidden", !user);
  show("", "");
  if (user) renderUser(user);
});
