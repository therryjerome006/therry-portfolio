"use client";

import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, SUPABASE_FILE_LIMIT } from "../network/constants.ts";
import { hasExternalStore } from "../network/store-routing.ts";

export class VideoError extends Error {}

// Largest video: 60 MB when R2 or B2 is set up, 50 MB while everything goes to Supabase.
export function videoByteLimit() {
  return hasExternalStore() ? MAX_VIDEO_BYTES : Math.min(MAX_VIDEO_BYTES, SUPABASE_FILE_LIMIT);
}

// What the compressed file aims for: under both limits, with room for the MP4 header.
const targetBytes = Math.min(MAX_VIDEO_BYTES, SUPABASE_FILE_LIMIT) * 0.9;
const audioBitrate = 96_000;

function megabytes(bytes: number) {
  return `${Math.round(bytes / 1_048_576)} Mo`;
}

// Picks a bitrate that fits the whole video under the limit, then a size that suits it.
export function videoPlan(duration: number, width: number, height: number) {
  const total = (targetBytes * 8) / Math.max(duration, 1);
  const video = Math.max(250_000, Math.min(2_500_000, total - audioBitrate));
  const side = video >= 1_000_000 ? 1280 : video >= 600_000 ? 960 : 640;
  const scale = Math.min(1, side / Math.max(width, height, 1));
  const even = (value: number) => Math.max(2, Math.round((value * scale) / 2) * 2);
  return { bitrate: Math.round(video), width: even(width), height: even(height) };
}

// Turns any video the browser can read (iPhone MOV, Android MP4, WebM) into an MP4 under
// the size limit. Small MP4 files are sent as they are.
export async function prepareVideo(file: File, onProgress?: (percent: number) => void): Promise<File> {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    let duration: number;
    try {
      duration = await input.computeDuration();
    } catch {
      throw new VideoError("Cette vidéo n'a pas pu être lue. Essayez une vidéo MP4 ou MOV.");
    }
    if (duration > MAX_VIDEO_SECONDS + 0.5) throw new VideoError(`La vidéo dure plus de ${Math.round(MAX_VIDEO_SECONDS / 60)} minutes. Raccourcissez-la avant de l'envoyer.`);
    const limit = videoByteLimit();
    if (file.type === "video/mp4" && file.size <= limit) return file;

    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new VideoError("Ce fichier ne contient pas d'image vidéo.");
    const plan = videoPlan(duration, track.displayWidth, track.displayHeight);
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input,
      output,
      video: { codec: "avc", width: plan.width, height: plan.height, fit: "fill", quality: new Quality({ bitrate: plan.bitrate }), frameRate: 30, forceTranscode: true },
      audio: { codec: "aac", quality: new Quality({ bitrate: audioBitrate }), numberOfChannels: 2, sampleRate: 44_100 },
    });
    if (!conversion.isValid) {
      throw new VideoError(`Ce navigateur ne sait pas réduire cette vidéo. Ouvrez le site dans Chrome ou Safari à jour, ou envoyez une vidéo MP4 de moins de ${megabytes(limit)}.`);
    }
    conversion.onProgress = (progress) => onProgress?.(Math.round(progress * 100));
    await conversion.execute();
    const buffer = output.target.buffer;
    if (!buffer) throw new VideoError("La compression de la vidéo a échoué. Réessayez.");
    if (buffer.byteLength > limit) throw new VideoError(`Même compressée, la vidéo dépasse ${megabytes(limit)}. Raccourcissez-la.`);
    return new File([buffer], `${file.name.replace(/\.[^.]+$/, "") || "video"}.mp4`, { type: "video/mp4" });
  } catch (error) {
    if (error instanceof VideoError) throw error;
    throw new VideoError("La compression de la vidéo a échoué. Essayez dans Chrome ou Safari à jour, ou avec une vidéo plus courte.");
  } finally {
    input.dispose();
  }
}
