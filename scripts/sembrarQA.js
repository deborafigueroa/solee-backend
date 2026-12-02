require("dotenv").config();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Usuario = require("../models/Usuario");
const Actividad = require("../models/Actividad");
const Reserva = require("../models/Reserva");
const { resumenAsistencias } = require("../utils/niveles");

// Uso: node scripts/sembrarQA.js
// Deja listos los datos para la sección 7 del archivo 03. Se puede correr las veces que haga falta.
//  - qa.org y qa.org2 quedan como organizadores verificados
//  - qa.part1 queda como participante con 4 asistencias de 2 organizadores (elegible)
//  - qa.nuevo (se crea si no existe) queda sin asistencias, para probar el 403
//  - se borran las actividades "QA nivel nuevo..." de pruebas anteriores y se resetea a qa.part1

const CLAVE = "Prueba1234";
const ahora = Date.now();
const dias = (n) => new Date(ahora + n * 24 * 60 * 60 * 1000);

const SEMILLAS = [
  { clave: "org", titulo: "QA Semilla Fotografía", disciplina: "fotografía", horario: "tarde" },
  { clave: "org", titulo: "QA Semilla Cerámica", disciplina: "cerámica", horario: "mañana" },
  { clave: "org2", titulo: "QA Semilla Teatro", disciplina: "teatro", horario: "noche" },
  { clave: "org2", titulo: "QA Semilla Escritura", disciplina: "escritura", horario: "tarde" },
];

const buscar = async (email) => {
  const u = await Usuario.findOne({ email });
  if (!u) throw new Error(`No existe la cuenta ${email}. Regístrala primero (archivos 01 y 02).`);
  return u;
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);

  const org = await buscar("qa.org@solee.com");
  const org2 = await buscar("qa.org2@solee.com");
  const part1 = await buscar("qa.part1@solee.com");
  const organizadores = { org, org2 };

  // 1. Organizadores QA verificados
  for (const o of [org, org2]) {
    await Usuario.updateOne(
      { _id: o._id },
      { $set: { nivelOrganizador: "verificado", rolesHabilitados: ["organizador"] } }
    );
  }

  // 2. Limpieza de pruebas anteriores de la sección 7 y reseteo de qa.part1
  const viejas = await Actividad.find({ titulo: /^QA nivel nuevo/ }).select("_id");
  if (viejas.length) {
    const ids = viejas.map((a) => a._id);
    await Reserva.deleteMany({ actividadId: { $in: ids } });
    await Actividad.deleteMany({ _id: { $in: ids } });
  }
  await Usuario.updateOne(
    { _id: part1._id },
    { $set: { rol: "participante", rolesHabilitados: ["participante"] }, $unset: { nivelOrganizador: "" } }
  );

  // 3. Actividades semilla (ya ocurridas, de 2 organizadores) y asistencias de qa.part1
  for (const s of SEMILLAS) {
    const dueno = organizadores[s.clave];
    let actividad = await Actividad.findOne({ titulo: s.titulo, organizadorId: dueno._id });
    if (!actividad) {
      actividad = await Actividad.create({
        titulo: s.titulo,
        descripcion: "Actividad de prueba para las asistencias de QA.",
        disciplina: s.disciplina,
        nivel: "todos los niveles",
        modalidad: "virtual",
        precio: 0,
        cupoMaximo: 10,
        cuposDisponibles: 9,
        direccionTexto: "Zoom",
        fechaInicio: dias(-10),
        fechaFin: new Date(dias(-10).getTime() + 2 * 60 * 60 * 1000),
        horario: s.horario,
        organizadorId: dueno._id,
        estado: "finalizada",
      });
    }

    const reserva = await Reserva.findOne({ participanteId: part1._id, actividadId: actividad._id });
    if (reserva) {
      if (reserva.estado !== "asistió") {
        reserva.estado = "asistió";
        await reserva.save();
      }
    } else {
      await Reserva.create({
        participanteId: part1._id,
        actividadId: actividad._id,
        estado: "asistió",
        codigoQR: crypto.randomUUID(),
      });
    }
  }

  // 4. Cuenta sin asistencias para los casos de rechazo (7.1 a 7.4)
  let nuevo = await Usuario.findOne({ email: "qa.nuevo@solee.com" });
  if (!nuevo) {
    nuevo = await Usuario.create({
      nombre: "QA Nuevo",
      email: "qa.nuevo@solee.com",
      passwordHash: await bcrypt.hash(CLAVE, 12),
      rol: "participante",
      tipoCuenta: "persona",
      rut: "20.202.020-8",
      fechaNacimiento: new Date("1995-01-01T00:00:00.000Z"),
      consentimientoLey19628: { aceptado: true, fecha: new Date(), ipAddress: "127.0.0.1" },
    });
    console.log("Cuenta creada: qa.nuevo@solee.com / " + CLAVE);
  }

  // 5. Resumen
  const r1 = await resumenAsistencias(part1._id);
  const r2 = await resumenAsistencias(nuevo._id);
  console.log("\nqa.part1 ->", r1, r1.elegible ? "(OK, elegible)" : "(REVISAR, debería ser elegible)");
  console.log("qa.nuevo ->", r2, !r2.elegible ? "(OK, no elegible)" : "(REVISAR, debería ser no elegible)");
  console.log("\nListo. En el bloque 7.1 usa qa.nuevo@solee.com en vez de qa.part2@solee.com.");

  await mongoose.disconnect();
})().catch(async (e) => {
  console.error("Error:", e.message);
  await mongoose.disconnect();
  process.exit(1);
});