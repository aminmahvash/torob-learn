
import { ImageResponse } from "next/og";
import { BrandGlyph } from "@/components/brand";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center", background: "#4338CA",
      width: "100%", height: "100%", borderRadius: 14,
    }}>
      <BrandGlyph size={44} color="#fff" />
    </div>,
    size,
  );
}
