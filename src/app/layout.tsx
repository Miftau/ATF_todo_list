import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/figtree";
import "@fontsource-variable/caveat";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "PROGRESS Flow — Human-First, AI-Optional Task Workspace",
  description:
    "An editorial, mobile-friendly task journal powered by Neon Lakebase Postgres, Neon Auth, and optional Groq GPT-OSS 120B intelligence.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF5EC" },
    { media: "(prefers-color-scheme: dark)", color: "#17110D" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('atf-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="font-sans-stack"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-svh antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-primary)]">
        {children}
      </body>
    </html>
  );
}
