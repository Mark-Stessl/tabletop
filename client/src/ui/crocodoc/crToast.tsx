// Crocodoc's own pop-up message: a cabin-blue pill with the little crocodile, instead of the grey default.

import { toast } from 'sonner';
import { CrocIcon } from './CrIcons';
import { PANEL } from './crStyle';

export function crToast(title: string, text?: string, duration = 3500) {
  toast.custom(
    () => (
      <div className={`flex items-center gap-[12px] p-[10px_20px_10px_10px] rounded-full w-[min(380px,calc(100vw_-_24px))] ${PANEL}`}>
        <span className="grid place-items-center size-[40px] flex-none rounded-full [background:#35b8e0] [color:#fff] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.18),0_0_0_2px_#eafcff]">
          <CrocIcon size={28} />
        </span>
        <span className="grid min-w-0">
          <b className="[font:900_16px/1.2_system-ui,sans-serif]">{title}</b>
          {text && <small className="text-[13px] break-all [color:#bfe9f5]">{text}</small>}
        </span>
      </div>
    ),
    { duration, unstyled: true },
  );
}
