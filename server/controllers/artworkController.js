const db = require('../config/database');
const aesUtils = require('../utils/aesUtils');
const path = require('path');
const fs = require('fs').promises;

/**
 * Controlador de Obras de Arte
 * Implementa almacenamiento cifrado de archivos (Capa 2)
 */

/**
 * Crear nueva obra de arte
 */
async function createArtwork(req, res) {
  try {
    const { title, description, price } = req.body;
    const sellerId = req.user.userId;

    // Validaciones
    if (!title || !price) {
      return res.status(400).json({
        success: false,
        message: 'Título y precio son obligatorios'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Debe subir un archivo de imagen'
      });
    }

    // Verificar que el usuario sea vendedor
    const users = await db.query(
      'SELECT user_type FROM users WHERE id = ?',
      [sellerId]
    );

    if (users.length === 0 || users[0].user_type !== 'seller') {
      return res.status(403).json({
        success: false,
        message: 'Solo los vendedores pueden publicar obras'
      });
    }

    // Cifrar la ruta del archivo con AES-256
    const filePath = req.file.path;
    const filePathEncrypted = aesUtils.encrypt(filePath);
    console.log('[Artwork] Ruta de archivo cifrada con AES-256');

    // Guardar en base de datos
    const result = await db.query(
      `INSERT INTO artworks (seller_id, title, description, price, file_path_encrypted, thumbnail_path, status)
       VALUES (?, ?, ?, ?, ?, ?, 'available')`,
      [sellerId, title, description, price, filePathEncrypted, filePath]
    );

    console.log('[Artwork] Obra de arte creada:', title);

    res.status(201).json({
      success: true,
      message: 'Obra de arte publicada exitosamente',
      artworkId: result.insertId
    });

  } catch (error) {
    console.error('[Artwork] Error al crear obra:', error);
    res.status(500).json({
      success: false,
      message: 'Error al publicar obra de arte'
    });
  }
}

/**
 * Obtener todas las obras disponibles (marketplace)
 */
async function getAllArtworks(req, res) {
  try {
    const artworks = await db.query(
      `SELECT a.id, a.title, a.description, a.price, a.thumbnail_path, a.status, a.created_at,
              u.full_name as seller_name, u.email as seller_email
       FROM artworks a
       JOIN users u ON a.seller_id = u.id
       WHERE a.status = 'available'
       ORDER BY a.created_at DESC`
    );

    res.json({
      success: true,
      artworks
    });

  } catch (error) {
    console.error('[Artwork] Error al obtener obras:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener obras de arte'
    });
  }
}

/**
 * Obtener obras del vendedor autenticado
 */
async function getMyArtworks(req, res) {
  try {
    const sellerId = req.user.userId;

    const artworks = await db.query(
      `SELECT id, title, description, price, thumbnail_path, status, created_at
       FROM artworks
       WHERE seller_id = ?
       ORDER BY created_at DESC`,
      [sellerId]
    );

    res.json({
      success: true,
      artworks
    });

  } catch (error) {
    console.error('[Artwork] Error al obtener mis obras:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener obras'
    });
  }
}

/**
 * Obtener detalle de una obra
 */
async function getArtworkById(req, res) {
  try {
    const { id } = req.params;

    const artworks = await db.query(
      `SELECT a.id, a.title, a.description, a.price, a.thumbnail_path, a.status, a.created_at,
              u.id as seller_id, u.full_name as seller_name, u.email as seller_email, u.public_key as seller_public_key
       FROM artworks a
       JOIN users u ON a.seller_id = u.id
       WHERE a.id = ?`,
      [id]
    );

    if (artworks.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Obra de arte no encontrada'
      });
    }

    res.json({
      success: true,
      artwork: artworks[0]
    });

  } catch (error) {
    console.error('[Artwork] Error al obtener obra:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener obra de arte'
    });
  }
}

/**
 * Eliminar obra de arte
 */
async function deleteArtwork(req, res) {
  try {
    const { id } = req.params;
    const sellerId = req.user.userId;

    // Verificar que la obra pertenece al vendedor
    const artworks = await db.query(
      'SELECT file_path_encrypted FROM artworks WHERE id = ? AND seller_id = ?',
      [id, sellerId]
    );

    if (artworks.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Obra no encontrada o no tienes permisos'
      });
    }

    // Descifrar ruta del archivo
    const filePath = aesUtils.decrypt(artworks[0].file_path_encrypted);

    // Eliminar archivo físico
    try {
      await fs.unlink(filePath);
    } catch (err) {
      console.error('[Artwork] Error al eliminar archivo:', err);
    }

    // Eliminar de base de datos
    await db.query('DELETE FROM artworks WHERE id = ?', [id]);

    console.log('[Artwork] Obra eliminada:', id);

    res.json({
      success: true,
      message: 'Obra eliminada exitosamente'
    });

  } catch (error) {
    console.error('[Artwork] Error al eliminar obra:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar obra'
    });
  }
}

module.exports = {
  createArtwork,
  getAllArtworks,
  getMyArtworks,
  getArtworkById,
  deleteArtwork
};