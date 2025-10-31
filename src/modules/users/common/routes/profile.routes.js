import { Router } from "express";
import { ProfileController } from "../controllers/profile.controller.js";
import { authMiddleware } from "../../../../core/middleware/auth.middleware.js";

const router = Router();

// Rutas para perfil del usuario autenticado
router.get("/", authMiddleware, ProfileController.getProfile);
router.put("/", authMiddleware, ProfileController.updateProfile);
router.put("/cambiar-contrasena", authMiddleware, ProfileController.changePassword);

export default router;