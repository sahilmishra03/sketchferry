export const SITE = {
  name: "Sketchferry",
  tagline: "Back up and move your Excalidraw+ scenes",
  description:
    "Free, open-source tool to back up your Excalidraw+ scenes as a ZIP and move them to another Excalidraw+ account. No login, nothing stored.",
  github: "https://github.com/sahilmishra03/sketchferry",
};

// Where the proxy server runs. Set NEXT_PUBLIC_API_URL on Vercel to your Render URL.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787").replace(/\/$/, "");
