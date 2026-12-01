
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST() {
  try {
    const series = await prisma.series.create({
      data: {
        slug: "test-drama",
        status: "published",
        genre: "rom",
        coverUrl: null,

        titleRu: "Любовь с первого взгляда",
        titleKk: "Бір көргеннен ғашық болу",
        descriptionRu: "Тестовый сериал для проверки API.",
        descriptionKk: "API тексеруге арналған тест сериалы.",

        episodes: {
          create: [
            {
              number: 1,
              status: "ready",
              videoAssetId: "test-video-001",
              durationSeconds: 90,
              titleRu: "Первая встреча",
              titleKk: "Алғашқы кездесу",
              descriptionRu: "Герои встречаются впервые.",
              descriptionKk: "Кейіпкерлер алғаш рет кездеседі.",
            },
            {
              number: 2,
              status: "ready",
              videoAssetId: "test-video-002",
              durationSeconds: 95,
              titleRu: "Неожиданный поворот",
              titleKk: "Күтпеген бұрылыс",
              descriptionRu: "История продолжается.",
              descriptionKk: "Оқиға жалғасады.",
            },
          ],
        },
      },
    });

    return NextResponse.json({
      success: true,
      seriesId: series.id,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось добавить тестовые данные" },
      { status: 500 },
    );
  }
}
