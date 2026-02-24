import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export class MediaStorageError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "MediaStorageError";
  }
}

function getS3Client(): S3Client {
  const endpoint = process.env.S3_ENDPOINT;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const region = process.env.S3_REGION ?? "auto";

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new MediaStorageError(
      "S3 credentials not configured. Set S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.",
      "MISSING_CONFIG"
    );
  }

  return new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });
}

const BUCKET = process.env.S3_BUCKET ?? "japanese-teacher-media";

/**
 * Upload a media file (audio, image) from an .apkg deck to S3.
 *
 * Files are organized by deck: `decks/{deckId}/{filename}`
 *
 * @param deckId - The deck the media belongs to
 * @param filename - Original filename from the .apkg
 * @param data - File contents as a Buffer
 * @param contentType - MIME type (auto-detected if not provided)
 */
export async function uploadDeckMedia(
  deckId: string,
  filename: string,
  data: Buffer,
  contentType?: string
): Promise<string> {
  const key = `decks/${deckId}/${sanitizeFilename(filename)}`;
  const resolvedContentType = contentType ?? inferContentType(filename);

  const client = getS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: data,
      ContentType: resolvedContentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return key;
}

/**
 * Upload multiple media files in parallel with concurrency control.
 *
 * @param deckId - The deck the media belongs to
 * @param files - Array of { filename, data } pairs
 * @param concurrency - Max parallel uploads (default: 10)
 */
export async function uploadDeckMediaBatch(
  deckId: string,
  files: Array<{ filename: string; data: Buffer }>,
  concurrency: number = 10
): Promise<Map<string, string>> {
  const results = new Map<string, string>();

  // Process in batches for concurrency control
  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    const uploads = batch.map(async ({ filename, data }) => {
      const key = await uploadDeckMedia(deckId, filename, data);
      results.set(filename, key);
    });
    await Promise.allSettled(uploads);
  }

  return results;
}

/**
 * Generate a presigned URL for temporary access to a media file.
 *
 * @param key - The S3 object key
 * @param expiresIn - URL expiry in seconds (default: 1 hour)
 */
export async function getMediaUrl(
  key: string,
  expiresIn: number = 3600
): Promise<string> {
  // If the key is already a full URL, return it directly
  if (key.startsWith("http://") || key.startsWith("https://")) {
    return key;
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
  });

  return getSignedUrl(client, command, { expiresIn });
}

/**
 * Get a streaming response for an S3 object.
 * Used by the media proxy route to stream audio/images to the browser.
 *
 * @param key - The S3 object key (e.g. "decks/{deckId}/filename.mp3")
 */
export async function getMediaStream(
  key: string
): Promise<{
  body: ReadableStream | null;
  contentType: string | null;
  contentLength: number | null;
}> {
  const client = getS3Client();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
    })
  );

  return {
    body: (response.Body?.transformToWebStream() as ReadableStream) ?? null,
    contentType: response.ContentType ?? null,
    contentLength: response.ContentLength != null
      ? Number(response.ContentLength)
      : null,
  };
}

/**
 * Convert an S3 object key to a proxy URL path.
 * E.g. "decks/abc123/sound.mp3" → "/api/media/decks/abc123/sound.mp3"
 */
export function keyToProxyUrl(key: string): string {
  if (key.startsWith("/api/media/") || key.startsWith("http://") || key.startsWith("https://")) {
    return key;
  }
  return `/api/media/${key}`;
}

/**
 * Delete all media for a deck (used when deleting a deck).
 *
 * @param deckId - The deck whose media should be deleted
 * @param filenames - List of filenames to delete
 */
export async function deleteDeckMedia(
  deckId: string,
  filenames: string[]
): Promise<void> {
  if (filenames.length === 0) return;

  const client = getS3Client();

  // S3 DeleteObjects supports max 1000 keys per request
  const BATCH_SIZE = 1000;
  for (let i = 0; i < filenames.length; i += BATCH_SIZE) {
    const batch = filenames.slice(i, i + BATCH_SIZE);
    await client.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: {
          Objects: batch.map((f) => ({
            Key: `decks/${deckId}/${sanitizeFilename(f)}`,
          })),
        },
      })
    );
  }
}

/**
 * Upload a conversation audio recording for storage.
 *
 * @param userId - The user who recorded it
 * @param conversationId - The conversation session
 * @param audioBuffer - Raw audio data
 * @param format - Audio format extension
 */
export async function uploadConversationAudio(
  userId: string,
  conversationId: string,
  audioBuffer: Buffer,
  format: string = "webm"
): Promise<string> {
  const timestamp = Date.now();
  const key = `conversations/${userId}/${conversationId}/${timestamp}.${format}`;

  const client = getS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: audioBuffer,
      ContentType: `audio/${format}`,
      CacheControl: "private, max-age=86400",
    })
  );

  return key;
}

/** Sanitize a filename to be safe for S3 keys */
function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._\-\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf]/g, "_");
}

/** Infer MIME type from filename extension */
function inferContentType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeMap: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
    mp3: "audio/mpeg",
    ogg: "audio/ogg",
    wav: "audio/wav",
    webm: "audio/webm",
    m4a: "audio/mp4",
  };
  return mimeMap[ext ?? ""] ?? "application/octet-stream";
}
