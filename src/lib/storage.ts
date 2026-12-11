import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toPlayableCloudinaryVideoUrl } from "@/lib/cloudinary";
import { createB2DownloadUrl, uploadToB2 } from "@/lib/b2";
import { getPublicVideoPlaybackUrl } from "@/lib/video-playback.functions";

const cache = new Map<string, { url: string; expires: number }>();
const inflight = new Map<string, Promise<string | null>>();
const b2Inflight = new Map<string, Promise<string | null>>();

const TTL = 60 * 60;
const IMMUTABLE_CACHE_CONTROL = "31536000";
const STORAGE_PROVIDER = String(import.meta.env.VITE_STORAGE_PROVIDER ?? "supabase").toLowerCase();

async function getB2Url(fullPath: string, key: string): Promise<string | null> {
  const hit = cache.get(fullPath);
  if (hit && hit.expires > Date.now()) return hit.url;
  const existing = b2Inflight.get(fullPath);
  if (existing) return existing;

  const promise = createB2DownloadUrl(key, undefined, TTL)
    .then(({ url }) => {
      cache.set(fullPath, { url, expires: Date.now() + (TTL - 60) * 1000 });
      return url;
    })
    .catch(() => {
      return null;
    })
    .finally(() => b2Inflight.delete(fullPath));
  b2Inflight.set(fullPath, promise);
  return promise;
}

async function getLegacyB2Url(fullPath: string): Promise<string | null> {
  try {
    const { data: metadata } = await (supabase as any)
      .from("videos")
      .select("video_storage_provider,video_storage_key,video_path")
      .eq("video_path", fullPath)
      .maybeSingle();

    if (metadata?.video_storage_provider === "backblaze" && metadata.video_storage_key) {
      return await getB2Url(fullPath, String(metadata.video_storage_key));
    }
  } catch {
    // Keep unavailable metadata from blocking the ordinary storage fallback.
  }
  return null;
}

/**
 * Resolve a stored media path without forcing callers to know which storage
 * provider owns it. Paths may be "bucket/path", "b2/path", or HTTPS URLs.
 *
 * Videos are currently written to B2, while older rows may still contain the
 * historical Supabase "videos/..." path. If that legacy object no longer
 * exists in Supabase because it was migrated, consult the video's storage
 * metadata and transparently resolve the B2 key instead.
 */
export async function getSignedUrl(fullPath?: string | null): Promise<string | null> {
  if (!fullPath) return null;
  if (/^https?:\/\//i.test(fullPath)) {
    return /\/video\/upload\//i.test(fullPath) ? toPlayableCloudinaryVideoUrl(fullPath) : fullPath;
  }

  const slash = fullPath.indexOf("/");
  if (slash < 0) return null;
  const bucket = fullPath.slice(0, slash);
  const key = fullPath.slice(slash + 1);

  if (bucket === "b2") return getB2Url(fullPath, key);

  if (bucket === "media") {
    const { data } = supabase.storage.from("media").getPublicUrl(key);
    return data.publicUrl || null;
  }

  const hit = cache.get(fullPath);
  if (hit && hit.expires > Date.now()) return hit.url;
  const existing = inflight.get(fullPath);
  if (existing) return existing;

  const promise = (async () => {
    if (bucket === "videos") {
      try {
        const { url } = await getPublicVideoPlaybackUrl({ data: { videoPath: fullPath } });
        if (url) return url;
      } catch {
        // Owners can still sign their own private files through Storage RLS.
      }
    }

    try {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(key, TTL);
      const url = data?.signedUrl ?? null;
      if (url) return url;
      void error;
    } catch {
      // Fall through to the legacy-provider lookup when available.
    }

    return bucket === "videos" ? getLegacyB2Url(fullPath) : null;
  })()
    .then((url) => {
      if (url) cache.set(fullPath, { url, expires: Date.now() + (TTL - 60) * 1000 });
      return url;
    })
    .finally(() => inflight.delete(fullPath));

  inflight.set(fullPath, promise);
  return promise;
}

export function useSignedUrl(fullPath?: string | null) {
  const [url, setUrl] = useState<string | null>(() => {
    if (!fullPath) return null;
    if (/^https?:\/\//i.test(fullPath)) return /\/video\/upload\//i.test(fullPath) ? toPlayableCloudinaryVideoUrl(fullPath) : fullPath;
    if (fullPath.startsWith("media/")) {
      const key = fullPath.slice("media/".length);
      return supabase.storage.from("media").getPublicUrl(key).data.publicUrl || null;
    }
    const hit = cache.get(fullPath);
    return hit && hit.expires > Date.now() ? hit.url : null;
  });

  useEffect(() => {
    let active = true;
    if (!fullPath) {
      setUrl(null);
      return;
    }
    getSignedUrl(fullPath).then((u) => {
      if (active) setUrl(u);
    });
    return () => {
      active = false;
    };
  }, [fullPath]);

  return url;
}

export async function uploadFile(
  bucket: "videos" | "media",
  userId: string,
  file: File,
  prefix = "",
): Promise<string> {
  const ext = file.name.split(".").pop() ?? "bin";

  // Videos are now stored in B2. Existing Supabase Storage videos remain
  // readable through the compatibility branch in getSignedUrl().
  if (bucket === "videos") {
    const key = `videos/${userId}/${prefix}${crypto.randomUUID()}.${ext}`;
    await uploadToB2(key, file);
    return `b2/${key}`;
  }

  const key = `${userId}/${prefix}${crypto.randomUUID()}.${ext}`;

  if (STORAGE_PROVIDER === "b2") {
    throw new Error("B2 storage provider is only supported for video uploads");
  }

  const { error } = await supabase.storage.from(bucket).upload(key, file, {
    cacheControl: IMMUTABLE_CACHE_CONTROL,
    upsert: false,
  });
  if (error) throw error;
  return `${bucket}/${key}`;
}
