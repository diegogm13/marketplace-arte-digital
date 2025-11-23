// server/utils/aesUtils.js
const crypto = require('crypto');
require('dotenv').config();

const AES_KEY = process.env.AES_KEY; // Debe ser 32 bytes para AES-256
const IV_LENGTH = 16; // 128 bits

if (!AES_KEY) {
    console.error("[AES] Error: AES_KEY no está configurada en .env");
    process.exit(1);
}

module.exports.encrypt = function encrypt(plainText) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(AES_KEY), iv);

    let encrypted = cipher.update(plainText, "utf8", "hex");
    encrypted += cipher.final("hex");

    return iv.toString("hex") + ":" + encrypted;
};

module.exports.decrypt = function decrypt(cipherText) {
    const [ivHex, encryptedText] = cipherText.split(":");
    const iv = Buffer.from(ivHex, "hex");

    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(AES_KEY), iv);

    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
};
