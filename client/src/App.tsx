import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { useRoom } from './net/useRoom';
import { getUrlRoom, setUrlRoom } from './net/session';
import { Landing, loadGame } from './ui/Landing';
import { useDeskLayout } from './ui/desk/DeskLanding';
import { Lobby } from './ui/Lobby';
import { Game } from './ui/Game';
import { LazyBackdrop, type BackdropKind } from './ui/LazyScene';
import { BackdropBoard, useIdleMount } from './ui/BackdropBoard';
import type { GameId } from '@tabletop/shared';
import { ConnectionBanner } from './ui/ConnectionBanner';
import { SgLobby } from './ui/stadtgold/SgLobby';
import { SgGame } from './ui/stadtgold/SgGame';

import { FbLobby } from './ui/farbblitz/FbLobby';
import { FbGame } from './ui/farbblitz/FbGame';
import { HpLobby } from './ui/hoppel/HpLobby';
import { HpGame } from './ui/hoppel/HpGame';
import { PecuniaScreen } from './ui/pecunia/PecuniaScreen';
import { OrLobby } from './ui/orakel/OrLobby';
import { OrGame } from './ui/orakel/OrGame';
import { EASE_OUT, ERROR_TEXT, ERROR_TOAST_MS, Spinner, TOAST_MS } from './ui/common';

/** errors that mean "this room can't be joined" — drop the stale invite / code */
const JOIN_ERRORS = new Set(['ROOM_NOT_FOUND', 'ROOM_FULL', 'ALREADY_STARTED', 'ROOM_CLOSED', 'HOST_GONE']);

const screenMotion = {
  initial: { opacity: 0, y: 8, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -4, filter: 'blur(4px)', transition: { duration: 0.15 } },
  transition: { duration: 0.25, ease: EASE_OUT },
};

/** 3D backdrops kept alive at once (each is a WebGL context): fewer on phones */
const MAX_BACKDROPS = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches ? 2 : 4;

