const db = require('../config/database');
const aesUtils = require('../utils/aesUtils');
const rsaUtils = require('../utils/rsaUtils');
const hybridCrypto = require('../utils/hybridCrypto');
const cryptoConfig = require('../config/crypto-config');
const fs = require('fs').promises;

/**
 * Controlador de Compras
 * Implementa:
 * - Capa 2: Cifrado de datos bancarios con AES-256
 * - Capa 3: Firma digital del certificado de propiedad
 * - Capa 4: Descifrado híbrido de datos bancarios y descarga de archivos
 */

/**
 * Completar compra (con cifrado híbrido)
 */
async function completePurchase(req, res) {
  let connection;
  
  try {
    const buyerId = req.user.userId;
    const { artworkId, hybridPackage } = req.body;

    // Validar que llegó el paquete híbrido
    if (!hybridCrypto.validateHybridPackage(hybridPackage)) {
      return res.status(400).json({
        success: false,
        message: 'Paquete de cifrado híbrido inválido'
      });
    }

    console.log('[Purchase] Iniciando descifrado híbrido de datos bancarios...');

    // Descifrar datos bancarios usando cifrado híbrido
    const serverPrivateKey = cryptoConfig.getServerPrivateKey();
    const decryptedData = hybridCrypto.decryptHybrid(hybridPackage, serverPrivateKey);
    const bankData = JSON.parse(decryptedData);

    console.log('[Purchase] Datos bancarios descifrados exitosamente');

    const { bankAccount, cardNumber, cardHolder } = bankData;

    // Validar datos bancarios
    if (!bankAccount || !cardNumber || !cardHolder) {
      return res.status(400).json({
        success: false,
        message: 'Datos bancarios incompletos'
      });
    }

    // Verificar que el artwork existe y está disponible
    const artworks = await db.query(
      'SELECT id, seller_id, title, price, status FROM artworks WHERE id = ?',
      [artworkId]
    );

    if (artworks.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Obra de arte no encontrada'
      });
    }

    const artwork = artworks[0];

    if (artwork.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: 'Esta obra ya no está disponible'
      });
    }

    if (artwork.seller_id === buyerId) {
      return res.status(400).json({
        success: false,
        message: 'No puedes comprar tu propia obra'
      });
    }

    // Iniciar transacción
    connection = await db.beginTransaction();

    try {
      // Cifrar datos bancarios con AES-256 antes de guardar
      const bankAccountEncrypted = aesUtils.encrypt(bankAccount);
      const cardNumberEncrypted = aesUtils.encrypt(cardNumber);
      const cardHolderEncrypted = aesUtils.encrypt(cardHolder);

      console.log('[Purchase] Datos bancarios cifrados con AES-256');

      // Insertar compra
      const purchaseResult = await connection.execute(
        `INSERT INTO purchases (artwork_id, buyer_id, seller_id, amount, bank_account, card_number, card_holder, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'completed')`,
        [artworkId, buyerId, artwork.seller_id, artwork.price, bankAccountEncrypted, cardNumberEncrypted, cardHolderEncrypted]
      );

      const purchaseId = purchaseResult[0].insertId;

      // Actualizar estado del artwork
      await connection.execute(
        'UPDATE artworks SET status = ? WHERE id = ?',
        ['sold', artworkId]
      );

      // Generar certificado de propiedad con firma digital
      await generateOwnershipCertificate(connection, {
        purchaseId,
        artworkId,
        buyerId,
        sellerId: artwork.seller_id,
        artworkTitle: artwork.title,
        price: artwork.price
      });

      // Commit de la transacción
      await connection.commit();

      console.log('[Purchase] Compra completada exitosamente');

      res.json({
        success: true,
        message: 'Compra completada exitosamente',
        purchaseId
      });

    } catch (error) {
      // Rollback en caso de error
      await connection.rollback();
      throw error;
    }

  } catch (error) {
    console.error('[Purchase] Error al completar compra:', error);
    res.status(500).json({
      success: false,
      message: 'Error al procesar la compra'
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * Generar certificado de propiedad con firma digital (Capa 3)
 */
async function generateOwnershipCertificate(connection, data) {
  const { purchaseId, artworkId, buyerId, sellerId, artworkTitle, price } = data;

  try {
    // Obtener llave privada del vendedor
    const sellers = await connection.execute(
      'SELECT private_key, public_key FROM users WHERE id = ?',
      [sellerId]
    );

    if (sellers[0].length === 0 || !sellers[0][0].private_key) {
      throw new Error('Vendedor no tiene llaves RSA');
    }

    // Descifrar llave privada del vendedor
    const privateKeyEncrypted = sellers[0][0].private_key;
    const sellerPrivateKey = aesUtils.decrypt(privateKeyEncrypted);
    const sellerPublicKey = sellers[0][0].public_key;

    // Crear datos del certificado
    const certificateData = {
      purchaseId,
      artworkId,
      artworkTitle,
      buyerId,
      sellerId,
      price,
      timestamp: new Date().toISOString(),
      certificateId: `CERT-${purchaseId}-${Date.now()}`
    };

    const certificateJson = JSON.stringify(certificateData);

    // Firmar el hash del certificado con la llave privada del vendedor
    const signature = rsaUtils.sign(certificateJson, sellerPrivateKey);

    console.log('[Certificate] Certificado de propiedad firmado digitalmente');

    // Guardar certificado en base de datos
    await connection.execute(
      `INSERT INTO ownership_certificates 
       (purchase_id, artwork_id, buyer_id, seller_id, certificate_data, digital_signature, seller_public_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [purchaseId, artworkId, buyerId, sellerId, certificateJson, signature, sellerPublicKey]
    );

    console.log('[Certificate] Certificado guardado en BD');

    return {
      certificateData,
      signature,
      sellerPublicKey
    };

  } catch (error) {
    console.error('[Certificate] Error al generar certificado:', error);
    throw error;
  }
}

/**
 * Obtener compras del usuario autenticado
 */
async function getMyPurchases(req, res) {
  try {
    const buyerId = req.user.userId;

    const purchases = await db.query(
      `SELECT p.id, p.artwork_id, p.amount, p.purchase_date, p.status,
              a.title as artwork_title, a.thumbnail_path,
              u.full_name as seller_name
       FROM purchases p
       JOIN artworks a ON p.artwork_id = a.id
       JOIN users u ON p.seller_id = u.id
       WHERE p.buyer_id = ?
       ORDER BY p.purchase_date DESC`,
      [buyerId]
    );

    res.json({
      success: true,
      purchases
    });

  } catch (error) {
    console.error('[Purchase] Error al obtener compras:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener compras'
    });
  }
}

/**
 * Verificar certificado de propiedad
 */
async function verifyCertificate(req, res) {
  try {
    const { purchaseId } = req.params;
    const buyerId = req.user.userId;

    // Obtener certificado
    const certificates = await db.query(
      `SELECT certificate_data, digital_signature, seller_public_key
       FROM ownership_certificates
       WHERE purchase_id = ? AND buyer_id = ?`,
      [purchaseId, buyerId]
    );

    if (certificates.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Certificado no encontrado'
      });
    }

    const cert = certificates[0];

    // Verificar firma digital
    const isValid = rsaUtils.verify(
      cert.certificate_data,
      cert.digital_signature,
      cert.seller_public_key
    );

    console.log(`[Certificate] Verificación de firma: ${isValid ? 'VÁLIDA' : 'INVÁLIDA'}`);

    res.json({
      success: true,
      certificate: JSON.parse(cert.certificate_data),
      isValid,
      message: isValid ? 'Certificado válido' : 'Certificado inválido o alterado'
    });

  } catch (error) {
    console.error('[Certificate] Error al verificar certificado:', error);
    res.status(500).json({
      success: false,
      message: 'Error al verificar certificado'
    });
  }
}

/**
 * Descargar archivo de alta resolución (con cifrado híbrido)
 */
async function downloadArtwork(req, res) {
  try {
    const { purchaseId } = req.params;
    const buyerId = req.user.userId;

    // Verificar que la compra pertenece al usuario
    const purchases = await db.query(
      `SELECT p.id, p.artwork_id, a.file_path_encrypted
       FROM purchases p
       JOIN artworks a ON p.artwork_id = a.id
       WHERE p.id = ? AND p.buyer_id = ?`,
      [purchaseId, buyerId]
    );

    if (purchases.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Compra no encontrada'
      });
    }

    // Descifrar ruta del archivo
    const filePathEncrypted = purchases[0].file_path_encrypted;
    const filePath = aesUtils.decrypt(filePathEncrypted);

    console.log('[Download] Preparando archivo para descarga con cifrado híbrido...');

    // Leer archivo
    const fileBuffer = await fs.readFile(filePath);

    // Obtener llave pública del cliente (en producción vendría del request)
    // Por simplicidad, usamos la llave pública del servidor para demostración
    const serverPublicKey = cryptoConfig.getServerPublicKey();

    // Cifrar archivo con cifrado híbrido
    const hybridPackage = hybridCrypto.encryptFileHybrid(fileBuffer, serverPublicKey);

    console.log('[Download] Archivo cifrado con cifrado híbrido');

    res.json({
      success: true,
      message: 'Archivo listo para descarga',
      hybridPackage,
      filename: `artwork_${purchaseId}.jpg`
    });

  } catch (error) {
    console.error('[Download] Error al descargar archivo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al descargar archivo'
    });
  }
}

module.exports = {
  completePurchase,
  getMyPurchases,
  verifyCertificate,
  downloadArtwork
};