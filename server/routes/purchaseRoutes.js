const express = require('express');
const router = express.Router();
const purchaseController = require('../controllers/purchaseController');
const { authenticateToken, requireUserType } = require('../middleware/authMiddleware');

/**
 * Rutas de compras
 */

// POST /api/purchase/complete - Completar compra (cifrado híbrido)
router.post('/complete', 
  authenticateToken, 
  requireUserType('buyer'),
  purchaseController.completePurchase
);

// GET /api/purchase/my - Obtener mis compras
router.get('/my', 
  authenticateToken, 
  requireUserType('buyer'),
  purchaseController.getMyPurchases
);

// GET /api/purchase/:purchaseId/certificate - Verificar certificado
router.get('/:purchaseId/certificate', 
  authenticateToken, 
  requireUserType('buyer'),
  purchaseController.verifyCertificate
);

// GET /api/purchase/:purchaseId/download - Descargar archivo (cifrado híbrido)
router.get('/:purchaseId/download', 
  authenticateToken, 
  requireUserType('buyer'),
  purchaseController.downloadArtwork
);

module.exports = router;