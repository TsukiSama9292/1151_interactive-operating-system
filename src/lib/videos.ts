// 教學影片資料查詢與 YouTube 嵌入 URL（純函式，不碰 DOM）。
import { videos } from "./data";
import type { Video } from "./types";

const byId = new Map(videos.videos.map((video) => [video.id, video]));

export function findVideo(id: string | undefined | null): Video | undefined {
  return id ? byId.get(id) : undefined;
}

// 以資料中的片段起訖秒數組出 YouTube 嵌入網址；不把影片 ID 或秒數硬編在元件裡。
export function videoEmbedUrl(video: Video): string {
  const params = new URLSearchParams({
    start: String(video.startSeconds),
    end: String(video.endSeconds),
    rel: "0",
  });
  return `https://www.youtube.com/embed/${encodeURIComponent(video.youtubeId)}?${params.toString()}`;
}
