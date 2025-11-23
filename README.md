# Marketplace de Arte Digital - Proyecto de Seguridad Criptográfica

## Descripción del Proyecto

Sistema de compra y venta de derechos de imágenes y arte digital con implementación de cuatro capas fundamentales de seguridad criptográfica.

## Arquitectura del Sistema

### Stack Tecnológico
- **Backend:** Node.js + Express.js
- **Base de Datos:** MySQL
- **Frontend:** HTML5 + JavaScript + Bootstrap 5
- **Criptografía:** Node.js Crypto Module

### Estructura de Carpetas
```
marketplace-arte-digital/
├── server/
│   ├── config/
│   │   ├── database.js
│   │   └── crypto-config.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── artworkController.js
│   │   └── purchaseController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── cryptoMiddleware.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── artworkRoutes.js
│   │   └── purchaseRoutes.js
│   ├── utils/
│   │   ├── bcryptUtils.js
│   │   ├── aesUtils.js
│   │   ├── rsaUtils.js
│   │   └── hybridCrypto.js
│   └── server.js
├── client/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── marketplace.html
│   ├── my-artworks.html
│   └── js/
│       ├── crypto-client.js
│       └── api-client.js
├── keys/
│   └── .gitkeep
├── uploads/
│   └── .gitkeep
├── package.json
└── README.md
```

## Implementación de las 4 Capas de Seguridad

### 1. Login Seguro (Autenticación)
- **Algoritmo:** bcrypt con salt rounds = 10
- **Implementación:** Las contraseñas se hashean antes de almacenarse
- **Protección:** Confidencialidad del usuario

**Verificación en BD:**
```sql
SELECT id, email, password_hash FROM users LIMIT 5;
```
El campo `password_hash` mostrará un hash bcrypt (ejemplo: `$2b$10$...`)

### 2. Datos en Reposo (Cifrado Simétrico)
- **Algoritmo:** AES-256-CBC
- **Campos Cifrados:**
  - Datos bancarios del comprador
  - Archivos de alta resolución (rutas cifradas)
- **Gestión de Llaves:**
  - **Llave Simétrica (KEY):** Se genera usando `crypto.randomBytes(32)` y se almacena en variable de entorno `AES_KEY`
  - **Vector de Inicialización (IV):** Se genera único por cada registro usando `crypto.randomBytes(16)` y se almacena junto al dato cifrado
- **Formato de Almacenamiento:** `iv:encrypted_data` (separados por dos puntos)

**Verificación en BD:**
```sql
SELECT id, bank_account, card_number FROM purchases LIMIT 5;
```
Los campos mostrarán texto ilegible en formato hexadecimal.

### 3. Autenticidad y No Repudio (Firma Digital Asimétrica)
- **Algoritmo:** RSA-2048 con SHA-256
- **Implementación:**
  - Cada usuario vendedor tiene un par de llaves (pública/privada)
  - Se firma el hash SHA-256 del certificado de propiedad
  - El certificado incluye: artworkId, buyerId, sellerId, timestamp, price
- **Protección:** Integridad y no repudio de las transferencias

**Verificación:**
```sql
SELECT id, certificate_data, digital_signature FROM ownership_certificates LIMIT 5;
```

### 4. Defensa en Profundidad (Comunicación Híbrida)
- **Flujo Implementado:**
  1. Cliente genera llave simétrica temporal (AES-256)
  2. Cliente cifra datos sensibles con llave temporal
  3. Cliente cifra llave temporal con clave pública del servidor (RSA-2048)
  4. Servidor descifra llave temporal con su clave privada
  5. Servidor descifra datos con llave temporal

**Endpoints con Cifrado Híbrido:**
- `POST /api/purchase/complete` - Envío de datos bancarios
- `GET /api/purchase/:id/download` - Descarga de archivo de alta resolución

## Instalación y Configuración

### Prerrequisitos
- Node.js 14+
- MySQL 8+
- npm o yarn

### Paso 1: Clonar e Instalar Dependencias
```bash
git clone <repository-url>
cd marketplace-arte-digital
npm install
```

### Paso 2: Configurar Base de Datos
```bash
mysql -u root -p < database/schema.sql
```

### Paso 3: Configurar Variables de Entorno
Crear archivo `.env` en la raíz:
```env
# Database
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=marketplace_arte

# Server
PORT=3000
NODE_ENV=development

# Crypto Keys
AES_KEY=tu_llave_aes_256_bits_en_hexadecimal
JWT_SECRET=tu_secret_para_jwt
```

**Generar AES_KEY:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Paso 4: Generar Llaves RSA del Servidor
```bash
npm run generate-keys
```

### Paso 5: Iniciar el Servidor
```bash
npm start
```

El servidor estará disponible en `http://localhost:3000`

## Demostración de Funcionalidades

### 1. Registro y Login
1. Abrir `http://localhost:3000/register.html`
2. Registrar usuario vendedor y comprador
3. Verificar en BD el hash bcrypt:
```sql
SELECT email, password_hash FROM users;
```

### 2. Publicar Obra de Arte (Vendedor)
1. Login como vendedor
2. Subir obra de arte con título, descripción y precio
3. El sistema guarda la ruta del archivo cifrada con AES-256

