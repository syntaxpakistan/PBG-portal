import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pakistan Biotechnology Gateway",
    short_name: "PBG",
    description:
      "Pakistan's national marketplace for biotech services — verified sequencing labs, bioinformatics providers and indigenous lab suppliers.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#0c1f33",
    icons: [
      { src: "/icon.png", sizes: "256x256", type: "image/png" },
      { src: "/push-icon.png", sizes: "192x192", type: "image/png" },
    ],
  };
}
