const mysql = require('mysql2/promise');
require('dotenv').config();

/**
 * Configuración de conexión a la base de datos MySQL
 */

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'marketplace_arte',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

/**
 * Verifica la conexión a la base de datos
 */
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('[DB] ✓ Conexión exitosa a MySQL');
    connection.release();
    return true;
  } catch (error) {
    console.error('[DB] ✗ Error al conectar a MySQL:', error.message);
    return false;
  }
}

/**
 * Ejecuta una consulta SQL
 * @param {string} query - Consulta SQL
 * @param {Array} params - Parámetros de la consulta
 * @returns {Promise<Array>} - Resultados
 */
async function query(sql, params = []) {
  try {
    const [results] = await pool.execute(sql, params);
    return results;
  } catch (error) {
    console.error('[DB] Error en consulta:', error.message);
    throw error;
  }
}

/**
 * Inicia una transacción
 * @returns {Promise<Connection>} - Conexión con transacción iniciada
 */
async function beginTransaction() {
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  return connection;
}

module.exports = {
  pool,
  query,
  testConnection,
  beginTransaction
};