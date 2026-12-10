import { useCallback, useEffect, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import {
  ScrollSmootherProvider,
  useScrollSmootherScrollTo,
} from "@/context/ScrollSmootherContext";
import VideoShowcase from "@/layout/new/segments/VideoShowcase";
import MacPreloader from "@/components/loader/MacPreloader";
import ScrollFloat from "@/components/animations/ScrollFloat";
import { ACT1_DURATION, ACT1_DURATIONS, SCRUB_POSTER_A, SCRUB_VIDEO_A } from "@/constants/video";
import showreel from "@/styles/components/new/VideoShowcase.module.css";
import styles from "@/styles/pages/new.module.css";

/* The desktop OS is the heaviest client-side module — loads lazily after
   first paint so the initial JS bundle stays small. */
const MacDesktop = dynamic(
  () => import("@/layout/new/segments/MacDesktop"),
  { ssr: false, loading: () => null },
);

/** The fold starts ~10% into chapter one (the first film) and completes by
    ~32% of it — the "Hi, I'm Aryan" text unfolds as the user scrolls that
    window of the pin. */
const FOLD_WINDOW_START = 0.05;
const FOLD_WINDOW_END = 0.55;

/** The video section's pin length — must match VideoShowcase's pinViewports. */
const PIN_VIEWPORTS = 20;

function Experience({ film }: { film: string }) {
  const [desktopOpen, setDesktopOpen] = useState(false);
  const open = useCallback(() => setDesktopOpen(true), []);
  const scrollTo = useScrollSmootherScrollTo();
  const close = useCallback(() => {
    setDesktopOpen(false);
    scrollTo(0, false);
  }, [scrollTo]);

  /* Viewport height — ScrollFloat's trigger positions are absolute content
     scroll px inside the pin, so they scale with the viewport. */
  const [vh, setVh] = useState(0);
  useEffect(() => {
    const measure = () => setVh(window.innerHeight);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  /** The greeting unfolds inside chapter one (the first film). Chapter one
      spans `ACT1_DURATIONS[0] / ACT1_DURATION` of the whole pin; the fold
      window (fractions of chapter one) maps onto absolute content scroll
      positions that ScrollFloat scrubs across. */
  const chapterSpan = ACT1_DURATIONS[0] / ACT1_DURATION;
  const scrollStart = vh > 0 ? chapterSpan * FOLD_WINDOW_START * PIN_VIEWPORTS * vh : null;
  const scrollEnd = vh > 0 ? chapterSpan * FOLD_WINDOW_END * PIN_VIEWPORTS * vh : null;

  return (
    <main className={styles.page}>
      {/* Everything that scrolls must live inside the smoother's wrapper.
          position: fixed elements (the desktop overlay) stay outside. */}
      <div id="smooth-wrapper">
        <div id="smooth-content">
          {/* THE FILM — one continued sequence. The greeting unfolds
              character by character while the user scrolls the fold window of
              chapter one, then leaves before chapter two. As the film ends on
              the finished desktop it zooms in, and at rock bottom the desktop
              boots immediately. */}
          <VideoShowcase
            video={film}
            poster={SCRUB_POSTER_A}
            durations={ACT1_DURATIONS}
            totalDuration={ACT1_DURATION}
            pinViewports={PIN_VIEWPORTS}
            showFullscreen
            onComplete={open}
            chapter0FadeOut={0.45}
          >
            <div
              data-chapter={0}
              className={`${showreel.block} ${showreel.ch1}`}
              style={
                {
                  "--fold-size": "clamp(1.875rem, 11vw, 120px)",
                  "--fold-weight": 800,
                  "--fold-color": "#f7f2e8",
                } as CSSProperties
              }
            >
              {scrollStart !== null && scrollEnd !== null && (
                <ScrollFloat
                  scrollStart={scrollStart}
                  scrollEnd={scrollEnd}
                  containerClassName={showreel.fold}
                >
                  Hi, I&apos;m Aryan
                </ScrollFloat>
              )}
            </div>
          </VideoShowcase>
        </div>
      </div>
      <MacDesktop open={desktopOpen} onClose={close} />
    </main>
  );
}

/**
 * The home page IS the machine: the film plays (greeting only, no other
 * text), the frozen last frame — the finished desktop — zooms in, and the
 * moment we hit the rock bottom of the film the desktop boots straight over
 * it.
 */
export default function Home() {
  const [film, setFilm] = useState<string | null>(null);
  const [loaderGone, setLoaderGone] = useState(false);

  useEffect(() => {
    if (!film) return;
    return () => URL.revokeObjectURL(film);
  }, [film]);

  useEffect(() => {
    document.body.style.overflow = loaderGone ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [loaderGone]);

  return (
    <>
      {film && (
        <ScrollSmootherProvider>
          <Experience film={film} />
        </ScrollSmootherProvider>
      )}
      {!loaderGone && (
        <MacPreloader
          src={SCRUB_VIDEO_A}
          onReady={setFilm}
          onGone={() => setLoaderGone(true)}
        />
      )}
    </>
  );
}
