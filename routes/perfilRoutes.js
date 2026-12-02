const express = require("express");
const router = express.Router();
const {
  obtenerPerfil, actualizarPerfil, cambiarContrasena,
  requisitoOrganizador, activarOrganizador, activarParticipante,
} = require("../controllers/perfilController");
const { verificarToken } = require("../middleware/auth");

router.use(verificarToken);
router.get("/", obtenerPerfil);
router.put("/", actualizarPerfil);
router.put("/contrasena", cambiarContrasena);
router.get("/organizador/requisito", requisitoOrganizador);
router.post("/organizador/activar", activarOrganizador);
router.post("/participante/activar", activarParticipante);

module.exports = router;