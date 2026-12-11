import dynamic from "next/dynamic";

/* The desktop OS is the heaviest client-side module — loads lazily after
   first paint so the initial JS bundle stays small. */
const MacDesktop = dynamic(
  () => import("@/layout/new/segments/MacDesktop"),
  { ssr: false, loading: () => null },
);

/**
 * The home page is the machine. No film, no preloader: the Mac boots
 * straight away. The showreel lives in Finder as an on-demand Easter egg.
 */
export default function Home() {
  return <MacDesktop open onClose={() => undefined} />;
}
