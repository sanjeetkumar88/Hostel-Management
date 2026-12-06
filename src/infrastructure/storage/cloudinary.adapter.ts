import crypto from "node:crypto";
import {
  ALLOWED_DOCUMENT_FORMATS,
  MAX_DOCUMENT_SIZE_BYTES,
  type SignedUploadParams,
  type StoragePort,
} from "./storage.port";

export class CloudinaryStorageAdapter implements StoragePort {
  constructor(
    private readonly cloudName: string,
    private readonly apiKey: string,
    private readonly apiSecret: string,
  ) {}

  createSignedUpload(publicId: string): SignedUploadParams {
    const timestamp = Math.floor(Date.now() / 1000);
    const allowedFormatsStr = ALLOWED_DOCUMENT_FORMATS.join(",");
    // Cloudinary signature: alphabetical sorted params + apiSecret
    const toSign = `allowed_formats=${allowedFormatsStr}&public_id=${publicId}&timestamp=${timestamp}&type=authenticated${this.apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    return {
      provider: "cloudinary",
      uploadUrl: `https://api.cloudinary.com/v1_1/${this.cloudName}/auto/upload`,
      publicId,
      timestamp,
      signature,
      apiKey: this.apiKey,
      accessType: "authenticated",
      allowedFormats: ALLOWED_DOCUMENT_FORMATS,
      maxFileSizeBytes: MAX_DOCUMENT_SIZE_BYTES,
    };
  }

  getSignedPrivateUrl(publicId: string, expiresInSeconds = 300): string {
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const toSign = `expires_at=${expiresAt}&public_id=${publicId}${this.apiSecret}`;
    const token = crypto.createHash("sha256").update(toSign).digest("hex").slice(0, 32);
    return `https://res.cloudinary.com/${this.cloudName}/image/authenticated/s--${token}--/${publicId}?expires_at=${expiresAt}`;
  }
}

export class MockStorageAdapter implements StoragePort {
  createSignedUpload(publicId: string): SignedUploadParams {
    return {
      provider: "mock",
      uploadUrl: "/api/v1/health/live",
      publicId,
      timestamp: Math.floor(Date.now() / 1000),
      signature: "mock-signature",
      apiKey: "mock-key",
      accessType: "authenticated",
      allowedFormats: ALLOWED_DOCUMENT_FORMATS,
      maxFileSizeBytes: MAX_DOCUMENT_SIZE_BYTES,
    };
  }

  getSignedPrivateUrl(publicId: string): string {
    return `https://mock-storage.local/${publicId}`;
  }
}

export function getStorageAdapter(): StoragePort {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (cloudName && apiKey && apiSecret) {
    return new CloudinaryStorageAdapter(cloudName, apiKey, apiSecret);
  }
  return new MockStorageAdapter();
}
