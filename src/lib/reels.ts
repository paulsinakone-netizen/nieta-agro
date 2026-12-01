import { supabase } from "@/integrations/supabase/client";

export type ReelRow = {
  id: string;
  user_id: string;
  storage_path: string;
  thumbnail_path: string | null;
  description: string | null;
  region: string | null;
  created_at: string;
};

export type ReelFeedItem = ReelRow & {
  vendorName: string;
  videoUrl: string;
  thumbnailUrl: string | null;
};

const SIGNED_TTL = 60 * 60 * 24 * 7;

async function signed(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("reels").createSignedUrl(path, SIGNED_TTL);
  if (error) return null;
  return data?.signedUrl ?? null;
}

export async function fetchReelsFeed(limit = 40): Promise<ReelFeedItem[]> {
  const { data: rows, error } = await supabase
    .from("reels")
    .select("id, user_id, storage_path, thumbnail_path, description, region, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !rows?.length) return [];

  return hydrateReelRows(rows as ReelRow[]);
}

/** Réels publiés par un utilisateur (grille profil). */
export async function fetchMyReels(userId: string, limit = 24): Promise<ReelFeedItem[]> {
  if (!userId) return [];
  const { data: rows, error } = await supabase
    .from("reels")
    .select("id, user_id, storage_path, thumbnail_path, description, region, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !rows?.length) return [];

  return hydrateReelRows(rows as ReelRow[]);
}

async function hydrateReelRows(rows: ReelRow[]): Promise<ReelFeedItem[]> {
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, nom, prenom")
    .in("id", userIds);

  const nameById = new Map<string, string>();
  for (const p of profiles ?? []) {
    const label = [p.prenom, p.nom].filter(Boolean).join(" ").trim() || p.nom || "Vendeur";
    nameById.set(p.id, label);
  }

  const feed: ReelFeedItem[] = [];
  for (const row of rows) {
    const videoUrl = await signed(row.storage_path);
    if (!videoUrl) continue;
    const thumbnailUrl = row.thumbnail_path ? await signed(row.thumbnail_path) : null;
    feed.push({
      ...row,
      vendorName: nameById.get(row.user_id) ?? "Vendeur",
      videoUrl,
      thumbnailUrl,
    });
  }
  return feed;
}

export async function publishReel(params: {
  userId: string;
  video: Blob;
  thumbnail: Blob;
  description: string;
  region: string;
}): Promise<string | null> {
  const stamp = Date.now();
  const videoPath = `${params.userId}/reels/reel-${stamp}.webm`;
  const thumbPath = `${params.userId}/reels/reel-${stamp}-thumb.jpg`;

  const { error: vErr } = await supabase.storage.from("reels").upload(videoPath, params.video, {
    contentType: params.video.type || "video/webm",
    upsert: false,
  });
  if (vErr) throw vErr;

  const { error: tErr } = await supabase.storage.from("reels").upload(thumbPath, params.thumbnail, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (tErr) throw tErr;

  const { data, error } = await supabase
    .from("reels")
    .insert({
      user_id: params.userId,
      storage_path: videoPath,
      thumbnail_path: thumbPath,
      description: params.description.slice(0, 280),
      region: params.region,
    })
    .select("id")
    .single();

  if (error) throw error;
  return (data as { id?: string } | null)?.id ?? null;
}
