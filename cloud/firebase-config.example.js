// Copy this file to `firebase-config.js` and paste the config from
// Firebase Console → Project settings → Your apps → Web app.
//
// These values are NOT secrets. They identify the project; the security
// boundary is `cloud/firestore.rules`. Never put a service account key
// or an admin password in this file.

export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  storageBucket: "PASTE_PROJECT_ID.appspot.com",
  messagingSenderId: "PASTE_SENDER_ID",
  appId: "PASTE_APP_ID"
};

// The production build uses Firestore. The local prototype keeps using
// localStorage when no config is present.
export const USE_FIREBASE = true;

// Optional: restrict the Google Sign-In prompt to the college domain.
// Leave empty to allow any Google account to try (the allowlist still
// blocks writes for non-admins).
export const AUTH_DOMAIN_HINT = "";
