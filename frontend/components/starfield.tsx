"use client";

const stars = Array.from({ length: 72 }, (_, index) => ({
  id: index,
  left: `${(index * 37) % 100}%`,
  top: `${(index * 53) % 100}%`,
  size: index % 5 === 0 ? 2 : 1,
  delay: `${(index % 12) * 0.28}s`
}));

export function Starfield() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-radial-space" />
      <div className="absolute inset-0 opacity-70" style={{ animation: "star-drift 48s linear infinite" }}>
        {stars.map((star) => (
          <span
            key={star.id}
            className="absolute rounded-full bg-isro-white shadow-[0_0_12px_rgba(0,229,255,0.65)]"
            style={{
              left: star.left,
              top: star.top,
              height: star.size,
              width: star.size,
              animation: `blink ${2.4 + (star.id % 4) * 0.7}s ease-in-out infinite`,
              animationDelay: star.delay
            }}
          />
        ))}
      </div>
      <div className="absolute inset-0 mission-grid opacity-40" />
    </div>
  );
}

