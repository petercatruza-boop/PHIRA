import {
  ImagePlus,
  Music2,
  Palette,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type { Tab } from '../types';

const TABS: { id: Tab; label: string; icon: typeof Music2 }[] = [
  { id: 'music', label: 'Music', icon: Music2 },
  { id: 'photo', label: 'Photo', icon: ImagePlus },
  { id: 'style', label: 'Style', icon: Palette },
  { id: 'customize', label: 'Customize', icon: SlidersHorizontal },
  { id: 'insert', label: 'Insert', icon: Type },
];

interface BottomNavProps {
  active: Tab;
  onSelect: (tab: Tab) => void;
}

export function BottomNav({ active, onSelect }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Editor tools">
      <div className="nav-pill">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={active === id ? 'is-active' : ''}
            onClick={() => onSelect(id)}
            aria-current={active === id ? 'page' : undefined}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