export function App() {
  const r = useRoom();
  const [invite, setInvite] = useState<string | null>(() => getUrlRoom());
  const [joinFailed, setJoinFailed] = useState(0);
  const hasState = !!r.state || !!r.sg || !!r.fb || !!r.hp || !!r.or || !!r.pn;

  useEffect(() => {
    if (!r.error) return;
    if (!hasState && JOIN_ERRORS.has(r.error.code)) {
      setInvite(null);
      setUrlRoom(null);
      setJoinFailed((n) => n + 1);
    }
    // one id: a repeated error replaces the visible toast instead of stacking
    toast.error(ERROR_TEXT[r.error.code] ?? r.error.message, { id: 'room-error', duration: ERROR_TOAST_MS });
    // only when a new error arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.error]);

  const inRoom = !!r.room && hasState;
  const sgRoom = r.game === 'stadtgold' && !!r.sg;
  const fbRoom = r.game === 'farbblitz' && !!r.fb;
  const hpRoom = r.game === 'hoppel' && !!r.hp;
  const orRoom = r.game === 'orakel' && !!r.or;
  const screen =
    r.restoring && !inRoom
      ? 'restoring'
      : !inRoom
        ? 'landing'
        : r.pn ? 'pecunia' : orRoom
          ? r.or!.game
            ? 'orGame'
            : 'orLobby'
          : hpRoom
          ? r.hp!.game
            ? 'hpGame'
            : 'hpLobby'
          : fbRoom
          ? r.fb!.game
            ? 'fbGame'
            : 'fbLobby'
          : sgRoom
          ? r.sg!.game
            ? 'sgGame'
            : 'sgLobby'
          : r.state?.phase === 'lobby'
            ? 'lobby'
            : 'game';
  const desk = useDeskLayout();
  // the wide landing draws its own table: no board behind it
  const [landingGame, setLandingGame] = useState<GameId>(loadGame);
  const romanLanding = screen === 'landing' && landingGame === 'pecunia';
  const showBackdrop = !romanLanding && !(screen === 'landing' && desk && !invite) && screen !== 'game' && screen !== 'sgGame' && screen !== 'fbGame' && screen !== 'hpGame' && screen !== 'orGame' && screen !== 'orLobby' && screen !== 'pecunia';
  // the 3D board waits until the page is idle; a drawn board shows meanwhile (and on weak devices)
  const idle = useIdleMount();
  // the backdrop shows the game picked on the landing page, or the game of the lobby
  const kind: BackdropKind = screen === 'landing' ? landingGame === 'pecunia' ? 'orakel' : landingGame : screen === 'hpLobby' ? 'hoppel' : screen === 'sgLobby' ? 'stadtgold' : screen === 'fbLobby' ? 'farbblitz' : 'mensch';
  // 3D backdrops stay alive (paused) once loaded, so switching back is a plain cross-fade. A new one is
  // only started once you stop clicking through the games; the drawing covers the wait.
  const [mounted, setMounted] = useState<BackdropKind[]>([]);
  const [ready3d, setReady3d] = useState<BackdropKind[]>([]);
  useEffect(() => {
    if (!showBackdrop) {
      // a game screen: give the GPU back to the game
      if (mounted.length) {
        setMounted([]);
        setReady3d([]);
      }
      return;
    }
    if (mounted.includes(kind)) return;
    const id = setTimeout(() => {
      const next = mounted.slice(-(MAX_BACKDROPS - 1)).concat(kind);
      setMounted(next);
      setReady3d((rs) => rs.filter((k) => next.includes(k)));
    }, 350);
    return () => clearTimeout(id);
  }, [kind, showBackdrop, mounted]);
  const board3d = mounted.includes(kind) && ready3d.includes(kind);
  const leave = () => {
    r.leave();
    setInvite(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-screen={screen}>
        <div className="backdrop" data-visible={showBackdrop || undefined} data-3d={board3d || undefined} aria-hidden>
          <div className="backdrop__board">
            {showBackdrop && <BackdropBoard kind={kind} />}
            {showBackdrop &&
              idle &&
              mounted.map((k) => (
                <LazyBackdrop
                  key={k}
                  kind={k}
                  active={k === kind}
                  players={r.state?.players.map((p) => p.color)}
                  seats={r.hp?.seats.map((s) => s.color)}
                  onReady={() => setReady3d((rs) => (rs.includes(k) ? rs : [...rs, k]))}
                />
              ))}
          </div>
          <div className="backdrop__veil" />
        </div>

        {romanLanding && !desk && <div aria-hidden className="pn-landing-art"/>}
        <AnimatePresence mode="wait">
          {screen === 'restoring' && (
            <motion.div key="restoring" className="screen center" {...screenMotion}>
              <div className="restoring">
                <span className="restoring__line">
                  <Spinner /> Verbinde mit deinem Raum…
                </span>
                <button className="btn btn--ghost btn--sm" onClick={r.leave}>
                  Abbrechen
                </button>
              </div>
            </motion.div>
          )}
          {screen === 'landing' && (
            <motion.div key="landing" className="screen" {...screenMotion}>
              <Landing
                connection={r.connection}
                pending={r.pending}
                inviteCode={invite}
                joinFailed={joinFailed}
                resumeCode={r.lastSession && (!invite || invite === r.lastSession.code) ? r.lastSession.code : null}
                onResume={r.resume}
                onDismissResume={r.dismissResume}
                onCreate={r.create}
                onJoin={r.join}
                onDismissInvite={() => setInvite(null)}
                onGameChange={setLandingGame}
              />
            </motion.div>
          )}
          {screen === 'lobby' && r.room && r.state && (
            <motion.div key="lobby" className="screen" {...screenMotion}>
              <Lobby
                room={r.room}
                state={r.state}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={() => {
                  r.leave();
                  setInvite(null);
                }}
              />
            </motion.div>
          )}
          {screen === 'game' && r.room && r.state && (
            <motion.div key="game" className="screen screen--game" {...screenMotion}>
              <Game
                room={r.room}
                state={r.state}
                events={r.events}
                eventsVersion={r.eventsVersion}
                myColor={r.myColor}
                playerId={r.playerId}
                hostTab={r.hostTab}
                onRoll={r.roll}
                onMove={r.move}
                onLeave={() => {
                  r.leave();
                  setInvite(null);
                }}
              />
            </motion.div>
          )}
          {screen === 'sgLobby' && r.room && r.sg && (
            <motion.div key="sg-lobby" className="screen" {...screenMotion}>
              <SgLobby
                room={r.room}
                seats={r.sg.seats}
                settings={r.sg.settings}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onPickToken={r.sgPickToken}
                onSettings={r.sgSettings}
                onRemove={r.removePlayer}
                onAddBot={r.addBot}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'sgGame' && r.room && r.sg?.game && (
            <motion.div key="sg-game" className="screen screen--game" {...screenMotion}>
              <SgGame
                room={r.room}
                sg={{ ...r.sg, game: r.sg.game }}
                sgError={r.sgError}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.sgAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'fbLobby' && r.room && r.fb && (
            <motion.div key="fb-lobby" className="screen" {...screenMotion}>
              <FbLobby
                room={r.room}
                seats={r.fb.seats}
                mode={r.fb.mode}
                onMode={r.fbMode}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'fbGame' && r.room && r.fb?.game && (
            <motion.div key="fb-game" className="screen screen--game" {...screenMotion}>
              <FbGame
                room={r.room}
                fb={{ ...r.fb, game: r.fb.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.fbAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'hpLobby' && r.room && r.hp && (
            <motion.div key="hp-lobby" className="screen" {...screenMotion}>
              <HpLobby
                room={r.room}
                seats={r.hp.seats}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'hpGame' && r.room && r.hp?.game && (
            <motion.div key="hp-game" className="screen screen--game" {...screenMotion}>
              <HpGame
                room={r.room}
                hp={{ ...r.hp, game: r.hp.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.hpAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'pecunia' && r.room && r.pn && <PecuniaScreen room={r.room} seats={r.pn.seats} game={r.pn.game} myId={r.playerId} host={r.isHost} hostTab={r.hostTab} onAdd={r.addBot} onRemove={r.removePlayer} onStart={r.start} onAction={r.pnAction} onLeave={leave} />}
          {screen === 'orLobby' && r.room && r.or && (
            <motion.div key="or-lobby" className="screen screen--or" {...screenMotion}>
              <OrLobby
                room={r.room}
                seats={r.or.seats}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onSign={r.orSign}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'orGame' && r.room && r.or?.game && (
            <motion.div key="or-game" className="screen screen--game" {...screenMotion}>
              <OrGame
                room={r.room}
                or={{ ...r.or, game: r.or.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.orAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <ConnectionBanner visible={r.connection === 'reconnecting' && (inRoom || r.restoring)} />
        <Toaster
          theme="dark"
          position="top-center"
          offset={{ top: 'calc(env(safe-area-inset-top) + 16px)' }}
          mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 64px)' }}
          duration={TOAST_MS}
          toastOptions={{ className: 'toast', duration: TOAST_MS }}
          visibleToasts={3}
        />
      </div>
    </MotionConfig>
  );
}
