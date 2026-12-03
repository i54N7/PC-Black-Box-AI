/* Optional cinematic layer. This preview ships with the approved BBA fallback. */
class AircraftScene {
  constructor(root) {
    this.root = root;
    this.adapter = null;
    this.active = false;
    this.progress = 0;
    root.dataset.scene = 'fallback';
  }

  // An approved renderer may own its canvas and GLB loader within this root.
  // It may implement setProgress(0..1), setActive(boolean), and dispose().
  attachRenderer(adapter) {
    this.adapter?.dispose?.();
    this.adapter = adapter;
    if (adapter) adapter.setActive?.(this.active);
    this.setProgress(this.progress);
  }

  setActive(active) {
    if (this.active === active) return;
    this.active = active;
    this.adapter?.setActive?.(active);
    if (!active) this.setProgress(0);
  }

  setProgress(progress) {
    this.progress = this.active ? progress : 0;
    this.root.style.setProperty('--scene-y', `${this.progress * 31}px`);
    this.root.style.setProperty('--scene-scale', 1 + this.progress * .043);
    if (this.active) this.adapter?.setProgress?.(this.progress);
  }
}
