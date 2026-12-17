// Crocodoc's pop-up messages: a cabin-blue water-glass pill with the little crocodile. The look itself is set
// for the whole Toaster while a Crocodoc screen is up (CR_TOASTER in crStyle.ts), so every message matches.

import { toast } from 'sonner';
import { CrocIcon } from './CrIcons';

export function crToast(title: string, text?: string, duration = 3500) {
  toast(title, {
    description: text,
    duration,
    icon: (
      <span className="grid place-items-center size-[40px] rounded-full [background:#35b8e0] [color:#fff] [box-shadow:inset_-3px_-4px_6px_rgba(0,0,0,0.2),inset_3px_3px_5px_rgba(255,255,255,0.4),0_0_0_2px_#eafcff]">
        <CrocIcon size={28} />
      </span>
    ),
  });
}
