// The player's own page: cream paper and ink, like the invitation on the desk.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { cleanName, deleteAccount, saveLook, saveProfileName, signOut, type Account } from '../../net/account';
import { saveName } from '../../net/session';
import { SIX_COLORS } from '@tabletop/shared';
import { COLOR_HEX } from '../common';
import { Avatar, AVATARS } from './avatars';

const COLOR_NAMES = ['Rot', 'Blau', 'Orange', 'Grün', 'Gelb', 'Lila'];
const CARD = 'rounded-[12px] p-[22px] [border:1px_solid_#e2d6bc] [background:#f8f2e4] [box-shadow:0_14px_30px_-20px_rgba(40,26,8,0.7)]';
const LABEL = '![margin:0_0_10px] [font:700_11px/1_var(--font-sans)] [letter-spacing:0.18em] uppercase [color:#7a6a4a]';
const BTN =
  'rounded-full px-[16px] py-[9px] cursor-pointer [border:1px_solid_#2a2216] [background:#f8f2e4] [color:#2a2216] [font:600_13px/1.2_var(--font-sans)] [box-shadow:0_2px_0_#2a2216] [transition:translate_0.15s_ease,box-shadow_0.15s_ease] hover:[translate:0_-1px] hover:[box-shadow:0_3px_0_#2a2216] active:[translate:0_2px] active:[box-shadow:0_0_0_#2a2216]';

export function ProfilePage({ me, onClose }: { me: Extract<Account, { status: 'in' }>; onClose: () => void }) {
  const [draft, setDraft] = useState(me.name);
  const [sure, setSure] = useState(false);
  const color = COLOR_HEX[SIX_COLORS[me.color] ?? 'red'];

  useEffect(() => setDraft(me.name), [me.name]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  function rename() {
    const name = cleanName(draft);
    if (!name) return setDraft(me.name);
    saveName(name);
    void saveProfileName(name);
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Dein Profil"
      className="fixed inset-0 z-[1000] overflow-y-auto [color:#2a2216] [background:radial-gradient(120%_80%_at_50%_0%,#e8dcc0,#cbbb96)]"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
    >
      <div className="mx-auto grid w-[min(820px,100%)] gap-[18px] p-[22px]">
        <header className="flex items-center justify-between gap-[12px]">
          <button type="button" className={BTN} onClick={onClose} autoFocus>
            ← Zurück
          </button>
          <h1 className="![margin:0] text-center !text-[clamp(24px,4vw,34px)] ![color:#2a2216] [font-family:Georgia,serif]">Dein Profil</h1>
          <button type="button" className={BTN} onClick={() => void signOut()}>
            Abmelden
          </button>
        </header>

        <div className="grid grid-cols-2 items-start gap-[18px] max-[640px]:grid-cols-1">
          <section className={`${CARD} grid justify-items-center gap-[14px]`}>
            <motion.div
              key={me.avatar}
              className="grid size-[128px] place-items-center rounded-full [background:#efe4c8] [transition:box-shadow_0.3s_ease]"
              style={{ boxShadow: `0 0 0 5px ${color}` }}
              initial={{ scale: 0.86, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', duration: 0.5, bounce: 0.4 }}
            >
              <Avatar index={me.avatar} className="size-[96px]" />
            </motion.div>
            <label className="grid w-full gap-[4px]">
              <span className={LABEL}>Dein Name</span>
              <input
                className="w-full border-0 bg-transparent p-[0_0_3px] text-center outline-none [border-bottom:1px_solid_#2a2216] [color:#1d3f8a] [font:italic_26px_'Segoe_Print','Bradley_Hand',cursive] focus:[border-bottom-width:2px]"
                value={draft}
                maxLength={16}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={rename}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </label>
            <span className="max-w-full truncate [color:#6b5d42] [font:500_13px/1.2_var(--font-sans)]">{me.email}</span>
          </section>

          <div className="grid gap-[18px]">
            <section className={CARD}>
              <h2 className={LABEL}>Avatar</h2>
              <div className="grid grid-cols-3 gap-[10px]">
                {AVATARS.map((a, i) => (
                  <button
                    key={a.name}
                    type="button"
                    aria-pressed={me.avatar === i}
                    className="relative isolate grid cursor-pointer justify-items-center gap-[2px] rounded-[10px] border-0 bg-transparent p-[8px_4px] [color:#2a2216] [font:600_12px/1.2_var(--font-sans)] [transition:translate_0.15s_ease] hover:[translate:0_-2px] active:[translate:0_1px]"
                    onClick={() => void saveLook({ avatar: i })}
                  >
                    {me.avatar === i && <motion.span layoutId="profile-avatar" className="absolute inset-0 z-[-1] rounded-[10px] [background:#eadcb8] [border:1px_solid_#2a2216]" transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }} />}
                    <Avatar index={i} className="size-[52px]" />
                    {a.name}
                  </button>
                ))}
              </div>
            </section>

            <section className={CARD}>
              <h2 className={LABEL}>Lieblingsfarbe</h2>
              <div className="flex flex-wrap gap-[12px]">
                {SIX_COLORS.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={COLOR_NAMES[i]}
                    aria-pressed={me.color === i}
                    className="size-[34px] cursor-pointer rounded-full border-0 p-0 [transition:scale_0.15s_ease,outline-offset_0.15s_ease] [outline:2px_solid_transparent] hover:[scale:1.12] active:[scale:0.94] aria-pressed:[outline-color:#2a2216] aria-pressed:[outline-offset:3px]"
                    style={{ background: COLOR_HEX[c] }}
                    onClick={() => void saveLook({ color: i })}
                  />
                ))}
              </div>
            </section>
          </div>
        </div>

        <section className={CARD}>
          <h2 className={LABEL}>Münzen</h2>
          <NumberFlow value={me.coins} locales="de-DE" className="[font:700_34px/1_Georgia,serif] [color:#8a5f0c]" />
          <p className="![margin:6px_0_0] [font:500_13px/1.4_var(--font-sans)] [color:#7a6a4a]">Für jeden, den du in einem Spiel hinter dir lässt. Lange Spiele geben mehr.</p>
        </section>

        <section className={CARD}>
          <h2 className={LABEL}>Bald</h2>
          <div className="grid grid-cols-2 gap-[12px]">
            {['Skins', 'Erfolge'].map((t) => (
              <div key={t} className="grid justify-items-center gap-[2px] rounded-[10px] p-[14px_6px] [border:1px_dashed_#9b8a66] [color:#7a6a4a] [font:600_13px/1.3_var(--font-sans)]">
                <NumberFlow value={0} className="[font:700_22px/1_Georgia,serif]" />
                {t}
              </div>
            ))}
          </div>
        </section>

        <button
          type="button"
          className="justify-self-end cursor-pointer border-0 bg-transparent p-[6px] underline [color:#9c2a1e] [font:600_13px/1.2_var(--font-sans)]"
          onClick={() => (sure ? void deleteAccount() : setSure(true))}
          onBlur={() => setSure(false)}
        >
          {sure ? 'Sicher? Konto endgültig löschen' : 'Konto löschen'}
        </button>
      </div>
    </motion.div>
  );
}
