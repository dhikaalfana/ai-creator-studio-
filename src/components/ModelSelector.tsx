import { FREE_AI_MODELS, type FreeModelId } from '../types/studio';

interface ModelSelectorProps {
  value: FreeModelId;
  onChange: (model: FreeModelId) => void;
  id?: string;
}

export function ModelSelector({ value, onChange, id = 'ai-model-select' }: ModelSelectorProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <label htmlFor={id} className="text-xs text-[#85869D] whitespace-nowrap shrink-0">
        Pilih AI Gratis:
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as FreeModelId)}
        className="h-9 px-3 rounded-lg bg-[#090A12] border border-white/12 text-xs font-medium text-[#F2F1FA] focus:border-[#9370FF] focus:outline-none cursor-pointer"
      >
        {FREE_AI_MODELS.map((m) => (
          <option key={m.id} value={m.id} className="bg-[#121421]">
            {m.label} — {m.tagline}
          </option>
        ))}
      </select>
    </div>
  );
}
