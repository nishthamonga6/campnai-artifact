import Script from "next/script";
import { MARKUP } from "./markup";

// The board's markup is kept as the original HTML so the page matches the artifact exactly.
// public/board.js wires it up (same logic as the artifact, with MongoDB instead of Claude storage).
export default function Page() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: MARKUP }} />
      <Script src="/board.js" strategy="afterInteractive" />
    </>
  );
}
