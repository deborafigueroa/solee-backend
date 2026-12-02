const mongoose = require("mongoose");
const Usuario = require("../models/Usuario");
const Actividad = require("../models/Actividad");
const Reserva = require("../models/Reserva");
const Resena = require("../models/Resena");

// Ajusta estas constantes para cambiar las reglas
const ASISTENCIAS_REQUERIDAS = 3;      // actividades distintas a las que asistió
const ORGANIZADORES_MINIMOS = 2;       // de al menos 2 organizadores distintos
const LIMITES_NUEVO = { seriesActivas: 2, cupoMaximo: 15 };
const RESENAS_PARA_CONSOLIDAR = 3;     // reseñas de personas distintas
const NOTA_PARA_CONSOLIDAR = 4;        // promedio mínimo

const rolesDe = (u) => (u.rolesHabilitados && u.rolesHabilitados.length ? u.rolesHabilitados : [u.rol]);

// Asistencias de un participante (cuenta series, no fechas, y excluye actividades propias)
const resumenAsistencias = async (userId) => {
  const reservas = await Reserva.find({ participanteId: userId, estado: "asistió" }).select("actividadId");
  const actividades = await Actividad.find({
    _id: { $in: reservas.map((r) => r.actividadId) },
    organizadorId: { $ne: userId },
  }).select("organizadorId serieId");

  const series = new Set(actividades.map((a) => String(a.serieId || a._id)));
  const organizadores = new Set(actividades.map((a) => String(a.organizadorId)));

  return {
    asistencias: series.size,
    requeridas: ASISTENCIAS_REQUERIDAS,
    organizadores: organizadores.size,
    organizadoresRequeridos: ORGANIZADORES_MINIMOS,
    elegible: series.size >= ASISTENCIAS_REQUERIDAS && organizadores.size >= ORGANIZADORES_MINIMOS,
  };
};

// Claves de las series activas (una actividad sin serie cuenta como su propia serie)
const seriesActivas = async (organizadorId) => {
  const grupos = await Actividad.aggregate([
    {
      $match: {
        organizadorId: new mongoose.Types.ObjectId(String(organizadorId)),
        estado: "activa",
        fechaFin: { $gte: new Date() },
      },
    },
    { $group: { _id: { $ifNull: ["$serieId", "$_id"] } } },
  ]);
  return grupos.map((g) => String(g._id));
};

// Devuelve un mensaje si el organizador es "nuevo" y se pasa de sus límites. Si no, devuelve null.
const verificarLimitesNuevo = async (userId, { cupoMaximo, publica, serieId } = {}) => {
  const u = await Usuario.findById(userId).select("nivelOrganizador");
  if ((u?.nivelOrganizador || "nuevo") !== "nuevo") return null;

  if (cupoMaximo !== undefined && Number(cupoMaximo) > LIMITES_NUEVO.cupoMaximo) {
    return `Como organizador nuevo, el cupo máximo por actividad es ${LIMITES_NUEVO.cupoMaximo}. Sube de nivel con buenas reseñas.`;
  }

  if (publica) {
    const activas = await seriesActivas(userId);
    const yaEnSerieActiva = serieId && activas.includes(String(serieId));
    if (!yaEnSerieActiva && activas.length >= LIMITES_NUEVO.seriesActivas) {
      return `Como organizador nuevo puedes tener hasta ${LIMITES_NUEVO.seriesActivas} actividades activas a la vez. Pausa o termina una para publicar otra.`;
    }
  }
  return null;
};

// Sube a "consolidado" cuando una serie tiene suficientes reseñas buenas de personas distintas
const evaluarAscenso = async (actividadId) => {
  try {
    const act = await Actividad.findById(actividadId).select("organizadorId serieId calificacionPromedio totalResenas");
    if (!act) return;
    if ((act.totalResenas || 0) < RESENAS_PARA_CONSOLIDAR) return;
    if ((act.calificacionPromedio || 0) < NOTA_PARA_CONSOLIDAR) return;

    const ids = act.serieId ? await Actividad.distinct("_id", { serieId: act.serieId }) : [act._id];
    const autores = await Resena.distinct("participanteId", { actividadId: { $in: ids } });
    if (autores.length < RESENAS_PARA_CONSOLIDAR) return;

    await Usuario.updateOne(
      { _id: act.organizadorId, nivelOrganizador: "nuevo" },
      { $set: { nivelOrganizador: "consolidado" } }
    );
  } catch (error) {
    console.error("Error evaluando ascenso de organizador:", error);
  }
};

// Agrega los datos públicos del organizador a una lista de actividades
const adjuntarOrganizador = async (lista) => {
  const ids = [...new Set(lista.map((a) => String(a.organizadorId)))];
  const usuarios = await Usuario.find({ _id: { $in: ids } }).select("nombre tipoCuenta nivelOrganizador");
  const mapa = new Map(
    usuarios.map((u) => [
      String(u._id),
      {
        nombre: u.tipoCuenta === "organizacion" ? u.nombre : String(u.nombre).split(" ")[0],
        tipoCuenta: u.tipoCuenta || "persona",
        nivel: u.nivelOrganizador || "nuevo",
      },
    ])
  );
  return lista.map((a) => {
    const plano = typeof a.toObject === "function" ? a.toObject() : a;
    return { ...plano, organizador: mapa.get(String(plano.organizadorId)) || null };
  });
};

module.exports = {
  ASISTENCIAS_REQUERIDAS,
  ORGANIZADORES_MINIMOS,
  LIMITES_NUEVO,
  rolesDe,
  resumenAsistencias,
  verificarLimitesNuevo,
  evaluarAscenso,
  adjuntarOrganizador,
};