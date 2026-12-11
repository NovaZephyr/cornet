import { createServerFn } from "@tanstack/react-start";

import { getPublicVideoObjectKey } from "./public-video-path";

const SIGNED_URL_TTL_SECONDS = 60 * 60;

export const getPublicVideoPlaybackUrl = createServerFn({ method: "POST" })
  .inputValidator((input: { videoPath: string }) => {
    if (
      !input ||
      typeof input.videoPath !== "string" ||
      input.videoPath.length > 1024 ||
      !input.videoPath.startsWith("videos/")
    ) {
      throw new Error("Ruta de vídeo no válida");
    }
    return { videoPath: input.videoPath };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: video, error: lookupError } = await supabaseAdmin
      .from("videos")
      .select("user_id, video_path")
      .eq("video_path", data.videoPath)
      .eq("visibility", "public")
      .maybeSingle();

    if (lookupError) {
      console.error("[Video playback] Public video lookup failed", lookupError);
      throw new Error("No se pudo validar el vídeo.");
    }
    if (!video || video.video_path !== data.videoPath) return { url: null };

    const objectKey = getPublicVideoObjectKey(video.video_path, video.user_id);
    if (!objectKey) return { url: null };

    const { data: signedFile, error: signingError } = await supabaseAdmin.storage
      .from("videos")
      .createSignedUrl(objectKey, SIGNED_URL_TTL_SECONDS);

    if (signingError || !signedFile?.signedUrl) {
      console.error("[Video playback] Public file signing failed", signingError);
      return { url: null };
    }

    return { url: signedFile.signedUrl };
  });