// The drawer with the titles: won ones are worn with a click, the others say what is still missing.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { buy, saveLook, type Account } from '../../net/account';
import { loadCard, type PlayerCard } from '../../net/friends';
import { playCue, prepareCue } from '../../audio/cue';
import { Coin } from '../Coin';
import { ALL_GAMES } from '../home/games';
import { TITLES } from './titles';

const SOUND = `${import.meta.env.BASE_URL}unlock/farbe.mp3`;

export function Titles({ me }: { me: Extract<Account, { status: 'in' }> }) {
  const [card, setCard] = useState<PlayerCard | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => {
    void prepareCue(SOUND);
    void loadCard(me.id).then(setCard);
  }, [me.id]);
  const purchase = async (i: number) => {
    setBusy(true);
    const r = await buy('title', i);
    setBusy(false);
    if (r !== 'ok') return void toast.error(r === 'poor' ? 'Zu wenige Münzen' : 'Kauf hat nicht geklappt');
    playCue(SOUND);
    void saveLook({ title: i });
  };
  return (
    <ul className="m-0 grid list-none gap-[8px] p-0">
      {TITLES.map((t, i) => {
        const won = card?.games.find((g) => g.game === t.game)?.won ?? 0;
        const mine = i === 0 || me.title === i || me.ownTitles.includes(i) || (!!t.wins && won >= t.wins), on = me.title === i;
        const game = ALL_GAMES.find((g) => g.id === t.game);
        return (
          <li key={t.name}>
            <div
              className={`relative flex min-h-[62px] items-center gap-[12px] rounded-[13px] p-[10px_12px_10px_16px] [background:#2c2013] [transition:box-shadow_0.2s,background-color_0.2s] ${on ? '[box-shadow:0_0_0_2px_#ffd23a,0_0_16px_-4px_#ffd23a]' : '[box-shadow:inset_0_0_0_1px_#ffffff1f]'} ${mine && !on ? 'hover:[background-color:#3a2b1b]' : ''}`}
            >
              {/* the whole row is the button, under the price */}
              {mine && <button type="button" aria-pressed={on} aria-label={`${t.name} tragen`} className="absolute inset-0 cursor-pointer rounded-[13px] border-0 bg-transparent" onClick={() => !on && void saveLook({ title: i })} />}
              <span className="pointer-events-none min-w-0 flex-1">
                <b className={`block [font:italic_700_18px/1.25_Georgia,serif] ${mine ? '[color:#ffe38a]' : '[color:#f4ead0b8]'}`}>{t.name}</b>
                {t.wins && <small className="[font:600_13px/1.35_var(--font-sans)] [color:#f4ead0c4]">{mine ? `${t.wins} Siege in ${game?.name}` : `${Math.min(won, t.wins)} von ${t.wins} Siegen in ${game?.name}`}</small>}
                {t.wins && !mine && <span className="mt-[6px] block h-[4px] overflow-hidden rounded-full [background:#ffffff1f]"><span className="block h-full origin-left rounded-full [background:#ffd23a] [transition:transform_0.6s_cubic-bezier(0.23,1,0.32,1)]" style={{ transform: `scaleX(${Math.min(1, won / t.wins)})` }} /></span>}
              </span>
              {!mine && t.price && (
                <button type="button" disabled={busy || me.coins < t.price} aria-label={`${t.name} für ${t.price} Münzen kaufen`} className="inline-flex h-[38px] cursor-pointer items-center gap-[7px] rounded-full border-0 p-[0_15px_0_9px] [background:#ffc53a] [color:#3a2206] [font:800_15px/1_var(--font-sans)] [box-shadow:0_3px_0_#8a5a08] [transition:scale_0.14s] active:scale-[0.97] disabled:cursor-default disabled:opacity-50" onClick={() => void purchase(i)}>
                  <Coin className="size-[20px]" />
                  {t.price}
                </button>
              )}
              {on && <svg aria-hidden viewBox="0 0 24 24" className="w-[20px] flex-none" fill="none" stroke="#ffd23a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
