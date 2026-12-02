const express = require("express");
const router = express.Router();
const { registrar, login } = require("../controllers/authController");
const { registrar, login, cambiarRol } = require("../controllers/authController");
const { verificarToken } = require("../middleware/auth");

router.post("/register", registrar);
router.post("/login", login);
router.post("/cambiar-rol", verificarToken, cambiarRol);

module.exports = router;