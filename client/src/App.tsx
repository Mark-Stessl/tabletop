import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { useRoom } from './net/useRoom';
import { getUrlRoom, setUrlRoom } from './net/session';
import { Landing } from './ui/Landing';
import { Lobby } from './ui/Lobby';
import { Game } from './ui/Game';
import { LazyBoardPreview } from './ui/LazyScene';
import { ConnectionBanner } from './ui/ConnectionBanner';
import { SgLobby } from './ui/stadtgold/SgLobby';
import { SgGame } from './ui/stadtgold/SgGame';
import { LazySgBoardPreview } from './ui/stadtgold/LazySgScene';
import { BlLobby } from './ui/bauland/BlLobby';
import { BlGame } from './ui/bauland/BlGame';
import './ui/bauland/bauland.css';

const BlCityPreview = lazy(() => import('./scene/bauland/BlScene').then((m) => ({ default: m.BlCityPreview })));
import { EASE_OUT, ERROR_TEXT, ERROR_TOAST_MS, Spinner, TOAST_MS } from './ui/common';

/** errors that mean "this room can't be joined" — drop the stale invite / code */
const JOIN_ERRORS = new Set(['ROOM_NOT_FOUND', 'ROOM_FULL', 'ALREADY_STARTED', 'ROOM_CLOSED', 'HOST_GONE']);

const screenMotion = {
  initial: { opacity: 0, y: 8, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -4, filter: 'blur(4px)', transition: { duration: 0.15 } },
  transition: { duration: 0.25, ease: EASE_OUT },
};

export function App() {
  const r = useRoom();
  const [invite, setInvite] = useState<string | null>(() => getUrlRoom());
  const [joinFailed, setJoinFailed] = useState(0);
  const hasState = !!r.state || !!r.sg || !!r.bl;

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
  const blRoom = r.game === 'bauland' && !!r.bl;
  const screen =
    r.restoring && !inRoom
      ? 'restoring'
      : !inRoom
        ? 'landing'
        : blRoom
          ? r.bl!.game
            ? 'blGame'
            : 'blLobby'
          : sgRoom
          ? r.sg!.game
            ? 'sgGame'
            : 'sgLobby'
          : r.state?.phase === 'lobby'
            ? 'lobby'
            : 'game';
  const showBackdrop = screen !== 'game' && screen !== 'sgGame' && screen !== 'blGame';
  const leave = () => {
    r.leave();
    setInvite(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-screen={screen}>
        <div className="backdrop" data-visible={showBackdrop || undefined} aria-hidden>
          <div className="backdrop__board">
            {showBackdrop && (screen === 'blLobby' ? <Suspense fallback={null}><div className="board-fade"><BlCityPreview /></div></Suspense> : screen === 'sgLobby' ? <LazySgBoardPreview /> : <LazyBoardPreview players={r.state?.players.map((p) => p.color)} />)}
          </div>
          <div className="backdrop__veil" />
        </div>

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
          {screen === 'blLobby' && r.room && r.bl && (
            <motion.div key="bl-lobby" className="screen" {...screenMotion}>
              <BlLobby
                room={r.room}
                seats={r.bl.seats}
                settings={r.bl.settings}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onPickToken={r.blPickToken}
                onSettings={r.blSettings}
                onRemove={r.removePlayer}
                onAddBot={r.addBot}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'blGame' && r.room && r.bl?.game && (
            <motion.div key="bl-game" className="screen screen--game" {...screenMotion}>
              <BlGame
                room={r.room}
                bl={{ ...r.bl, game: r.bl.game }}
                blError={r.blError}
                myId={r.playerId}
                isHost={r.isHost}
                onAction={r.blAction}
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
