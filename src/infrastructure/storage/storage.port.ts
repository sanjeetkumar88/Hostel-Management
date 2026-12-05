export interface SignedUploadParams {
  provider: "cloudinary" | "mock";
  uploadUrl: string;
  publicId: string;
  timestamp: number;
  signature: string;
  apiKey: string;
  accessType: "authenticated";
}

export interface StoragePort {
  createSignedUpload(publicId: string): SignedUploadParams;
  getSignedPrivateUrl(publicId: string, expiresInSeconds?: number): string;
}
