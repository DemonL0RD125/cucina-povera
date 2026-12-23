import {
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile
} from "./firebase-config.js";

const $ = (selector) => document.querySelector(selector);

const ERRORS = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use": "That email already has an account. Log in or use Forgot password.",
  "auth/weak-password": "Password is too weak. Use at least 8 characters.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, then try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/operation-not-allowed": "This sign-in method is turned off in Firebase.",
  "auth/unauthorized-domain": "This domain is not authorized in Firebase.",
  "auth/account-exists-with-different-credential": "That email uses another sign-in method."
};

let signingUp = false;
let busy = false;

function say(text, ok = false) {
  const message = $("#message");
  message.textContent = text;
  message.style.color = ok ? "#1f5c38" : "#a53520";
  message.hidden = !text;
}

function fail(input, text) {
  input.setAttribute("aria-invalid", "true");
  input.focus();
  say(text);
}

function clearErrors() {
  say("");
  document.querySelectorAll("[aria-invalid]").forEach((input) => input.removeAttribute("aria-invalid"));
}

function setBusy(value) {
  busy = value;
  $("#submit").disabled = value;
  $("#google").disabled = value;
  $("#forgot").disabled = value;
  $("#submit").textContent = value ? "Please wait..." : signingUp ? "Sign up" : "Log in";
}

function showForm() {
  $("#loading").hidden = true;
  $("#card").hidden = false;
}

function setMode(signup) {
  signingUp = signup;
  clearErrors();
  $("#nameField").hidden = !signup;
  $("#confirmField").hidden = !signup;
  $("#forgot").hidden = signup;
  $("#subtitle").textContent = signup ? "Create your account." : "Log in to plan your meals.";
  $("#submit").textContent = signup ? "Sign up" : "Log in";
  $("#switchText").textContent = signup ? "Have an account?" : "No account?";
  $("#switchMode").textContent = signup ? "Log in" : "Sign up";
  $("#password").autocomplete = signup ? "new-password" : "current-password";
  $("#password").value = "";
  $("#confirm").value = "";
}

const needsVerification = (user) =>
  !user.emailVerified && user.providerData.some((provider) => provider.providerId === "password");

// Sends a signed-in person to the user app, or stops them if the email is not verified.
async function enter(user) {
  if (needsVerification(user)) {
    await signOut(auth);
    showForm();
    say("Verify your email first. Open the link we sent, then log in.");
    return;
  }
  location.replace("user/user-dashboard.html");
}

async function run(action) {
  clearErrors();
  setBusy(true);
  try {
    await action();
  } catch (error) {
    if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") {
      console.error(error);
      say(ERRORS[error.code] || "Something went wrong. Please try again.");
    }
  } finally {
    setBusy(false);
  }
}

async function signUp(username, email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: username });
  await sendEmailVerification(user);
  await signOut(auth);
  setMode(false);
  say("Account created. Open the link in your email, then log in.", true);
}

async function logIn(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  if (needsVerification(user)) await sendEmailVerification(user).catch(() => {});
  await enter(user);
}

$("#form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (busy) return;
  clearErrors();
  const username = $("#username").value.trim();
  const email = $("#email").value.trim();
  const password = $("#password").value;

  if (signingUp && !username) return fail($("#username"), "Enter a username.");
  if (!email || !$("#email").validity.valid) return fail($("#email"), "Enter a valid email address.");
  if (!password) return fail($("#password"), "Enter your password.");
  if (signingUp && password.length < 8) return fail($("#password"), "Use at least 8 characters.");
  if (signingUp && password !== $("#confirm").value) return fail($("#confirm"), "Passwords do not match.");

  run(() => (signingUp ? signUp(username, email, password) : logIn(email, password)));
});

$("#forgot").addEventListener("click", () => {
  clearErrors();
  const email = $("#email").value.trim();
  if (!email || !$("#email").validity.valid) return fail($("#email"), "Type your email first, then press Forgot password.");
  run(async () => {
    await sendPasswordResetEmail(auth, email);
    say("If that email has an account, a reset link is on its way.", true);
  });
});

$("#google").addEventListener("click", () =>
  run(async () => {
    const { user } = await signInWithPopup(auth, googleProvider);
    await enter(user);
  })
);

$("#switchMode").addEventListener("click", () => {
  if (!busy) setMode(!signingUp);
});

$("#togglePassword").addEventListener("click", () => {
  const show = $("#password").type === "password";
  $("#password").type = show ? "text" : "password";
  $("#confirm").type = show ? "text" : "password";
  const button = $("#togglePassword");
  button.textContent = show ? "Hide" : "Show";
  button.setAttribute("aria-label", show ? "Hide password" : "Show password");
  button.setAttribute("aria-pressed", String(show));
});

// Only the first auth state matters here. Later changes come from the handlers above.
const stop = onAuthStateChanged(auth, (user) => {
  queueMicrotask(() => stop());
  if (!user) return showForm();
  enter(user).catch((error) => {
    console.error(error);
    showForm();
  });
});