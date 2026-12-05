import { describe, it, expect } from "vitest";
import { CloudinaryStorageAdapter } from "../cloudinary.adapter";

describe("CloudinaryStorageAdapter", () => {
  it("generates authenticated signed upload params scoped to publicId", () => {
    const adapter = new CloudinaryStorageAdapter("demo-cloud", "key-123", "secret-xyz");
    const signed = adapter.createSignedUpload("org-1/residents/res-1/doc-1");

    expect(signed.provider).toBe("cloudinary");
    expect(signed.accessType).toBe("authenticated");
    expect(signed.uploadUrl).toBe("https://api.cloudinary.com/v1_1/demo-cloud/auto/upload");
    expect(signed.signature).toMatch(/^[a-f0-9]{40}$/);
  });

  it("generates a short-lived private signed URL", () => {
    const adapter = new CloudinaryStorageAdapter("demo-cloud", "key-123", "secret-xyz");
    const url = adapter.getSignedPrivateUrl("org-1/residents/res-1/doc-1", 300);

    expect(url).toContain("https://res.cloudinary.com/demo-cloud/image/authenticated/s--");
    expect(url).toContain("org-1/residents/res-1/doc-1?expires_at=");
  });
});
