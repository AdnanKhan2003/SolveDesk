import {
  v2 as cloudinary,
  UploadApiResponse,
  UploadApiErrorResponse,
} from "cloudinary";

const cloudName =
  process.env.CLOUDINARY_CLOUD_NAME ||
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

const apiKey =
  process.env.CLOUDINARY_API_KEY ||
  process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;

const apiSecret = process.env.CLOUDINARY_API_SECRET;

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true,
});

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  format: string;
}

function uploadBufferToCloudinary(
  buffer: Buffer,
  options: {
    resourceType: "auto" | "image";
    folder: string;
    publicId?: string;
    format?: string;
  }
): Promise<CloudinaryUploadResult> {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary credentials missing. Ensure NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set in .env.local"
    );
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: options.resourceType,
        folder: options.folder,
        public_id: options.publicId,
        format: options.format,
        use_filename: true,
        unique_filename: !options.publicId,
      },
      (
        error: UploadApiErrorResponse | undefined,
        result: UploadApiResponse | undefined
      ) => {
        if (error || !result) {
          reject(
            new Error(error?.message || "Failed to upload asset to Cloudinary")
          );
        } else {
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes,
            format: result.format,
          });
        }
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Uploads a PDF Buffer to Cloudinary under `solvedesk/papers`.
 */
export async function uploadPdfBufferToCloudinary(
  buffer: Buffer,
  options: {
    folder?: string;
    publicId?: string;
    fileName?: string;
  } = {}
): Promise<CloudinaryUploadResult> {
  return uploadBufferToCloudinary(buffer, {
    resourceType: "auto",
    folder: options.folder || "solvedesk/papers",
    publicId: options.publicId,
  });
}

/**
 * Uploads a cropped snip image Buffer to Cloudinary under an organized user/paper folder.
 */
export async function uploadImageBufferToCloudinary(
  buffer: Buffer,
  options: {
    folder: string;
    publicId?: string;
    format?: string;
  }
): Promise<CloudinaryUploadResult> {
  return uploadBufferToCloudinary(buffer, {
    resourceType: "image",
    folder: options.folder,
    publicId: options.publicId,
    format: options.format || "webp",
  });
}

/**
 * Generates a cryptographic signature for direct browser-to-Cloudinary uploads
 * without exposing `CLOUDINARY_API_SECRET`.
 */
export function generateCloudinaryUploadSignature(options: {
  folder: string;
  publicId: string;
}) {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary credentials missing. Ensure NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set in .env.local"
    );
  }

  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign = {
    folder: options.folder,
    public_id: options.publicId,
    timestamp,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    signature,
    timestamp,
    cloudName,
    apiKey,
    folder: options.folder,
    publicId: options.publicId,
  };
}

export { cloudinary };