### 3. Comprar Obra (Comprador)
1. Login como comprador
2. Seleccionar obra del marketplace
3. Completar compra con datos bancarios (se envían con cifrado híbrido)
4. Verificar en BD que los datos están cifrados:
```sql
SELECT bank_account, card_number FROM purchases;
```

### 4. Firma Digital del Certificado
1. El vendedor automáticamente firma el certificado de propiedad
2. Verificar firma digital en BD:
```sql
SELECT certificate_data, digital_signature, seller_public_key FROM ownership_certificates;
```
3. El comprador puede validar la firma con la clave pública del vendedor

### 5. Descarga de Archivo con Cifrado Híbrido
1. Comprador accede a "Mis Compras"
2. Descarga archivo de alta resolución
3. El archivo se transmite usando cifrado híbrido
4. Verificar en consola del servidor el proceso de descifrado

## Verificación de Requisitos

### Requisito 1: Hash bcrypt en BD
```sql
SELECT id, email, password_hash FROM users;
```
**Resultado esperado:** Hash en formato `$2b$10$...`

### Requisito 2: Campos Cifrados en BD
```sql
SELECT id, bank_account, card_number FROM purchases;
```
**Resultado esperado:** Texto hexadecimal ilegible con formato `iv:data`

### Requisito 3: Firma Digital
```sql
SELECT id, certificate_data, digital_signature FROM ownership_certificates;
```
**Resultado esperado:** Firma en base64

### Requisito 4: Cifrado Híbrido
- Revisar logs del servidor durante una compra
- Verificar el proceso de descifrado de la llave simétrica temporal

## Diagramas

### Diagrama de Flujo - Cifrado Híbrido

```
CLIENTE                                SERVIDOR
   |                                      |
   |--1. Generar KS temporal (AES-256)   |
   |                                      |
   |--2. Cifrar Datos con KS             |
   |                                      |
   |--3. Cifrar KS con Clave Pública-----→|
   |      del Servidor (RSA-2048)        |
   |                                      |
   |--4. Enviar Paquete {                |
   |      ks_cifrada,                    |
   |      datos_cifrados                 |
   |   }----------------------------------→|
   |                                      |
   |                                      |--5. Descifrar KS con
   |                                      |    Clave Privada (RSA)
   |                                      |
   |                                      |--6. Descifrar Datos
   |                                      |    con KS (AES-256)
   |                                      |
   |←-----7. Respuesta-------------------│
```

### Diagrama de Arquitectura

```
┌─────────────┐         ┌──────────────┐        ┌─────────────┐
│   Cliente   │←─HTTPS─→│   Express    │←─────→│    MySQL    │
│  (Browser)  │         │   Server     │        │  Database   │
└─────────────┘         └──────────────┘        └─────────────┘
       │                        │
       │                        │
       ├─ Crypto-Client.js      ├─ bcryptUtils.js
       │  (RSA Encrypt)         ├─ aesUtils.js
       │                        ├─ rsaUtils.js
       │                        └─ hybridCrypto.js
       │
       └─ API Calls con
          Cifrado Híbrido
```

## Gestión de Llaves

### Llave Simétrica AES-256
- **Generación:** `crypto.randomBytes(32)` genera 256 bits
- **Almacenamiento:** Variable de entorno `AES_KEY`
- **Uso:** Cifrado de datos en reposo (BD)
- **Formato:** Hexadecimal (64 caracteres)

### Vector de Inicialización (IV)
- **Generación:** `crypto.randomBytes(16)` por cada registro
- **Almacenamiento:** Junto al dato cifrado en BD (formato `iv:data`)
- **Uso:** Garantizar que datos iguales generen cifrados diferentes

### Llaves RSA (Asimétricas)
- **Generación:** `crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })`
- **Servidor:**
  - Clave privada: `keys/server_private.pem` (NO compartir)
  - Clave pública: `keys/server_public.pem` (compartir con clientes)
- **Usuarios Vendedores:**
  - Clave privada: Almacenada cifrada en BD
  - Clave pública: Almacenada en BD para verificación

##  Medidas de Seguridad Adicionales

1. **CORS:** Configurado para aceptar solo orígenes específicos
2. **Helmet:** Protección de headers HTTP
3. **Rate Limiting:** Prevención de ataques de fuerza bruta
4. **Input Validation:** Validación y sanitización de entradas
5. **JWT Tokens:** Autenticación stateless con expiración
6. **HTTPS:** Recomendado para producción (+ Defensa en Profundidad)

##  Dependencias del Proyecto

```json
{
  "express": "^4.18.2",
  "mysql2": "^3.6.0",
  "bcrypt": "^5.1.1",
  "jsonwebtoken": "^9.0.2",
  "dotenv": "^16.3.1",
  "cors": "^2.8.5",
  "helmet": "^7.0.0",
  "express-rate-limit": "^7.0.0",
  "multer": "^1.4.5-lts.1"
}
```

##  Equipo 7
- García Martinez Diego
- Gutierrez Gómez Angel Fabián
- Dorantes Mendoza Rubén
- Quiroz Rivera David Eduardo
- Aguilar Cortes Jonathan Isaías
##  Licencia
MIT License

##  Soporte
Para preguntas o problemas, contactar al equipo de desarrollo. :3