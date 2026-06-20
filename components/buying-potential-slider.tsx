"use client";

const LABELS = ["Unset", "Cold", "Low", "Medium", "High", "Hot 🔥"];

export default function BuyingPotentialSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">
          Buying potential
        </span>
        <span className="text-sm font-semibold text-brand-dark">
          {value}/5 · {LABELS[value]}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand"
      />
      <div className="mt-1 flex justify-between text-[10px] text-gray-400">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
    </div>
  );
}

/** Compact read-only display for the list (filled dots). */
export function BuyingPotentialDots({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5" title={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`h-2 w-2 rounded-full ${
            n <= value ? "bg-brand" : "bg-gray-200"
          }`}
        />
      ))}
    </span>
  );
}
