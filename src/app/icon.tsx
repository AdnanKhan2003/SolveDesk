import { ImageResponse } from "next/og";

export const size = {
  width: 192,
  height: 192,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#09090b",
          borderRadius: "42px",
        }}
      >
        <svg viewBox="0 0 100 100" width="144" height="144">
          <defs>
            <linearGradient
              id="fav-ribbon-warm"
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
              id="fav-ribbon-cool"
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
            fill="url(#fav-ribbon-warm)"
          />
          <path
            d="M68 62C74 72 66 84 52 84H34C24 84 16 76 18 66C20 56 30 48 42 46L60 52L68 62Z"
            fill="url(#fav-ribbon-cool)"
          />
          <path
            d="M40 48L60 52L48 58L32 54L40 48Z"
            fill="#FFFFFF"
            opacity="0.35"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
