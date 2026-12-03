import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ASSET_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const DEMO_ASSET_IDS = new Set(["test-video-001", "test-video-002"]);
const DEFAULT_TOKEN_TTL_SECONDS = 15 * 60;
const MAX_TOKEN_TTL_SECONDS = 24 * 60 * 60;

type CloudflareTokenResponse = {
  success?: boolean;
  result?: { token?: string };
};

function unavailable() {
  return NextResponse.json(
    { error: "Episode not found or unavailable" },
    { status: 404 },
  );
}

function providerNotConfigured() {
  return NextResponse.json(
    { error: "Playback provider is not configured" },
    { status: 503 },
  );
}

function getTokenTtlSeconds() {
  const configuredTtl = process.env.CLOUDFLARE_STREAM_TOKEN_TTL_SECONDS;
  if (!configuredTtl) return DEFAULT_TOKEN_TTL_SECONDS;

  const ttl = Number(configuredTtl);
  if (!Number.isInteger(ttl) || ttl < 60 || ttl > MAX_TOKEN_TTL_SECONDS) {
    return null;
  }
  return ttl;
}

async function getPlaybackDetails(videoAssetId: string) {
  // The seeded prototype episodes point to one local sample video.
  if (DEMO_ASSET_IDS.has(videoAssetId)) {
    return { playbackUrl: "/videos/flower-sample.mp4", expiresAt: null };
  }

  const customerCode = process.env.CLOUDFLARE_STREAM_CUSTOMER_CODE;
  if (!customerCode || !/^[a-zA-Z0-9]+$/.test(customerCode)) {
    return null;
  }

  const requireSignedUrls = process.env.CLOUDFLARE_STREAM_REQUIRE_SIGNED_URLS === "true";
  if (!requireSignedUrls) {
    return {
      playbackUrl: `https://customer-${customerCode}.cloudflarestream.com/${encodeURIComponent(videoAssetId)}/manifest/video.m3u8`,
      expiresAt: null,
    };
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_STREAM_API_TOKEN;
  if (!accountId || !/^[a-f0-9]{32}$/i.test(accountId) || !apiToken) {
    return null;
  }

  const ttlSeconds = getTokenTtlSeconds();
  if (ttlSeconds === null) {
    return null;
  }

  const expiresAtEpoch = Math.floor(Date.now() / 1000) + ttlSeconds;
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${encodeURIComponent(videoAssetId)}/token`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ exp: expiresAtEpoch }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    },
  );

  const payload = (await response.json().catch(() => null)) as CloudflareTokenResponse | null;
  const token = payload?.result?.token;
  if (!response.ok || !payload?.success || typeof token !== "string" || token.length === 0) {
    // Never log the provider response, because it may contain sensitive details.
    console.error("Cloudflare Stream token request failed", response.status);
    throw new Error("Playback provider request failed");
  }

  return {
    playbackUrl: `https://customer-${customerCode}.cloudflarestream.com/${token}/manifest/video.m3u8`,
    expiresAt: new Date(expiresAtEpoch * 1000).toISOString(),
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "episodeId is required" }, { status: 400 });
  }

  const episodeId = (body as { episodeId?: unknown }).episodeId;
  if (typeof episodeId !== "string" || !UUID_PATTERN.test(episodeId)) {
    return NextResponse.json({ error: "A valid episodeId is required" }, { status: 400 });
  }

  try {
    const episode = await prisma.episode.findFirst({
      where: {
        id: episodeId,
        status: "ready",
        videoAssetId: { not: null },
        series: { status: "published" },
      },
      select: { videoAssetId: true },
    });

    if (!episode?.videoAssetId || !ASSET_ID_PATTERN.test(episode.videoAssetId)) {
      return unavailable();
    }

    const playback = await getPlaybackDetails(episode.videoAssetId);
    if (!playback) return providerNotConfigured();

    return NextResponse.json(playback, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Playback URL generation failed");
    return NextResponse.json(
      { error: "Unable to create playback URL" },
      { status: 502 },
    );
  }
}