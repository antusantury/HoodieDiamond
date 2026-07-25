import crypto from 'crypto';

export class EncryptionService {
  private static instance: EncryptionService;
  private algorithm = 'aes-256-cbc';
  private key: Buffer;
  private ivLength = 16;

  private constructor() {
    const secretKey = process.env.ENCRYPTION_KEY;
    if (!secretKey) {
      throw new Error('ENCRYPTION_KEY environment variable is required');
    }
    this.key = crypto.scryptSync(secretKey, 'salt', 32);
  }

  static getInstance(): EncryptionService {
    if (!EncryptionService.instance) {
      EncryptionService.instance = new EncryptionService();
    }
    return EncryptionService.instance;
  }

  encrypt(text: string): string {
    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // Return format: iv:encryptedData
    return iv.toString('hex') + ':' + encrypted;
  }

  decrypt(encryptedText: string): string {
    const parts = encryptedText.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted data format');
    }

    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];

    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  hashData(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  generateSecureToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  validatePaymentData(paymentData: any): boolean {
    // Basic validation for payment data
    if (!paymentData.amount || paymentData.amount <= 0) return false;
    if (!paymentData.currency) return false;
    if (!paymentData.userId) return false;

    // Additional validation logic can be added here
    return true;
  }

  sanitizePaymentData(paymentData: any): any {
    // Remove sensitive information that shouldn't be logged
    const sanitized = { ...paymentData };
    delete sanitized.cardNumber;
    delete sanitized.cvv;
    delete sanitized.pin;

    // Mask partial sensitive data
    if (sanitized.cardLast4) {
      sanitized.cardLast4 = '****' + sanitized.cardLast4;
    }

    return sanitized;
  }
}

export default EncryptionService;