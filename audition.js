// All three renders start on the same audio clock. Change gain, not transport,
// when switching takes so that the same beat stays under the playhead.
for (const deck of document.querySelectorAll('.audition-deck')) {
  const play = deck.querySelector('.start');
  const buttons = [...deck.querySelectorAll('[data-src]')];
  const notes = deck.querySelectorAll('.settings p');
  const seek = deck.querySelector('input');
  const clock = deck.querySelector('.clock');
  const canvas = deck.querySelector('canvas');
  const problem = deck.querySelector('.problem');
  let ctx, buffers, selected = 0, voices = [], start = 0, offset = 0, frame;
  const duration = () => buffers ? buffers[0].duration : Number(seek.max);
  const cursor = () => voices.length ? Math.max(0, ctx.currentTime - start) % duration() : offset;
  const level = i => selected === i ? Number(buttons[i].dataset.level) : 0;
  const time = sec => '0:' + String(Math.floor(sec)).padStart(2,'0');

  function waveform() {
    const samples = canvas.dataset.peaks.split(',').map(n => Number(n) / 100);
    const bars = Math.max(1, Math.min(samples.length, Math.floor(canvas.clientWidth / 4)));
    canvas.width = bars * 8;
    canvas.height = 96;
    const pen = canvas.getContext('2d');
    pen.fillStyle = getComputedStyle(deck).getPropertyValue('--accent');
    for (let i=0; i<bars; i++) {
      let peak = 0;
      for (let j=Math.floor(i*samples.length/bars); j<(i+1)*samples.length/bars; j++) {
        peak = Math.max(peak,Math.abs(samples[j]));
      }
      const h = Math.max(2, peak * 60);
      pen.fillRect(i*8,48-h,5,2*h);
    }
  }
  new ResizeObserver(waveform).observe(canvas);
  function tick() {
    const point = cursor();
    seek.value = point;
    clock.textContent = time(point);
    seek.setAttribute('aria-valuetext',time(point)+' of '+time(duration()));
    if (voices.length) frame = requestAnimationFrame(tick);
  }
  function pause() {
    offset = cursor();
    cancelAnimationFrame(frame);
    for (const {source} of voices) source.stop();
    voices = [];
    play.textContent = '▶ Play';
    tick();
  }
  function run() {
    const when = ctx.currentTime + .025;
    start = when - offset;
    voices = buffers.map((buffer,i) => {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = level(i);
      source.connect(gain).connect(ctx.destination);
      source.start(when,offset);
      return {source,gain};
    });
    play.textContent = 'Ⅱ Pause';
    tick();
  }
  play.onclick = async () => {
    if (voices.length) return pause();
    play.disabled = true;
    problem.hidden = true;
    play.textContent = 'Loading…';
    try {
      ctx ||= new AudioContext();
      await ctx.resume();
      if (!buffers) {
        buffers = await Promise.all(buttons.map(async b=>{
          const res = await fetch(b.dataset.src);
          if (!res.ok) throw Error(res.status);
          return ctx.decodeAudioData(await res.arrayBuffer());
        }));
        seek.max = duration();
        seek.disabled = false;
      }
      if (!document.hidden) run();
      else play.textContent = '▶ Play';
    } catch {
      problem.hidden = false;
      problem.textContent = 'Playback failed. Check your connection and try again.';
      play.textContent = '▶ Retry';
    } finally { play.disabled = false; }
  };
  buttons.forEach((b,index)=>b.onclick=()=>{
    selected = index;
    buttons.forEach((other,i)=>{
      other.setAttribute('aria-pressed',String(selected===i));
      notes[i].hidden = selected!==i;
      if (voices.length) voices[i].gain.gain.setTargetAtTime(level(i),ctx.currentTime,.007);
    });
  });
  seek.oninput = () => {
    const next = Number(seek.value), playing = voices.length > 0;
    if (playing) pause();
    offset = next % duration();
    if (playing) run();
    else tick();
  };
  document.addEventListener('visibilitychange',()=>{if (document.hidden && voices.length) pause();});
  window.addEventListener('pagehide',pause);
}
