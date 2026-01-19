
import React from 'react';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  suffix?: string;
}

const Knob: React.FC<KnobProps> = ({ label, value, min, max, step = 1, onChange, suffix = '' }) => {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative group">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-16 h-16 cursor-pointer opacity-0 absolute inset-0 z-10"
        />
        <svg viewBox="0 0 100 100" className="w-12 h-12 transform -rotate-90">
          <circle
            cx="50"
            cy="50"
            r="40"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-zinc-800"
          />
          <circle
            cx="50"
            cy="50"
            r="40"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray="251.2"
            strokeDashoffset={251.2 - (251.2 * (value - min)) / (max - min)}
            strokeLinecap="round"
            className="text-white transition-all duration-150"
          />
        </svg>
      </div>
      <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">{label}</span>
      <span className="text-[10px] text-zinc-400 font-medium">{value}{suffix}</span>
    </div>
  );
};

export default Knob;
