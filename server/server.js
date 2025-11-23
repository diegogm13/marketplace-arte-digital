require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

// Importar configuraciones
const db = require('./config/database');
const cryptoConfig = require('./config/crypto-config');

// Importar rutas
const authRoutes = require('./routes/authRoutes');
const artworkRoutes = require('./routes/artworkRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');

/**
 * SERVIDOR PRINCIPAL
 * Marketplace de Arte Digital con Seguridad Criptográfica
 */

const app = express();
const PORT = process.env.PORT || 3000;

// Crear directorios necesarios
const uploadDir = path.join(__dirname, '../uploads');
const keysDir = path.join(__dirname, '../keys');

[uploadDir, keysDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`[Server] Directorio creado: ${dir}`);
  }
});

/**
 * MIDDLEWARES GLOBALES
 */

// Helmet para seguridad de headers
// Helmet para seguridad de headers con CSP configurado
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://cdn.jsdelivr.net", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", "data:", "https:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  }
}));

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

// Body parser
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // límite de 100 requests por IP
  message: 'Demasiadas peticiones desde esta IP, por favor intenta más tarde'
});

app.use('/api/', limiter);

// Servir archivos estáticos
app.use('/uploads', express.static(uploadDir));
app.use(express.static(path.join(__dirname, '../client')));

// Logging de requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

/**
 * RUTAS DE LA API
 */

app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Marketplace de Arte Digital API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      artworks: '/api/artworks',
      purchase: '/api/purchase'
    }
  });
});

// Endpoint para obtener la llave pública del servidor
app.get('/api/server-public-key', (req, res) => {
  try {
    const publicKey = cryptoConfig.getServerPublicKey();
    
    if (!publicKey) {
      return res.status(500).json({
        success: false,
        message: 'Llave pública del servidor no disponible'
      });
    }

    res.json({
      success: true,
      publicKey
    });
  } catch (error) {
    console.error('[Server] Error al obtener llave pública:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener llave pública'
    });
  }
});

// Montar rutas
app.use('/api/auth', authRoutes);
app.use('/api/artworks', artworkRoutes);
app.use('/api/purchase', purchaseRoutes);

/**
 * RUTAS DE PÁGINAS HTML
 */

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/register.html'));
});

app.get('/marketplace', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/marketplace.html'));
});

app.get('/my-artworks', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/my-artworks.html'));
});

/**
 * MANEJO DE ERRORES
 */

// 404 - Not Found
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint no encontrado'
  });
});

// Error handler global
app.use((err, req, res, next) => {
  console.error('[Server] Error:', err);
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Error interno del servidor'
  });
});

/**
 * INICIAR SERVIDOR
 */

async function startServer() {
  try {
    console.log('\n=================================');
    console.log('Marketplace de Arte Digital');
    console.log('=================================\n');

    // Verificar configuración de variables de entorno
    console.log('[Config] Verificando variables de entorno...');
    
    if (!process.env.AES_KEY) {
      console.error('[Config] ✗ AES_KEY no configurada en .env');
      console.error('[Config] Ejecuta: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
    } else {
      console.log('[Config] ✓ AES_KEY configurada');
    }

    if (!process.env.JWT_SECRET) {
      console.error('[Config] ✗ JWT_SECRET no configurada en .env');
      console.error('[Config] Ejecuta: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"');
    } else {
      console.log('[Config] ✓ JWT_SECRET configurada');
    }

    // Verificar conexión a base de datos
    console.log('\n[DB] Verificando conexión a base de datos...');
    const dbConnected = await db.testConnection();
    
    if (!dbConnected) {
      throw new Error('No se pudo conectar a la base de datos');
    }

    // Cargar llaves RSA del servidor
    console.log('\n[Crypto] Cargando llaves RSA del servidor...');
    const serverKeys = cryptoConfig.loadServerKeys();
    
    if (!serverKeys) {
      console.error('[Crypto] ✗ Llaves del servidor no encontradas');
      console.error('[Crypto] Ejecuta: npm run generate-keys');
    }

    // Iniciar servidor
    app.listen(PORT, () => {
      console.log('\n=================================');
      console.log(`✓ Servidor ejecutándose en http://localhost:${PORT}`);
      console.log('=================================\n');
      console.log('Endpoints disponibles:');
      console.log(`- Web: http://localhost:${PORT}`);
      console.log(`- API: http://localhost:${PORT}/api`);
      console.log(`- Marketplace: http://localhost:${PORT}/marketplace`);
      console.log('\nPresiona Ctrl+C para detener el servidor\n');
    });

  } catch (error) {
    console.error('\n[Server] ✗ Error al iniciar servidor:', error.message);
    process.exit(1);
  }
}

// Manejo de señales de terminación
process.on('SIGINT', async () => {
  console.log('\n\n[Server] Deteniendo servidor...');
  await db.pool.end();
  console.log('[Server] ✓ Servidor detenido correctamente');
  process.exit(0);
});

// Iniciar servidor
startServer();