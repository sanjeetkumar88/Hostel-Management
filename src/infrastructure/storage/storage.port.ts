export const ALLOWED_DOCUMENT_FORMATS = ["pdf", "jpg", "jpeg", "png"] as const;
export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface SignedUploadParams {
  provider: "cloudinary" | "mock";
  uploadUrl: string;
  publicId: string;
  timestamp: number;
  signature: string;
  apiKey: string;
  accessType: "authenticated";
  allowedFormats: readonly string[];
  maxFileSizeBytes: number;
}

export interface StoragePort {
  createSignedUpload(publicId: string): SignedUploadParams;
  getSignedPrivateUrl(publicId: string, expiresInSeconds?: number): string;
}
