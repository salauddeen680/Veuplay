import "server-only";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const TWO_HOURS = 2 * 60 * 60;

function r2Client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
}

function b2Client() {
  return new S3Client({
    region: process.env.B2_REGION || "us-west-004",
    endpoint: process.env.B2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.B2_ACCESS_KEY_ID,
      secretAccessKey: process.env.B2_SECRET_ACCESS_KEY,
    },
  });
}

export function isProviderConfigured(provider) {
  if (provider === "r2") {
    return Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME
    );
  }
  if (provider === "b2") {
    return Boolean(
      process.env.B2_ENDPOINT &&
        process.env.B2_ACCESS_KEY_ID &&
        process.env.B2_SECRET_ACCESS_KEY &&
        process.env.B2_BUCKET_NAME
    );
  }
  return true;
}

export async function presignGetUrl(provider, videoKey, expiresInSeconds = TWO_HOURS) {
  if (provider === "direct") {
    return videoKey;
  }

  let client;
  let bucketName;

  if (provider === "r2") {
    client = r2Client();
    bucketName = process.env.R2_BUCKET_NAME;
  } else if (provider === "b2") {
    client = b2Client();
    bucketName = process.env.B2_BUCKET_NAME;
  } else {
    throw new Error(`Unknown storage provider: ${provider}`);
  }

  const command = new GetObjectCommand({ Bucket: bucketName, Key: videoKey });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}
