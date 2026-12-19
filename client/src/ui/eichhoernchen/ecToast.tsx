// Eichhörnchenalarm's pop-up messages: a pine-green pill with the squirrel. The look itself is set for the whole
// Toaster while an Eichhörnchenalarm screen is up (EC_TOASTER in ecStyle.ts).

import { toast } from 'sonner';
import { Squirrel } from './EcIcons';

export function ecToast(title: string, text?: string, duration = 3500) {
  toast(title, {
    description: text,
    duration,
    icon: (
      <span className="grid place-items-center size-[40px] rounded-full [background:#123c31] [box-shadow:0_0_0_2px_#edbe73]">
        <Squirrel seat={0} className="size-[30px]" />
      </span>
    ),
  });
}
