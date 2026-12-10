"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/styles/components/loader/MacPreloader.module.css";

interface MacPreloaderProps {
  src: string;
  onReady: (url: string) => void;
  onGone: () => void;
}

/**
 * The film is 20 MB of all-intra H.264. It is fetched once as a Blob before
 * the scroll experience starts, so every scrub seek hits local memory instead
 * of the network. The sheet stays up until the fetch finishes, then lifts on
 * a short fade while the first frame is already decoded.
 */
export default function MacPreloader({ src, onReady, onGone }: MacPreloaderProps) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const readyRef = useRef(onReady);
  const goneRef = useRef(onGone);
  readyRef.current = onReady;
  goneRef.current = onGone;

  useEffect(() => {
    const xhr = new XMLHttpRequest();
    let exitTimer = 0;
    let goneTimer = 0;

    const finish = (blobUrl: string) => {
      readyRef.current(blobUrl);
      setProgress(100);
      setLeaving(true);
      exitTimer = window.setTimeout(() => {
        goneTimer = window.setTimeout(() => goneRef.current(), 120);
      }, 750);
    };

    xhr.open("GET", src);
    xhr.responseType = "blob";
    xhr.onprogress = (event) => {
      if (!event.lengthComputable || event.total === 0) return;
      setProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        setFailed(true);
        return;
      }
      finish(URL.createObjectURL(xhr.response as Blob));
    };
    xhr.onerror = () => setFailed(true);
    xhr.send();

    return () => {
      xhr.abort();
      window.clearTimeout(exitTimer);
      window.clearTimeout(goneTimer);
    };
  }, [src]);

  return (
    <div
      className={`${styles.sheet} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-live="polite"
      aria-label={failed ? "The film could not load" : `Loading Aryan's Mac, ${progress} percent`}
    >
      <div className={styles.grain} aria-hidden />
      <div className={styles.top}>
        <p className={styles.eyebrow}>Aryan Batra</p>
        <p className={styles.mark}>
          Loading <span>Aryan&apos;s Mac</span>
        </p>
      </div>

      <div className={styles.bottom}>
        <div className={styles.rule} aria-hidden>
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <div className={styles.meta}>
          <p className={styles.note}>
            {failed ? "The film did not load. Reload the page." : "Preparing the film and desktop"}
          </p>
          <p className={styles.percent}>{String(progress).padStart(2, "0")}</p>
        </div>
      </div>
    </div>
  );
}
