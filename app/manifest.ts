import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Saarthi",
    short_name: "Saarthi",
    description: "Find welfare schemes you may qualify for. Independent guidance platform, not a government portal.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFFCF8",
    theme_color: "#C94A08",
    lang: "en-IN",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
