export function createPreview() {
  let preview, previewAt;
  function stop() {
    preview?.audio.pause();
    preview = null;
  }
  function listen(track) {
    const same = preview?.track === track;
    stop();
    if (same) return;
    const audio = new Audio("assets/" + track.id + "-preview.mp3");
    audio.volume = 0.68;
    preview = { audio, track };
    previewAt = performance.now();
    try {
      audio.play()?.catch?.(() => {
        if (preview?.audio === audio) stop();
      });
    } catch { stop(); }
  }
  return {
    stop, listen,
    get track() { return preview?.track; },
    update() {
      if (preview && performance.now() - previewAt >= 8000) stop();
    },
  };
}
