import { ImageResponse } from "next/og";

export const alt = "Pakistan Biotechnology Gateway — verified sequencing, bioinformatics and biotech supply marketplace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #0c1f33 0%, #16344f 55%, #0f2a44 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 999,
              background: "#e8b93c",
            }}
          />
          <div style={{ color: "#e8b93c", fontSize: 26, letterSpacing: 4, textTransform: "uppercase", fontWeight: 600 }}>
            Pakistan Biotechnology Gateway
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ color: "white", fontSize: 64, fontWeight: 600, lineHeight: 1.12, maxWidth: 900 }}>
            Verified sequencing, bioinformatics & supply marketplace
          </div>
          <div style={{ color: "#a8c2d8", fontSize: 30, maxWidth: 880 }}>
            RFQs, sealed quotes and escrow-protected projects, connecting Pakistan&apos;s research community with verified labs & suppliers.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ color: "#7f9db5", fontSize: 24 }}>biotechnologygateway.com</div>
          <div style={{ color: "#7f9db5", fontSize: 22 }}>A Syntax of Life project</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
