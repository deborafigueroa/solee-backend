require("dotenv").config();
require("./config/firebase");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const actividadRoutes = require("./routes/actividadRoutes");
const reservaRoutes = require("./routes/reservaRoutes");
const notificacionRoutes = require("./routes/notificacionRoutes");
const resenaRoutes = require("./routes/resenaRoutes");
const analiticaRoutes = require("./routes/analiticaRoutes");
const perfilRoutes = require("./routes/perfilRoutes");

const app = express();

// Detrás del proxy de Render, para que req.ip sea la IP real de la persona
app.set("trust proxy", 1);

// CORS: en producción solo se aceptan los orígenes de CORS_ORIGINS (separados por coma).
// Si la variable no existe (desarrollo local), se acepta cualquier origen.
const origenesPermitidos = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(cors({ origin: origenesPermitidos.length ? origenesPermitidos : true }));
app.use(express.json());

// Conexión a MongoDB
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ Conectado a MongoDB Atlas"))
  .catch((err) => console.error("❌ Error conectando a MongoDB:", err.message));

// Rutas
app.use("/api/auth", authRoutes);
app.use("/api/actividades", actividadRoutes);
app.use("/api/reservas", reservaRoutes);
app.use("/api/notificaciones", notificacionRoutes);
app.use("/api/resenas", resenaRoutes);
app.use("/api/analiticas", analiticaRoutes);
app.use("/api/perfil", perfilRoutes);

// Ruta de prueba (también la usa el monitoreo)
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Servidor Solee funcionando",
    bd: mongoose.connection.readyState === 1 ? "conectada" : "desconectada",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});