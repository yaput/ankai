import { NextRequest, NextResponse } from "next/server";
import { getMediaStream } from "@/server/services/media-storage";

/**
 * Media proxy route — streams S3 objects to the client.
 *
 * URL pattern: /api/media/decks/{deckId}/{filename}
 *
 * This avoids CORS issues with MinIO and manages presigned URL expiry
 * transparently. Responses are cacheable for 1 hour.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
): Promise<NextResponse> {
  const { key: keySegments } = await params;

  if (!keySegments || keySegments.length === 0) {
    return NextResponse.json({ error: "Missing key" }, { status: 400 });
  }

  const objectKey = keySegments.join("/");

  try {
    const { body, contentType, contentLength } = await getMediaStream(objectKey);

    if (!body) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new NextResponse(body as ReadableStream, {
      status: 200,
      headers: {
        "Content-Type": contentType ?? "application/octet-stream",
        ...(contentLength != null
          ? { "Content-Length": String(contentLength) }
          : {}),
        "Cache-Control": "public, max-age=3600, immutable",
      },
    });
  } catch (err) {
    console.error("[media-proxy] Failed to fetch S3 object:", objectKey, err);
    return NextResponse.json(
      { error: "Failed to retrieve media" },
      { status: 500 }
    );
  }
}
