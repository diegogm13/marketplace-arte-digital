const jwt = require('jsonwebtoken');

/**
 * Middleware de autenticación JWT
 */

/**
 * Verifica que el request tenga un token JWT válido
 */
function authenticateToken(req, res, next) {
  try {
    // Obtener token del header Authorization
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer TOKEN"

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token de autenticación requerido'
      });
    }

    // Verificar token
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
      if (err) {
        if (err.name === 'TokenExpiredError') {
          return res.status(401).json({
            success: false,
            message: 'Token expirado'
          });
        }
        
        return res.status(403).json({
          success: false,
          message: 'Token inválido'
        });
      }

      // Agregar información del usuario al request
      req.user = user;
      next();
    });

  } catch (error) {
    console.error('[Auth Middleware] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error en autenticación'
    });
  }
}

/**
 * Verifica que el usuario sea de un tipo específico
 */
function requireUserType(...allowedTypes) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Usuario no autenticado'
      });
    }

    if (!allowedTypes.includes(req.user.userType)) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para realizar esta acción'
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  requireUserType
};