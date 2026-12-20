import { actions, getState } from '../../state/store';

type Toast = { push: (t: { title: string; action?: { label: string; onClick: () => void }; duration?: number }) => void };

/**
 * One-tap leave: no reason asked, no confirmation, with a 5-second undo toast.
 * After the window, the member lands on the respectful "Explore another Circle" screen.
 */
export function leaveWithUndo(toast: Toast, navigate: (to: string, opts?: { replace?: boolean }) => void): void {
  actions.leaveCircle();
  const leftAt = getState().circleLeftAt;
  toast.push({
    title: 'You left the Circle.',
    duration: 5000,
    action: { label: 'Undo', onClick: () => actions.undoLeave() },
  });
  window.setTimeout(() => {
    const s = getState();
    if (s.leftCircle && s.circleLeftAt === leftAt) navigate('/circle/left', { replace: true });
  }, 5000);
}
