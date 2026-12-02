require("dotenv").config();
const mongoose = require("mongoose");
const Usuario = require("../models/Usuario");

// Uso: node scripts/migrarNiveles.js --verificar=qa.org@solee.com,qa.org2@solee.com
const arg = process.argv.find((a) => a.startsWith("--verificar="));
const verificar = arg ? arg.split("=")[1].split(",").map((e) => e.trim().toLowerCase()) : [];

(async () => {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  const usuarios = await Usuario.find({});
  let tocados = 0;

  for (const u of usuarios) {
    const cambios = {};
    if (!u.rolesHabilitados || u.rolesHabilitados.length === 0) cambios.rolesHabilitados = [u.rol];
    if (u.rol === "organizador" && !u.nivelOrganizador) cambios.nivelOrganizador = "nuevo";
    if (verificar.includes(u.email)) cambios.nivelOrganizador = "verificado";
    if (Object.keys(cambios).length) {
      await Usuario.updateOne({ _id: u._id }, { $set: cambios });
      tocados++;
      console.log("Actualizado:", u.email, cambios);
    }
  }

  console.log(`Listo. Cuentas actualizadas: ${tocados}`);
  await mongoose.disconnect();
})();