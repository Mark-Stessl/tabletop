// Seeschlacht's pop-up messages: dark bridge glass with a brass ship badge. The look itself is set for the
// whole Toaster while a Seeschlacht screen is up (SE_TOASTER in seStyle.ts).

import { toast } from 'sonner';
import { ShipIcon } from './SeIcons';

export function seToast(title: string, text?: string, duration = 3500) {
  toast(title, {
    description: text,
    duration,
    icon: (
      <span className="grid place-items-center size-[40px] rounded-[12px] [background:linear-gradient(#8fd3ff,#3f9bff)] [color:#04162e] [box-shadow:0_2px_0_#1b4f94]">
        <ShipIcon size={26} />
      </span>
    ),
  });
}
