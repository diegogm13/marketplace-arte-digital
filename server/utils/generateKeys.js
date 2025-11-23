const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const rsaUtils = require('./rsaUtils');

/**
 * Script para generar llaves RSA del servidor
 * Ejecutar con: npm run generate-keys
 */

const KEYS_DIR = path.join(__dirname, '../../keys');

function generateServerKeys() {
  console.log('=================================');
  console.log('Generador de Llaves del Servidor');
  console.log('=================================\n');

  // Crear directorio de llaves si no existe
  if (!fs.existsSync(KEYS_DIR)) {
    fs.mkdirSync(KEYS_DIR, { recursive: true });
    console.log('✓ Directorio keys/ creado');
  }

  // Generar par de llaves RSA
  console.log('Generando par de llaves RSA-2048...');
  const { publicKey, privateKey } = rsaUtils.generateKeyPair();

  // Guardar llave privada
  const privateKeyPath = path.join(KEYS_DIR, 'server_private.pem');
  fs.writeFileSync(privateKeyPath, privateKey);
  console.log(`✓ Llave privada guardada en: ${privateKeyPath}`);

  // Guardar llave pública
  const publicKeyPath = path.join(KEYS_DIR, 'server_public.pem');
  fs.writeFileSync(publicKeyPath, publicKey);
  console.log(`✓ Llave pública guardada en: ${publicKeyPath}`);

  // Generar llave AES si no existe en .env
  console.log('\n--- Llave AES-256 ---');
  const aesKey = crypto.randomBytes(32).toString('hex');
  console.log('Copia esta llave en tu archivo .env como AES_KEY=');
  console.log(aesKey);

  // Generar JWT secret si no existe
  console.log('\n--- JWT Secret ---');
  const jwtSecret = crypto.randomBytes(64).toString('hex');
  console.log('Copia este secret en tu archivo .env como JWT_SECRET=');
  console.log(jwtSecret);

  console.log('\n=================================');
  console.log('✓ Llaves generadas exitosamente');
  console.log('=================================');
  console.log('\nIMPORTANTE:');
  console.log('1. Nunca compartas la llave privada (server_private.pem)');
  console.log('2. Agrega keys/ al .gitignore');
  console.log('3. Copia AES_KEY y JWT_SECRET a tu archivo .env');
  console.log('4. La llave pública (server_public.pem) se compartirá con clientes');
}

// Ejecutar generación
try {
  generateServerKeys();
} catch (error) {
  console.error('Error al generar llaves:', error);
  process.exit(1);
}