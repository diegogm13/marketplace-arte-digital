const crypto = require('crypto');
const rsaUtils = require('./rsaUtils');

/**
 * Utilidades para cifrado híbrido (RSA + AES)
 * Implementación de la Capa 4: Defensa en Profundidad
 * 
 * Flujo:
 * 1. Cliente genera llave simétrica temporal (AES-256)
 * 2. Cliente cifra datos con llave temporal
 * 3. Cliente cifra llave temporal con clave pública del servidor
 * 4. Servidor descifra llave temporal con su clave privada
 * 5. Servidor descifra datos con llave temporal
 */

/**
 * LADO CLIENTE: Cifra datos usando cifrado híbrido
 * @param {string} data - Datos a cifrar (JSON string)
 * @param {string} serverPublicKey - Llave pública del servidor
 * @returns {Object} - {encryptedKey, encryptedData, iv}
 */
function encryptHybrid(data, serverPublicKey) {
  try {
    console.log('[Hybrid] Iniciando cifrado híbrido en cliente...');

    // 1. Generar llave simétrica temporal (AES-256)
    const symmetricKey = crypto.randomBytes(32);
    console.log('[Hybrid] Llave simétrica temporal generada (32 bytes)');

    // 2. Generar IV para AES
    const iv = crypto.randomBytes(16);
    console.log('[Hybrid] IV generado (16 bytes)');

    // 3. Cifrar datos con llave simétrica (AES-256-CBC)
    const cipher = crypto.createCipheriv('aes-256-cbc', symmetricKey, iv);
    let encryptedData = cipher.update(data, 'utf8', 'base64');
    encryptedData += cipher.final('base64');
    console.log('[Hybrid] Datos cifrados con AES-256-CBC');

    // 4. Cifrar llave simétrica con llave pública del servidor (RSA)
    const encryptedKey = rsaUtils.encryptWithPublicKey(
      symmetricKey.toString('base64'),
      serverPublicKey
    );
    console.log('[Hybrid] Llave simétrica cifrada con RSA');

    // 5. Retornar paquete cifrado
    return {
      encryptedKey,      // Llave simétrica cifrada con RSA
      encryptedData,     // Datos cifrados con AES
      iv: iv.toString('base64')  // IV en base64
    };
  } catch (error) {
    console.error('[Hybrid] Error en cifrado híbrido:', error);
    throw new Error('Error en cifrado híbrido');
  }
}

/**
 * LADO SERVIDOR: Descifra datos usando cifrado híbrido
 * @param {Object} package - {encryptedKey, encryptedData, iv}
 * @param {string} serverPrivateKey - Llave privada del servidor
 * @returns {string} - Datos descifrados
 */
function decryptHybrid(package, serverPrivateKey) {
  try {
    console.log('[Hybrid] Iniciando descifrado híbrido en servidor...');

    const { encryptedKey, encryptedData, iv } = package;

    // 1. Descifrar llave simétrica con llave privada del servidor (RSA)
    const symmetricKeyBase64 = rsaUtils.decryptWithPrivateKey(
      encryptedKey,
      serverPrivateKey
    );
    const symmetricKey = Buffer.from(symmetricKeyBase64, 'base64');
    console.log('[Hybrid] Llave simétrica descifrada con RSA');

    // 2. Descifrar datos con llave simétrica (AES-256-CBC)
    const ivBuffer = Buffer.from(iv, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-cbc', symmetricKey, ivBuffer);
    let decryptedData = decipher.update(encryptedData, 'base64', 'utf8');
    decryptedData += decipher.final('utf8');
    console.log('[Hybrid] Datos descifrados con AES-256-CBC');

    return decryptedData;
  } catch (error) {
    console.error('[Hybrid] Error en descifrado híbrido:', error);
    throw new Error('Error en descifrado híbrido');
  }
}

/**
 * Cifra un archivo en chunks usando cifrado híbrido
 * @param {Buffer} fileBuffer - Buffer del archivo
 * @param {string} serverPublicKey - Llave pública del servidor
 * @returns {Object} - Paquete cifrado
 */
function encryptFileHybrid(fileBuffer, serverPublicKey) {
  try {
    console.log('[Hybrid] Cifrando archivo con cifrado híbrido...');

    // Convertir buffer a base64 para cifrado
    const fileBase64 = fileBuffer.toString('base64');

    // Usar cifrado híbrido estándar
    return encryptHybrid(fileBase64, serverPublicKey);
  } catch (error) {
    console.error('[Hybrid] Error al cifrar archivo:', error);
    throw new Error('Error al cifrar archivo');
  }
}

/**
 * Descifra un archivo usando cifrado híbrido
 * @param {Object} package - Paquete cifrado
 * @param {string} serverPrivateKey - Llave privada del servidor
 * @returns {Buffer} - Buffer del archivo descifrado
 */
function decryptFileHybrid(package, serverPrivateKey) {
  try {
    console.log('[Hybrid] Descifrando archivo con cifrado híbrido...');

    // Descifrar usando cifrado híbrido estándar
    const fileBase64 = decryptHybrid(package, serverPrivateKey);

    // Convertir de base64 a buffer
    return Buffer.from(fileBase64, 'base64');
  } catch (error) {
    console.error('[Hybrid] Error al descifrar archivo:', error);
    throw new Error('Error al descifrar archivo');
  }
}

/**
 * Valida que un paquete híbrido tenga la estructura correcta
 * @param {Object} package - Paquete a validar
 * @returns {boolean}
 */
function validateHybridPackage(package) {
  return (
    package &&
    typeof package.encryptedKey === 'string' &&
    typeof package.encryptedData === 'string' &&
    typeof package.iv === 'string'
  );
}

module.exports = {
  encryptHybrid,
  decryptHybrid,
  encryptFileHybrid,
  decryptFileHybrid,
  validateHybridPackage
};