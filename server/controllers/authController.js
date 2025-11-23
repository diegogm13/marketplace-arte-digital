const jwt = require('jsonwebtoken');
const db = require('../config/database');
const bcryptUtils = require('../utils/bcryptUtils');
const rsaUtils = require('../utils/rsaUtils');
const aesUtils = require('../utils/aesUtils');

/**
 * Controlador de Autenticación
 * Implementa la Capa 1: Login Seguro
 */

/**
 * Registrar nuevo usuario
 */
async function register(req, res) {
  try {
    const { email, password, fullName, userType } = req.body;

    // Validaciones
    if (!email || !password || !fullName || !userType) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son obligatorios'
      });
    }

    if (!['buyer', 'seller'].includes(userType)) {
      return res.status(400).json({
        success: false,
        message: 'Tipo de usuario inválido'
      });
    }

    // Validar fortaleza de contraseña
    const passwordValidation = bcryptUtils.validatePassword(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({
        success: false,
        message: passwordValidation.message
      });
    }

    // Verificar si el email ya existe
    const existingUser = await db.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'El email ya está registrado'
      });
    }

    // Hashear contraseña con bcrypt
    const passwordHash = await bcryptUtils.hashPassword(password);
    console.log('[Auth] Contraseña hasheada con bcrypt');

    // Si es vendedor, generar par de llaves RSA
    let publicKey = null;
    let privateKeyEncrypted = null;

    if (userType === 'seller') {
      const { publicKey: pubKey, privateKey: privKey } = rsaUtils.generateKeyPair();
      publicKey = pubKey;

      // Cifrar llave privada antes de guardarla
      privateKeyEncrypted = aesUtils.encrypt(privKey);
      console.log('[Auth] Par de llaves RSA generado para vendedor');
    }

    // Insertar usuario en la base de datos
    const result = await db.query(
      `INSERT INTO users (email, password_hash, name, role, private_key_encrypted, public_key)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        email,
        passwordHash,
        fullName,
        userType,
        privateKeyEncrypted,
        publicKey
      ]
    );

    console.log('[Auth] Usuario registrado exitosamente:', email);

    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      userId: result.insertId
    });

  } catch (error) {
    console.error('[Auth] Error en registro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al registrar usuario'
    });
  }
}

/**
 * Iniciar sesión
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Validaciones
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son obligatorios'
      });
    }

    // Buscar usuario por email
    const users = await db.query(
      'SELECT id, email, password_hash, name, role, public_key FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    const user = users[0];

    // Verificar contraseña con bcrypt
    const isPasswordValid = await bcryptUtils.comparePassword(
      password,
      user.password_hash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    console.log('[Auth] Login exitoso para usuario:', email);

    // Generar JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        userType: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      message: 'Login exitoso',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.name,
        userType: user.role,
        publicKey: user.public_key
      }
    });

  } catch (error) {
    console.error('[Auth] Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión'
    });
  }
}

/**
 * Obtener información del usuario autenticado
 */
async function getProfile(req, res) {
  try {
    const userId = req.user.userId;

    const users = await db.query(
      'SELECT id, email, name, role, public_key, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      user: {
        id: users[0].id,
        email: users[0].email,
        fullName: users[0].name,
        userType: users[0].role,
        publicKey: users[0].public_key,
        createdAt: users[0].created_at
      }
    });

  } catch (error) {
    console.error('[Auth] Error al obtener perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener perfil'
    });
  }
}

module.exports = {
  register,
  login,
  getProfile
};
