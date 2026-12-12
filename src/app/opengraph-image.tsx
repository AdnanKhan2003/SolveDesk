import { ImageResponse } from "next/og";

export const alt = "SolveDesk — PYQ & Revision Workspace";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#fafafa",
          color: "#09090b",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(24,24,27,0.09) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      >
        {/* Top Bar: Brand Lockup */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "12px",
                backgroundColor: "#ffffff",
                border: "1px solid #e4e4e7",
                boxShadow: "0 2px 8px rgba(9, 9, 11, 0.05)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="30" height="30" viewBox="0 0 100 100" fill="none">
                <defs>
                  <linearGradient
                    id="ogWarm"
                    x1="20"
                    y1="15"
                    x2="80"
                    y2="85"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="60%" stopColor="#EF4444" />
                    <stop offset="100%" stopColor="#8B5CF6" />
                  </linearGradient>
                  <linearGradient
                    id="ogCool"
                    x1="80"
                    y1="15"
                    x2="20"
                    y2="85"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#3B82F6" />
                  </linearGradient>
                </defs>
                <path
                  d="M32 38C26 28 34 16 48 16H66C76 16 84 24 82 34C80 44 70 52 58 54L40 48L32 38Z"
                  fill="url(#ogWarm)"
                />
                <path
                  d="M68 62C74 72 66 84 52 84H34C24 84 16 76 18 66C20 56 30 48 42 46L60 52L68 62Z"
                  fill="url(#ogCool)"
                />
                <path
                  d="M40 48L60 52L48 58L32 54L40 48Z"
                  fill="#FFFFFF"
                  fillOpacity="0.35"
                />
              </svg>
            </div>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: "#09090b",
              }}
            >
              SolveDesk
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "6px 14px",
              borderRadius: "9999px",
              border: "1px solid #e4e4e7",
              backgroundColor: "#ffffff",
              fontSize: "14px",
              color: "#52525b",
              fontWeight: 500,
            }}
          >
            PYQ &amp; Revision Workspace
          </div>
        </div>

        {/* Main Split Content */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "48px",
            width: "100%",
          }}
        >
          {/* Left: Editorial Copy */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              maxWidth: "560px",
            }}
          >
            <div
              style={{
                fontSize: "52px",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.03em",
                color: "#09090b",
              }}
            >
              Papers, formulas, and notes in one desk.
            </div>
            <div
              style={{
                fontSize: "20px",
                lineHeight: 1.45,
                color: "#52525b",
                fontWeight: 400,
              }}
            >
              Organize courses and subjects, snip PDF questions, write LaTeX
              solutions, and export last-minute revision sheets.
            </div>
          </div>

          {/* Right: Minimal Light-Mode Dual-Pane Workspace Preview */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "430px",
              height: "310px",
              borderRadius: "14px",
              border: "1px solid #e4e4e7",
              backgroundColor: "#ffffff",
              boxShadow: "0 14px 34px rgba(9, 9, 11, 0.06)",
              overflow: "hidden",
            }}
          >
            {/* Window Top Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 16px",
                borderBottom: "1px solid #e4e4e7",
                backgroundColor: "#f4f4f5",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "13px", fontWeight: 600, color: "#09090b" }}>
                  GATE CSE 2024
                </span>
                <span style={{ fontSize: "12px", color: "#71717a" }}>
                  / Q14 · Page 3
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "3px 10px",
                  borderRadius: "9999px",
                  backgroundColor: "rgba(16, 185, 129, 0.12)",
                  border: "1px solid rgba(16, 185, 129, 0.28)",
                  color: "#047857",
                  fontSize: "11px",
                  fontWeight: 600,
                }}
              >
                Solved
              </div>
            </div>

            {/* Dual-Pane Body */}
            <div style={{ display: "flex", flex: 1, width: "100%" }}>
              {/* Left PDF Snip Pane */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  width: "48%",
                  padding: "16px",
                  borderRight: "1px solid #e4e4e7",
                  backgroundColor: "#fafafa",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div
                    style={{
                      width: "56px",
                      height: "8px",
                      borderRadius: "4px",
                      backgroundColor: "#d4d4d8",
                    }}
                  />
                  <div
                    style={{
                      width: "100%",
                      height: "8px",
                      borderRadius: "4px",
                      backgroundColor: "#e4e4e7",
                    }}
                  />
                  <div
                    style={{
                      width: "82%",
                      height: "8px",
                      borderRadius: "4px",
                      backgroundColor: "#e4e4e7",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: "92px",
                    borderRadius: "8px",
                    border: "1px dashed #a1a1aa",
                    backgroundColor: "#ffffff",
                    color: "#52525b",
                    fontSize: "12px",
                    fontWeight: 500,
                  }}
                >
                  PDF Question Snip
                </div>
                <div
                  style={{
                    width: "65%",
                    height: "8px",
                    borderRadius: "4px",
                    backgroundColor: "#e4e4e7",
                  }}
                />
              </div>

              {/* Right Notes & Formula Pane */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  width: "52%",
                  padding: "16px",
                  backgroundColor: "#ffffff",
                }}
              >
                <div style={{ display: "flex", gap: "8px" }}>
                  <div
                    style={{
                      padding: "4px 9px",
                      borderRadius: "6px",
                      backgroundColor: "#09090b",
                      color: "#fafafa",
                      fontSize: "11px",
                      fontWeight: 600,
                    }}
                  >
                    Notes
                  </div>
                  <div
                    style={{
                      padding: "4px 9px",
                      borderRadius: "6px",
                      color: "#71717a",
                      fontSize: "11px",
                      fontWeight: 500,
                    }}
                  >
                    LMR
                  </div>
                  <div
                    style={{
                      padding: "4px 9px",
                      borderRadius: "6px",
                      color: "#71717a",
                      fontSize: "11px",
                      fontWeight: 500,
                    }}
                  >
                    Formulas
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "7px",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e4e4e7",
                    backgroundColor: "#fafafa",
                  }}
                >
                  <span style={{ fontSize: "11px", color: "#52525b" }}>
                    Effective Access Time
                  </span>
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#09090b",
                      fontFamily: "monospace",
                    }}
                  >
                    EAT = h(c+m) + (1-h)(c+2m)
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div
                    style={{
                      width: "92%",
                      height: "7px",
                      borderRadius: "4px",
                      backgroundColor: "#d4d4d8",
                    }}
                  />
                  <div
                    style={{
                      width: "75%",
                      height: "7px",
                      borderRadius: "4px",
                      backgroundColor: "#e4e4e7",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Hairline Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: "20px",
            borderTop: "1px solid #e4e4e7",
            fontSize: "14px",
            color: "#71717a",
          }}
        >
          <span>Courses &amp; Exams · Subject Notes · LaTeX Formulas · PDF Snips</span>
          <span style={{ color: "#09090b", fontWeight: 600 }}>solvedesk.app</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
