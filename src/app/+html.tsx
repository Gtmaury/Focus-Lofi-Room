import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import { type PropsWithChildren } from "react";

const TITLE = "Focus Lofi Room — 16-bit pixel focus timer";
const DESCRIPTION =
  "A free 16-bit pixel-art lofi focus room with a drift-free Pomodoro timer, ambient sound mixer, and local daily tasks. No login required.";

export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:image" content="/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:creator" content="@Grmauan" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <meta name="twitter:image" content="/og-image.png" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root { height: 100%; overflow-x: hidden; background: #06070A; }
              @media (prefers-reduced-motion: reduce) { [data-testid="crt-intro"] { display: none !important; } }
              * { scrollbar-width: thin; scrollbar-color: rgba(216, 168, 108, 0.38) rgba(27, 19, 14, 0.35); }
              *::-webkit-scrollbar { width: 8px; height: 8px; }
              *::-webkit-scrollbar-track { background: rgba(27, 19, 14, 0.35); }
              *::-webkit-scrollbar-thumb { background: rgba(216, 168, 108, 0.38); border-radius: 8px; }
              *::-webkit-scrollbar-thumb:hover { background: rgba(232, 168, 78, 0.65); }
              *::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
            `,
          }}
        />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
