"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { messages } from "@/data/messages";
import type { Language, Series } from "@/types/catalog";
import styles from "./series-detail.module.css";

const genreBackgrounds: Record<Series["genre"], string> = {
  fam: "linear-gradient(145deg, #e8a0b8, #7a3b6e)",
  rom: "linear-gradient(145deg, #9db8f0, #3b4f9c)",
  thr: "linear-gradient(145deg, #8fa3b5, #1d2433)",
};

const labels = {
  ru: {
    back: "К каталогу",
    watch: "Начать смотреть",
    episodes: "Серии",
    loading: "Загружаем сериал…",
    error: "Не удалось загрузить сериал.",
    notFound: "Сериал не найден.",
    empty: "Готовых серий пока нет.",
    episode: "Серия",
    minutes: "мин",
    seconds: "сек",
  },
  kk: {
    back: "Каталогқа қайту",
    watch: "Көруді бастау",
    episodes: "Сериялар",
    loading: "Сериал жүктелуде…",
    error: "Сериалды жүктеу мүмкін болмады.",
    notFound: "Сериал табылмады.",
    empty: "Әзірге дайын серия жоқ.",
    episode: "Серия",
    minutes: "мин",
    seconds: "сек",
  },
} satisfies Record<Language, Record<string, string>>;

function formatDuration(seconds: number | null, language: Language) {
  if (!seconds || seconds < 1) return null;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  const text = labels[language];
  if (minutes === 0) return `${remainingSeconds} ${text.seconds}`;
  if (remainingSeconds === 0) return `${minutes} ${text.minutes}`;
  return `${minutes} ${text.minutes} ${remainingSeconds} ${text.seconds}`;
}

export default function SeriesDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;
  const [language, setLanguage] = useState<Language>("ru");
  const [series, setSeries] = useState<Series | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const copy = labels[language];
  const text = messages[language];

  useEffect(() => {
    const requestedLanguage = new URLSearchParams(window.location.search).get("lang");
    if (requestedLanguage === "ru" || requestedLanguage === "kk") {
      setLanguage(requestedLanguage);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSeries() {
      setLoading(true);
      setError(false);
      setSeries(null);

      try {
        // Use the existing catalog API until GET /api/series/{slug} is available.
        const response = await fetch(`/api/catalog?lang=${language}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);

        const catalog: Series[] = await response.json();
        setSeries(catalog.find((item) => item.slug === slug) ?? null);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSeries();
    return () => controller.abort();
  }, [language, slug]);

  function startWatching(episodeNumber = 1) {
    router.push(
      `/?play=${encodeURIComponent(slug)}&episode=${episodeNumber}&lang=${language}`,
    );
  }

  const totalDuration = series?.episodes.reduce(
    (total, episode) => total + (episode.durationSeconds ?? 0),
    0,
  );

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.backButton}
            onClick={() => router.push(`/?lang=${language}`)}
          >
            <span aria-hidden="true">←</span>
            {copy.back}
          </button>
          <div className={styles.language} role="group" aria-label="Language">
            <button type="button" aria-pressed={language === "ru"} onClick={() => setLanguage("ru")}>РУ</button>
            <button type="button" aria-pressed={language === "kk"} onClick={() => setLanguage("kk")}>ҚАЗ</button>
          </div>
        </header>

        {loading && <p className={styles.message} role="status">{copy.loading}</p>}
        {error && <p className={styles.message} role="alert">{copy.error}</p>}
        {!loading && !error && !series && <p className={styles.message}>{copy.notFound}</p>}

        {!loading && !error && series && (
          <>
            <section className={styles.hero} aria-labelledby="series-title">
              <div
                className={styles.poster}
                style={{ background: genreBackgrounds[series.genre] }}
                aria-label={series.title}
              >
                {series.coverUrl && (
                  <img className={styles.posterImage} src={series.coverUrl} alt="" />
                )}
                <div className={styles.posterShade} />
                <span className={styles.posterTitle}>{series.title}</span>
              </div>

              <div className={styles.details}>
                <span className={styles.genre}>{text[series.genre]}</span>
                <h1 className={styles.title} id="series-title">{series.title}</h1>
                <p className={styles.description}>{series.description}</p>
                <div className={styles.meta}>
                  <span>{text.eps.replace("{n}", String(series.episodes.length))}</span>
                  {totalDuration ? <span>{formatDuration(totalDuration, language)}</span> : null}
                </div>
                <button
                  type="button"
                  className={styles.watchButton}
                  disabled={series.episodes.length === 0}
                  onClick={() => startWatching(series.episodes[0]?.number ?? 1)}
                >
                  {copy.watch}
                </button>
              </div>
            </section>

            <section className={styles.episodeSection} aria-labelledby="episodes-title">
              <h2 className={styles.sectionTitle} id="episodes-title">{copy.episodes}</h2>
              {series.episodes.length === 0 ? (
                <p className={styles.message}>{copy.empty}</p>
              ) : (
                <div className={styles.episodeList}>
                  {series.episodes.map((episode) => (
                    <button
                      type="button"
                      className={styles.episode}
                      key={episode.id}
                      onClick={() => startWatching(episode.number)}
                      aria-label={`${copy.episode} ${episode.number}: ${episode.title}`}
                    >
                      <span className={styles.episodeNumber}>{String(episode.number).padStart(2, "0")}</span>
                      <span className={styles.episodeText}>
                        <span className={styles.episodeTitle}>
                          {episode.title || `${copy.episode} ${episode.number}`}
                        </span>
                        {episode.description && (
                          <span className={styles.episodeDescription}>{episode.description}</span>
                        )}
                        {formatDuration(episode.durationSeconds, language) && (
                          <span className={styles.episodeDuration}>
                            {formatDuration(episode.durationSeconds, language)}
                          </span>
                        )}
                      </span>
                      <span className={styles.playIcon} aria-hidden="true">▶</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
