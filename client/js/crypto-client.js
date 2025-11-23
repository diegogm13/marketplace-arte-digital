/**
 * Utilidades de cifrado híbrido para el cliente
 * Implementa la Capa 4: Defensa en Profundidad (Comunicación Híbrida)
 * 
 * NOTA: Este código usa Web Crypto API (navegador)
 */

const CryptoClient = {
  /**
   * Convierte ArrayBuffer a Base64
   */
  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  },

  /**
   * Convierte Base64 a ArrayBuffer
   */
  base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  },

  /**
   * Convierte string a ArrayBuffer
   */
  stringToArrayBuffer(str) {
    const encoder = new TextEncoder();
    return encoder.encode(str);
  },

  /**
   * Convierte ArrayBuffer a string
   */
  arrayBufferToString(buffer) {
    const decoder = new TextDecoder();
    return decoder.decode(buffer);
  },

  /**
   * Importa una llave pública RSA desde formato PEM
   */
  async importRSAPublicKey(pemKey) {
    try {
      // Limpiar el formato PEM
      const pemHeader = '-----BEGIN PUBLIC KEY-----';
      const pemFooter = '-----END PUBLIC KEY-----';
      const pemContents = pemKey
        .replace(pemHeader, '')
        .replace(pemFooter, '')
        .replace(/\s/g, '');
      
      // Decodificar base64
      const binaryDer = this.base64ToArrayBuffer(pemContents);
      
      // Importar la llave
      return await window.crypto.subtle.importKey(
        'spki',
        binaryDer,
        {
          name: 'RSA-OAEP',
          hash: 'SHA-256'
        },
        true,
        ['encrypt']
      );
    } catch (error) {
      console.error('[Crypto Client] Error al importar llave pública:', error);
      throw new Error('Error al importar llave pública RSA');
    }
  },

  /**
   * Cifra datos usando cifrado híbrido (RSA + AES)
   * @param {string} data - Datos a cifrar (JSON string)
   * @param {string} serverPublicKeyPem - Llave pública del servidor en formato PEM
   * @returns {Object} - {encryptedKey, encryptedData, iv}
   */
  async encryptHybrid(data, serverPublicKeyPem) {
    try {
      console.log('[Crypto Client] Iniciando cifrado híbrido...');

      // 1. Generar llave simétrica temporal (AES-256)
      const symmetricKey = await window.crypto.subtle.generateKey(
        {
          name: 'AES-CBC',
          length: 256
        },
        true,
        ['encrypt', 'decrypt']
      );
      console.log('[Crypto Client] Llave simétrica temporal generada (AES-256)');

      // 2. Generar IV para AES
      const iv = window.crypto.getRandomValues(new Uint8Array(16));
      console.log('[Crypto Client] IV generado (16 bytes)');

      // 3. Cifrar datos con llave simétrica (AES-256-CBC)
      const dataBuffer = this.stringToArrayBuffer(data);
      const encryptedDataBuffer = await window.crypto.subtle.encrypt(
        {
          name: 'AES-CBC',
          iv: iv
        },
        symmetricKey,
        dataBuffer
      );
      const encryptedData = this.arrayBufferToBase64(encryptedDataBuffer);
      console.log('[Crypto Client] Datos cifrados con AES-256-CBC');

      // 4. Exportar llave simétrica para cifrarla
      const symmetricKeyBuffer = await window.crypto.subtle.exportKey('raw', symmetricKey);
      
      // 5. Importar llave pública del servidor
      const serverPublicKey = await this.importRSAPublicKey(serverPublicKeyPem);
      
      // 6. Cifrar llave simétrica con llave pública del servidor (RSA)
      const encryptedKeyBuffer = await window.crypto.subtle.encrypt(
        {
          name: 'RSA-OAEP'
        },
        serverPublicKey,
        symmetricKeyBuffer
      );
      const encryptedKey = this.arrayBufferToBase64(encryptedKeyBuffer);
      console.log('[Crypto Client] Llave simétrica cifrada con RSA');

      // 7. Retornar paquete cifrado
      return {
        encryptedKey,
        encryptedData,
        iv: this.arrayBufferToBase64(iv)
      };

    } catch (error) {
      console.error('[Crypto Client] Error en cifrado híbrido:', error);
      throw new Error('Error en cifrado híbrido: ' + error.message);
    }
  },

  /**
   * Descifra datos usando cifrado híbrido (para recepción desde servidor)
   * Nota: En este caso el servidor envía datos cifrados y el cliente descifra
   */
  async decryptHybrid(encryptedPackage, clientPrivateKey) {
    try {
      console.log('[Crypto Client] Iniciando descifrado híbrido...');

      const { encryptedKey, encryptedData, iv } = encryptedPackage;

      // 1. Descifrar llave simétrica con llave privada del cliente
      const encryptedKeyBuffer = this.base64ToArrayBuffer(encryptedKey);
      const symmetricKeyBuffer = await window.crypto.subtle.decrypt(
        {
          name: 'RSA-OAEP'
        },
        clientPrivateKey,
        encryptedKeyBuffer
      );
      console.log('[Crypto Client] Llave simétrica descifrada con RSA');

      // 2. Importar llave simétrica
      const symmetricKey = await window.crypto.subtle.importKey(
        'raw',
        symmetricKeyBuffer,
        {
          name: 'AES-CBC'
        },
        false,
        ['decrypt']
      );

      // 3. Descifrar datos con llave simétrica
      const ivBuffer = this.base64ToArrayBuffer(iv);
      const encryptedDataBuffer = this.base64ToArrayBuffer(encryptedData);
      const decryptedBuffer = await window.crypto.subtle.decrypt(
        {
          name: 'AES-CBC',
          iv: ivBuffer
        },
        symmetricKey,
        encryptedDataBuffer
      );
      console.log('[Crypto Client] Datos descifrados con AES-256-CBC');

      return this.arrayBufferToString(decryptedBuffer);

    } catch (error) {
      console.error('[Crypto Client] Error en descifrado híbrido:', error);
      throw new Error('Error en descifrado híbrido');
    }
  },

  /**
   * Obtiene la llave pública del servidor
   */
  async getServerPublicKey() {
    try {
      const response = await fetch('/api/server-public-key');
      const data = await response.json();
      
      if (!data.success) {
        throw new Error('No se pudo obtener la llave pública del servidor');
      }
      
      return data.publicKey;
    } catch (error) {
      console.error('[Crypto Client] Error al obtener llave pública:', error);
      throw error;
    }
  }
};

// Exportar para uso en otros archivos
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CryptoClient;
}