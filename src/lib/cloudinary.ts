import { v2 as cloudinary } from "cloudinary";

type ResourceType = "raw" | "image";

let configured = false;

function client() {
  if (!configured) {
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error("Cloudinary is not configured (cloud name, API key and secret are required)");
    }
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    configured = true;
  }
  return cloudinary;
}

// authenticated assets have no public URL, only signed downloads work
export async function uploadPrivateFile(
  bytes: Buffer,
  publicId: string,
  resourceType: ResourceType
): Promise<void> {
  const cld = client();
  await new Promise<void>((resolve, reject) => {
    cld.uploader
      .upload_stream(
        { resource_type: resourceType, type: "authenticated", public_id: publicId, overwrite: true, invalidate: true },
        (error) => (error ? reject(error) : resolve())
      )
      .end(bytes);
  });
}

export async function fetchPrivateFile(
  publicId: string,
  resourceType: ResourceType,
  format = ""
): Promise<Response | null> {
  const url = client().utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 60,
  });
  const res = await fetch(url, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cloudinary download failed with status ${res.status}`);
  return res;
}

export async function deletePrivateFiles(publicIds: string[], resourceType: ResourceType): Promise<void> {
  if (publicIds.length === 0) return;
  await client().api.delete_resources(publicIds, { resource_type: resourceType, type: "authenticated" });
}

export async function deletePrivateFilesByPrefix(prefix: string, resourceType: ResourceType): Promise<void> {
  await client().api.delete_resources_by_prefix(prefix, { resource_type: resourceType, type: "authenticated" });
}
