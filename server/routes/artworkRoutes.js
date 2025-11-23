const express = require('express');
const router = express.Router();
const artworkController = require('../controllers/artworkController');
const { authenticateToken, requireUserType } = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');

/**
 * Configuración de Multer para subir archivos
 */
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

/**
 * Rutas de obras de arte
 */

// POST /api/artworks/create - Crear obra
router.post(
  '/create',
  authenticateToken,
  requireUserType('seller'),
  upload.single('file'),
  artworkController.createArtwork
);

// GET /api/artworks - Marketplace (todas las obras disponibles)
router.get('/', artworkController.getAllArtworks);

// GET /api/artworks/my - Obras del vendedor autenticado
router.get(
  '/my',
  authenticateToken,
  requireUserType('seller'),
  artworkController.getMyArtworks
);

// GET /api/artworks/:id - Detalle de obra
router.get('/:id', artworkController.getArtworkById);

// DELETE /api/artworks/:id - Eliminar obra
router.delete(
  '/:id',
  authenticateToken,
  requireUserType('seller'),
  artworkController.deleteArtwork
);

module.exports = router;
