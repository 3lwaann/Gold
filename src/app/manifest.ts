import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gold Research Observatory",
    short_name: "Gold",
    description: "Live gold prices, your own gold and the market in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#eef1ed",
    theme_color: "#16392e",
  };
}
