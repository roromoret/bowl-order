function Rosette({
  cx,
  cy,
  r,
  bg,
  stroke,
}: {
  cx: number;
  cy: number;
  r: number;
  bg: string;
  stroke: string;
}) {
  const rays = Array.from({ length: 16 }).map((_, i) => {
    const angle = (i * Math.PI * 2) / 16;
    const x1 = cx + Math.cos(angle) * (r * 0.18);
    const y1 = cy + Math.sin(angle) * (r * 0.18);
    const x2 = cx + Math.cos(angle) * r;
    const y2 = cy + Math.sin(angle) * r;
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth="1" />;
  });

  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={bg} opacity="0.92" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="2.5 2.5" />
      <circle cx={cx} cy={cy} r={r * 0.68} fill="none" stroke={stroke} strokeWidth="0.9" strokeDasharray="2 3" />
      <circle cx={cx} cy={cy} r={r * 0.36} fill="none" stroke={stroke} strokeWidth="0.8" />
      {rays}
      <circle cx={cx} cy={cy} r={r * 0.16} fill={stroke} opacity="0.7" />
    </g>
  );
}

function GarlandColumn({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 340"
      className={className}
      aria-hidden="true"
    >
      <line x1="40" y1="0" x2="40" y2="310" stroke="#fcebd9" strokeWidth="1.2" opacity="0.65" />
      <Rosette cx={40} cy={38} r={24} bg="#6e4218" stroke="#fcebd9" />
      <Rosette cx={40} cy={104} r={21} bg="#f4d6b8" stroke="#6e4218" />
      <Rosette cx={40} cy={166} r={24} bg="#fffaf4" stroke="#c48446" />
      <Rosette cx={40} cy={230} r={22} bg="#6e4218" stroke="#fcebd9" />
      <Rosette cx={40} cy={292} r={20} bg="#f4d6b8" stroke="#6e4218" />
    </svg>
  );
}

export default function GarlandDecoration() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="mx-auto max-w-4xl flex justify-between px-1 sm:px-6">
        <GarlandColumn className="w-10 sm:w-14 md:w-20 opacity-85 md:opacity-100 -mt-2" />
        <GarlandColumn className="w-10 sm:w-14 md:w-20 opacity-85 md:opacity-100 -mt-2" />
      </div>
    </div>
  );
}