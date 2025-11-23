const bcrypt = require('bcrypt');

/**
 * Utilidades para manejo de contraseñas con bcrypt
 * Implementación de la Capa 1: Login Seguro
 */

const SALT_ROUNDS = 10;

/**
 * Hashea una contraseña usando bcrypt
 * @param {string} password - Contraseña en texto plano
 * @returns {Promise<string>} - Hash de la contraseña
 */
async function hashPassword(password) {
  try {
    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    console.log('[bcrypt] Contraseña hasheada exitosamente');
    return hash;
  } catch (error) {
    console.error('[bcrypt] Error al hashear contraseña:', error);
    throw new Error('Error al procesar la contraseña');
  }
}

/**
 * Compara una contraseña en texto plano con un hash
 * @param {string} password - Contraseña en texto plano
 * @param {string} hash - Hash almacenado en BD
 * @returns {Promise<boolean>} - true si coinciden, false si no
 */
async function comparePassword(password, hash) {
  try {
    const match = await bcrypt.compare(password, hash);
    console.log(`[bcrypt] Comparación de contraseña: ${match ? 'exitosa' : 'fallida'}`);
    return match;
  } catch (error) {
    console.error('[bcrypt] Error al comparar contraseña:', error);
    throw new Error('Error al verificar la contraseña');
  }
}

/**
 * Valida que una contraseña cumpla con requisitos mínimos
 * @param {string} password - Contraseña a validar
 * @returns {Object} - {valid: boolean, message: string}
 */
function validatePassword(password) {
  if (!password || password.length < 8) {
    return {
      valid: false,
      message: 'La contraseña debe tener al menos 8 caracteres'
    };
  }

  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      message: 'La contraseña debe contener al menos una letra mayúscula'
    };
  }

  if (!/[a-z]/.test(password)) {
    return {
      valid: false,
      message: 'La contraseña debe contener al menos una letra minúscula'
    };
  }

  if (!/[0-9]/.test(password)) {
    return {
      valid: false,
      message: 'La contraseña debe contener al menos un número'
    };
  }

  return {
    valid: true,
    message: 'Contraseña válida'
  };
}

module.exports = {
  hashPassword,
  comparePassword,
  validatePassword,
  SALT_ROUNDS
};