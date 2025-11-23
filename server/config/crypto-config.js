const fs = require('fs');
const path = require('path');

/**
 * Configuración de llaves criptográficas del servidor
 */

const KEYS_DIR = path.join(__dirname, '../../keys');
const PRIVATE_KEY_PATH = path.join(KEYS_DIR, 'server_private.pem');
const PUBLIC_KEY_PATH = path.join(KEYS_DIR, 'server_public.pem');

/**
 * Carga las llaves RSA del servidor
 * @returns {Object} - {publicKey, privateKey}
 */
function loadServerKeys() {
  try {
    if (!fs.existsSync(PRIVATE_KEY_PATH) || !fs.existsSync(PUBLIC_KEY_PATH)) {
      console.error('[Crypto Config] ERROR: Llaves del servidor no encontradas');
      console.error('[Crypto Config] Ejecuta: npm run generate-keys');
      return null;
    }

    const privateKey = fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');
    const publicKey = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');

    console.log('[Crypto Config] ✓ Llaves del servidor cargadas');
    return { privateKey, publicKey };
  } catch (error) {
    console.error('[Crypto Config] Error al cargar llaves:', error.message);
    return null;
  }
}

/**
 * Obtiene la llave pública del servidor (para compartir con clientes)
 * @returns {string} - Llave pública en formato PEM
 */
function getServerPublicKey() {
  const keys = loadServerKeys();
  return keys ? keys.publicKey : null;
}

/**
 * Obtiene la llave privada del servidor (solo para uso interno)
 * @returns {string} - Llave privada en formato PEM
 */
function getServerPrivateKey() {
  const keys = loadServerKeys();
  return keys ? keys.privateKey : null;
}

module.exports = {
  loadServerKeys,
  getServerPublicKey,
  getServerPrivateKey,
  KEYS_DIR
};