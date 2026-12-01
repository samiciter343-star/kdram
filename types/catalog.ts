export type Language = "ru" | "kk";
export type Genre = "fam" | "rom" | "thr";

export interface Episode {
  id: string;
  number: number;
  durationSeconds: number | null;
  title: string;
  description: string;
}

export interface Series {
  id: string;
  slug: string;
  status: "draft" | "published";
  genre: Genre;
  coverUrl: string | null;
  title: string;
  description: string;
  episodes: Episode[];
}
