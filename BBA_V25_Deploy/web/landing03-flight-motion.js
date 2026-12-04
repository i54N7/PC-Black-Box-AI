/* One transition owns the landing/workspace swap, including interruption. */
const BbaFlightMotion = (() => {
  'use strict';

  function create({ product, publicSource, allowMotion, repaint, focus }) {
    const root = document.documentElement;
    let current = null;
    let pending = null;
    let landingPosition = 0;
    let workspacePosition = 0;
    let returnTarget = null;

    function isOpen() {
      return document.body.classList.contains('workspace-open');
    }

    function finish(transaction) {
      if (current !== transaction) return;
      current = null;
      delete root.dataset.flightTransition;
      if (pending) {
        const next = pending;
        pending = null;
        start(next);
      }
    }

    function start(request) {
      const { open, apply, origin, after } = request;
      if (open === isOpen()) {
        apply();
        after?.();
        return;
      }
      if (open) {
        landingPosition = window.scrollY;
        returnTarget = origin;
      } else {
        workspacePosition = window.scrollY;
      }

      function update() {
        apply();
        window.scrollTo({ top: open ? workspacePosition : landingPosition, behavior: 'instant' });
        after?.();
        repaint();
        focus(open,returnTarget);
      }

      if (!allowMotion()) {
        update();
        return;
      }

      const transaction = { open, stop: null };
      current = transaction;
      root.dataset.flightTransition = open ? 'enter' : 'exit';
      if (typeof document.startViewTransition === 'function') {
        const native = document.startViewTransition(update);
        transaction.stop = () => native.skipTransition();
        native.ready.catch(() => {});
        native.updateCallbackDone.catch(() => {});
        native.finished.then(() => finish(transaction), () => finish(transaction));
        return;
      }

      const source = publicSource?.() ?? product;
      const first = (open ? source : product).getBoundingClientRect();
      update();
      const destination = open ? product : source;
      const last = destination.getBoundingClientRect();
      const transform = getComputedStyle(destination).transform;
      if (!first.width || !last.width || !first.height || !last.height) {
        finish(transaction);
        return;
      }
      const from = `translate(${first.left-last.left}px,${first.top-last.top}px) scale(${first.width/last.width},${first.height/last.height})`;
      const animation = destination.animate([
        { transformOrigin:'top left', transform:from },
        { transformOrigin:'top left', transform },
      ], { duration:500, easing:'cubic-bezier(.22,.75,.2,1)' });
      transaction.stop = () => animation.cancel();
      animation.finished.then(() => finish(transaction), () => finish(transaction));
    }

    function request(next) {
      if (!current) start(next);
      else if (current.open !== next.open) {
        pending = next;
        current.stop?.();
      } else {
        pending = next.after ? next : null;
      }
    }

    return {
      request,
      interrupt: () => current?.stop?.(),
      get moving() { return Boolean(current); },
    };
  }

  return { create };
})();
