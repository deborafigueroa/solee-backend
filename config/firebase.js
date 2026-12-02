const fs = require("fs");
const path = require("path");
const { initializeApp, cert } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");

let messaging = null;

// Las credenciales vienen de la variable FIREBASE_SERVICE_ACCOUNT_JSON (producción)
// o del archivo local firebase-service-account.json (desarrollo)
const leerCredenciales = () => {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const credenciales = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (credenciales.private_key) {
      credenciales.private_key = credenciales.private_key.replace(/\\n/g, "\n");
    }
    return credenciales;
  }

  const rutaClave = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    ? path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
    : path.join(__dirname, "..", "firebase-service-account.json");

  if (fs.existsSync(rutaClave)) {
    return JSON.parse(fs.readFileSync(rutaClave, "utf8"));
  }
  return null;
};

try {
  const credenciales = leerCredenciales();
  if (credenciales) {
    initializeApp({ credential: cert(credenciales) });
    messaging = getMessaging();
    console.log("✅ Firebase listo para enviar notificaciones");
  } else {
    console.warn("⚠️ No hay credenciales de Firebase: las notificaciones push quedan desactivadas");
  }
} catch (error) {
  console.error("❌ No se pudo iniciar Firebase:", error.message);
}

module.exports = { obtenerMessaging: () => messaging };