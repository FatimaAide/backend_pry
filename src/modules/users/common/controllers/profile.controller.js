import { poolPromise as db } from "../../../../config/db.config.js";
import { JWTService } from "../../../../core/services/jwt.service.js";
import { AuditService } from "../../../../core/services/audit.service.js";

export const ProfileController = {
  /**
   * ================================================================
   * GET /api/users/profile
   * Obtener perfil del usuario autenticado
   * ================================================================
   */
  async getProfile(req, res) {
    try {
      const { id, correo } = req.user;

      // Consultar datos del usuario con sus roles
      const query = `
        SELECT 
          u.id_usuario,
          u.nombre,
          u.apaterno,
          u.amaterno,
          u.correo,
          u.telefono,
          u.rol_actual,
          GROUP_CONCAT(r.nombre_rol) as roles
        FROM usuarios u
        LEFT JOIN usuarios_roles ur ON u.id_usuario = ur.id_usuario
        LEFT JOIN roles r ON ur.id_rol = r.id_rol
        WHERE u.id_usuario = ? OR u.correo = ?
        GROUP BY u.id_usuario
      `;

      const [users] = await db.query(query, [id, correo]);

      if (!users || users.length === 0) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      const user = users[0];

      // Formatear roles
      if (user.roles) {
        user.roles = user.roles.split(',');
      } else {
        user.roles = [];
      }

      res.json({ 
        success: true,
        user 
      });
    } catch (error) {
      console.error("❌ Error al obtener perfil:", error.message);
      res.status(500).json({ error: "Error al obtener perfil del usuario" });
    }
  },

  /**
   * ================================================================
   * PUT /api/users/profile
   * Actualizar perfil del usuario autenticado
   * ================================================================
   */
  async updateProfile(req, res) {
    try {
      const { id } = req.user;
      const { nombre, apaterno, amaterno, telefono, correo } = req.body;

      // Validar campos obligatorios
      if (!nombre || !correo) {
        return res.status(400).json({ 
          error: "El nombre y correo son obligatorios" 
        });
      }

      // Verificar si el nuevo correo ya existe (si cambió)
      if (correo) {
        const [existingUser] = await db.query(
          "SELECT id_usuario FROM usuarios WHERE correo = ? AND id_usuario != ?",
          [correo, id]
        );

        if (existingUser.length > 0) {
          return res.status(400).json({ 
            error: "El correo ya está registrado por otro usuario" 
          });
        }
      }

      // Construir query de actualización
      const updateFields = [];
      const values = [];

      if (nombre) {
        updateFields.push("nombre = ?");
        values.push(nombre);
      }
      if (apaterno !== undefined) {
        updateFields.push("apaterno = ?");
        values.push(apaterno);
      }
      if (amaterno !== undefined) {
        updateFields.push("amaterno = ?");
        values.push(amaterno);
      }
      if (telefono !== undefined) {
        updateFields.push("telefono = ?");
        values.push(telefono);
      }
      if (correo) {
        updateFields.push("correo = ?");
        values.push(correo);
      }

      values.push(id);

      const query = `
        UPDATE usuarios 
        SET ${updateFields.join(", ")}
        WHERE id_usuario = ?
      `;

      await db.query(query, values);

      // Registro en auditoría (si existe el servicio)
      try {
        await AuditService.logEvent({
          id_usuario: id,
          tipo_evento: "ACTUALIZACION_PERFIL",
          descripcion: "El usuario actualizó su información personal.",
          ip_origen: req.ip,
        });
      } catch (auditError) {
        console.log("⚠️ No se pudo registrar en auditoría:", auditError.message);
      }

      // Obtener usuario actualizado
      const [users] = await db.query(
        "SELECT id_usuario, nombre, apaterno, amaterno, correo, telefono, rol_actual FROM usuarios WHERE id_usuario = ?",
        [id]
      );

      res.json({
        success: true,
        message: "Perfil actualizado correctamente",
        user: users[0]
      });
    } catch (error) {
      console.error("❌ Error al actualizar perfil:", error.message);
      res.status(500).json({ error: "Error al actualizar perfil" });
    }
  },

  /**
   * ================================================================
   * PUT /api/users/profile/cambiar-contrasena
   * Cambiar contraseña del usuario autenticado
   * ================================================================
   */
  async changePassword(req, res) {
    try {
      const { id } = req.user;
      const { contrasenaActual, nuevaContrasena } = req.body;

      if (!contrasenaActual || !nuevaContrasena) {
        return res.status(400).json({ 
          error: "Debe proporcionar ambas contraseñas." 
        });
      }

      // Obtener contraseña actual del usuario
      const [users] = await db.query(
        "SELECT contrasena FROM usuarios WHERE id_usuario = ?",
        [id]
      );

      if (!users || users.length === 0) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      const user = users[0];

      // Verificar contraseña actual (asumiendo bcrypt)
      const bcrypt = await import('bcrypt');
      const isValid = await bcrypt.compare(contrasenaActual, user.contrasena);

      if (!isValid) {
        return res.status(400).json({ 
          error: "La contraseña actual es incorrecta" 
        });
      }

      // Hash de la nueva contraseña
      const hashedPassword = await bcrypt.hash(nuevaContrasena, 10);

      // Actualizar contraseña
      await db.query(
        "UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?",
        [hashedPassword, id]
      );

      // Registro en auditoría
      try {
        await AuditService.logEvent({
          id_usuario: id,
          tipo_evento: "CAMBIO_CONTRASENA",
          descripcion: "El usuario cambió su contraseña.",
          ip_origen: req.ip,
        });
      } catch (auditError) {
        console.log("⚠️ No se pudo registrar en auditoría:", auditError.message);
      }

      res.json({
        success: true,
        message: "Contraseña actualizada correctamente"
      });
    } catch (error) {
      console.error("❌ Error al cambiar contraseña:", error.message);
      res.status(500).json({ error: "Error al cambiar contraseña" });
    }
  }
};