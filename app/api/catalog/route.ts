
import prisma from "@/lib/prisma";

type Language = "ru" | "kk";

export async function GET(request: Request) {
  const url = new URL(request.url);

  const requestedLanguage = url.searchParams.get("lang");
  const requestedGenre = url.searchParams.get("genre");

  if (
    requestedLanguage !== null &&
    requestedLanguage !== "ru" &&
    requestedLanguage !== "kk"
  ) {
    return Response.json(
      { error: "Неизвестный язык" },
      { status: 400 },
    );
  }

  const language: Language = requestedLanguage ?? "ru";

  const allowedGenres = ["fam", "rom", "thr"];

  if (
    requestedGenre !== null &&
    !allowedGenres.includes(requestedGenre)
  ) {
    return Response.json(
      { error: "Неизвестный жанр" },
      { status: 400 },
    );
  }

  try {
    const seriesList = await prisma.series.findMany({
      where: {
        status: "published",
        ...(requestedGenre
          ? { genre: requestedGenre }
          : {}),
      },

      include: {
        episodes: {
          where: {
            status: "ready",
          },
          orderBy: {
            number: "asc",
          },
        },
      },
    });

    const localizedSeries = seriesList.map((series) => ({
      id: series.id,
      slug: series.slug,
      status: series.status,
      genre: series.genre,
      coverUrl: series.coverUrl,

      title:
        language === "ru"
          ? series.titleRu
          : series.titleKk,

      description:
        language === "ru"
          ? series.descriptionRu
          : series.descriptionKk,

      episodes: series.episodes.map((episode) => ({
        id: episode.id,
        number: episode.number,
        durationSeconds: episode.durationSeconds,

        title:
          language === "ru"
            ? episode.titleRu
            : episode.titleKk,

        description:
          language === "ru"
            ? episode.descriptionRu
            : episode.descriptionKk,
      })),
    }));

    return Response.json(localizedSeries);

  } catch (error) {
    console.error("Catalog API error:", error);

    return Response.json(
      { error: "Ошибка получения каталога" },
      { status: 500 },
    );
  }
}
