
import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center", background: "#4338CA",
      width: "100%", height: "100%", borderRadius: 16,
    }}>
      <svg width="39" height="39" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 7v14M3 4.5h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v14h-5a4 4 0 0 0-4 3 4 4 0 0 0-4-3H3z" />
      </svg>
    </div>,
    size,
  );
}
