const mongoose = require("mongoose");

const DISCIPLINAS = ["música", "danza", "teatro", "artes visuales", "escritura", "fotografía", "cerámica", "tejido", "otros"];

const usuarioSchema = new mongoose.Schema({
  nombre: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  // rol = modo activo en este momento (es el que viaja en el JWT)
  rol: { type: String, enum: ["participante", "organizador"], required: true },
  // modos que la cuenta tiene habilitados
  rolesHabilitados: { type: [String], enum: ["participante", "organizador"], default: [] },
  // nivel como organizador: nuevo, consolidado o verificado (verificado se marca a mano en Atlas)
  nivelOrganizador: { type: String, enum: ["nuevo", "consolidado", "verificado"] },
  tipoCuenta: { type: String, enum: ["persona", "organizacion"], default: "persona" },
  rut: { type: String, unique: true, sparse: true },
  fechaNacimiento: { type: Date },
  telefono: { type: String, maxlength: 15 },
  comuna: { type: String, maxlength: 60 },
  intereses: [{ type: String, enum: DISCIPLINAS }],
  fcmTokens: { type: [String], default: [] },
  consentimientoLey19628: {
    aceptado: { type: Boolean },
    fecha: { type: Date },
    ipAddress: { type: String },
  },
  resetPasswordHash: { type: String },
  resetPasswordExpira: { type: Date },
  activo: { type: Boolean, default: true },
}, {
  timestamps: true,
});

// Mantiene coherentes los modos habilitados y el nivel
usuarioSchema.pre("validate", async function () {
  if (!this.rolesHabilitados || this.rolesHabilitados.length === 0) {
    this.rolesHabilitados = [this.rol];
  }
  if (!this.rolesHabilitados.includes(this.rol)) {
    this.rolesHabilitados.push(this.rol);
  }
  if (this.rolesHabilitados.includes("organizador") && !this.nivelOrganizador) {
    this.nivelOrganizador = "nuevo";
  }
});

module.exports = mongoose.model("Usuario", usuarioSchema);