import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app-check.js";
import { getAI, getGenerativeModel, GoogleAIBackend } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-ai.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCJLwqXeEfP656NF0YCfimffewfM6vv6n4",
  authDomain: "cucina-povera-d8929.firebaseapp.com",
  projectId: "cucina-povera-d8929",
  storageBucket: "cucina-povera-d8929.firebasestorage.app",
  messagingSenderId: "770655896484",
  appId: "1:770655896484:web:b94adbb911c8c3b8d0f731",
  measurementId: "G-E9KTY8ZEPQ"
};

const RECAPTCHA_SITE_KEY = "";

const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
// Set PROD_BACKEND_URL to your deployed server before hosting.
const PROD_BACKEND_URL = "https://cucina-povera.onrender.com";
const BACKEND_URL = isLocal ? "http://localhost:3000" : PROD_BACKEND_URL;

const app = initializeApp(firebaseConfig);

if (isLocal) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

// Localhost uses the debug token, so it works before you have a site key.
if (isLocal || RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY || "local-debug"),
    isTokenAutoRefreshEnabled: true
  });
}

const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const ai = getAI(app, { backend: new GoogleAIBackend() });

const getModel = (config) => getGenerativeModel(ai, { model: "gemini-3.5-flash-lite", ...config });

export { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, getModel, BACKEND_URL };