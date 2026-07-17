"use client";

/* Fixed full-page backdrop: dark teal wave bands flowing across black.
   Sits behind the signal glow overlay and all content; purely decorative. */
export function Waves() {
  return (
    <div
      aria-hidden
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="wvTop" x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0%" stopColor="#0F6E60" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#0A3B34" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#040807" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wvTopEdge" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor="#128273" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#040807" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wvBot" x1="1" y1="1" x2="0.2" y2="0">
            <stop offset="0%" stopColor="#10796A" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#0A3B34" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#040807" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wvBotEdge" x1="1" y1="1" x2="0" y2="0.3">
            <stop offset="0%" stopColor="#14907E" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#040807" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* top-left group: bands sweeping from left edge toward top-right */}
        <path
          d="M0,0 L1440,0 C1240,70 1060,140 860,150 C620,162 420,260 240,300 C150,320 60,320 0,308 Z"
          fill="url(#wvTop)"
        />
        <path
          d="M0,308 C60,320 150,320 240,300 C420,260 620,162 860,150 C1060,140 1240,70 1440,0 L1440,40 C1250,120 1080,182 880,192 C650,204 460,296 270,338 C170,360 70,358 0,344 Z"
          fill="url(#wvTopEdge)"
        />
        <path
          d="M0,60 C220,120 420,60 640,30 C820,6 1000,20 1180,0 L0,0 Z"
          fill="url(#wvTopEdge)"
          opacity="0.5"
        />

        {/* bottom-right group: bands rising from bottom edge toward mid-right */}
        <path
          d="M1440,900 L0,900 C260,846 480,850 700,790 C930,727 1120,640 1290,570 C1350,545 1400,530 1440,522 Z"
          fill="url(#wvBot)"
        />
        <path
          d="M1440,522 C1400,530 1350,545 1290,570 C1120,640 930,727 700,790 C480,850 260,846 0,900 L0,860 C250,810 470,812 690,752 C920,689 1110,604 1280,534 C1340,509 1400,494 1440,486 Z"
          fill="url(#wvBotEdge)"
        />
        <path
          d="M1440,760 C1260,800 1080,840 880,870 C740,890 600,896 480,900 L1440,900 Z"
          fill="url(#wvBotEdge)"
          opacity="0.45"
        />
      </svg>
    </div>
  );
}
