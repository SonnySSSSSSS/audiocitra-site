// The About page opens on the film; its words are real text under the picture. "Text only" (about.html#text, or a link to one of
// the text's own sections) shows the written page instead, and only then is its small light (about.js) loaded.
(() => {
  const root = document.documentElement, film = root.classList.contains("film-on");
  const wantsFilm = () => !location.hash || location.hash === "#main";
  addEventListener("hashchange", () => { if (wantsFilm() !== film) location.reload(); });
  if (!film) {
    const s = document.createElement("script"); s.src = "about.js?v=light5"; document.body.append(s);
    const id = location.hash.slice(1), at = id !== "text" && document.getElementById(id);
    if (at) s.onload = () => requestAnimationFrame(() => at.scrollIntoView());
    return;
  }
  // start, end (seconds), words
  const WORDS = [
    [4.2, 7.49, "you came to about me for a definitive answer.."],
    [7.49, 10.03, "the truth is i don’t even know.."],
    [10.03, 13.06, "but here’s what i do and have experienced"],
    [14.42, 16.73, "arrow straight - i’m not an audio expert"],
    [16.73, 18.83, "I work for what I have, know and am"],
    [19.71, 22.06, "But .. so does everyone else.  And thus.."],
    [22.06, 23.49, "imposter syndrome.."],
    [23.49, 25.71, "a costume changes.. a motivation stays"],
    [26.58, 28.93, "But I press on.. something I learned from"],
    [28.93, 31.12, "2 audio mentors..grammy award winners"],
    [31.12, 33.77, "Mike T.. Ken L. you taught me humility is a verb"],
    [33.77, 35.74, "and proving yourself is a gerund"],
    [36.62, 38.77, "All I can claim to have done of note"],
    [38.77, 40.32, "An album with Mai Khôi"],
    [40.32, 42.88, "Which got her blacklisted by the VN government"],
    [42.88, 45.78, "And then sitting next to Obama.. a .. press conference"],
    [45.78, 47.46, "She defied the government"],
    [48.75, 50.95, "But that’s not my story"],
    [50.95, 52.58, "It’s theirs.."],
    [52.58, 55.3, "I’m still trying to write mine.."],
    [59.48, 62.12, "And audio and science is what I love.."],
    [62.12, 64.12, "The texture a sound makes"],
    [64.12, 66.97, "And relationships -- change how you feel.."],
    [66.97, 69.42, "Asking why this doesn’t sound 3D.."],
    [69.42, 71.33, "Why this isn’t analog.."],
    [74.0, 75.72, "I also love philosophy.."],
    [75.72, 78.22, "To see and be audience to human expression"],
    [78.22, 80.95, "Understanding that their character is destiny.."],
    [81.83, 84.98, "So when my favorite plugin company became a plugin treadmill"],
    [84.98, 86.33, "I got off of it.."],
    [88.03, 89.68, "And below all that .."],
    [89.68, 91.43, "Someone who loves art.."],
    [91.43, 93.59, "Who asks questions and creates.."],
    [101.06, 103.31, "But stuck in a world in transition"],
    [103.31, 105.89, "That doesn’t need someone like me anymore"],
    [105.89, 108.05, "Cause AI has come with answers.."],
    [108.05, 109.71, "Not more questions..."],
    [118.33, 121.86, "15 years as a college essay.. literature tutor"],
    [121.86, 125.05, "Now adrift.. with questions.. aesthetic."],
    [125.05, 127.61, "But no way to earn a living.."],
    [130.81, 132.78, "But questions don’t stop.."],
    [132.78, 134.36, "They just change.."],
    [134.36, 137.05, "Can what took my job also help me create?"],
    [138.43, 140.54, "And create I did.."],
    [140.54, 143.62, "I couldn’t have made this website"],
    [143.62, 146.62, "These plugins.. and so much more"],
    [146.62, 148.74, "Without its help.."],
    [150.27, 152.47, "But I also know that it is fallible"],
    [152.47, 154.97, "Just because it knows all of human history"],
    [154.97, 157.66, "Doesn’t mean it could solve all of my problems"],
    [159.68, 162.46, "Hephaestus - a God - had to prove his worth"],
    [162.46, 165.05, "And ultimately.. I understand so must I"],
    [166.03, 169.27, "Because philosophy of man has taught me"],
    [169.27, 173.11, "We ask If you are not of use.. then what are you?"],
    [173.11, 174.61, "What am I?"],
    [179.18, 181.79, "I am trying.. to ask questions"],
    [181.79, 184.4, "that lead me to be a character"],
    [184.4, 186.9, "who creates beautiful things"],
    [186.9, 189.22, "and shares it with others"],
    [189.22, 193.34, "And hopefully.. be allowed to make a living through that"]
  ];
  const box = document.querySelector(".fp"), v = box.querySelector("video"), $ = s => box.querySelector(s);
  const play = $(".fp-play"), seek = $(".fp-seek"), full = $(".fp-full"), end = $(".fp-end"), words = $(".fp-words");
  const lines = WORDS.map(([a, b, text]) => { const el = document.createElement("span"); el.textContent = text; words.append(el); return { a, b, el }; });
  const small = Math.min(innerWidth, screen.width) * devicePixelRatio < 1300;
  if (small) v.src = "img/about/film-small.mp4?v=1";
  else v.src = v.canPlayType('video/mp4; codecs="av01.0.08M.10"') === "probably" ? "img/about/film.av1.mp4?v=1" : "img/about/film.mp4?v=1";

  let raf = 0, dragging = false;
  const stamp = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  function draw() {
    const t = v.currentTime, d = v.duration || 196.9;
    for (const l of lines) l.el.classList.toggle("on", t >= l.a && t < l.b - .12);
    if (!dragging) seek.value = t;
    seek.style.setProperty("--done", t / d * 100 + "%"); seek.setAttribute("aria-valuetext", stamp(t) + " of " + stamp(d));
  }
  function tick() { draw(); raf = v.paused ? 0 : requestAnimationFrame(tick); }
  function state() {
    const on = !v.paused && !v.ended;
    box.classList.toggle("playing", on); play.setAttribute("aria-label", on ? "Pause the film" : "Play the film");
    if (on && !raf) raf = requestAnimationFrame(tick);
  }
  const start = () => { box.classList.remove("waiting"); end.hidden = true; return v.play(); };
  const toggle = () => v.paused || v.ended ? start().catch(() => {}) : v.pause();
  const wait = () => { v.poster = "img/about/poster.webp"; box.classList.add("waiting"); };

  for (const e of ["play", "pause", "ended"]) v.addEventListener(e, state);
  v.addEventListener("loadedmetadata", () => { seek.max = v.duration; });
  v.addEventListener("seeked", draw);
  v.addEventListener("ended", () => { draw(); end.hidden = false; });
  v.addEventListener("click", toggle); play.addEventListener("click", toggle); $(".fp-start").addEventListener("click", toggle);
  $(".fp-again").addEventListener("click", () => { v.currentTime = 0; start().catch(() => {}); play.focus({ preventScroll: true }); });
  seek.addEventListener("pointerdown", () => { dragging = true; }); addEventListener("pointerup", () => { dragging = false; });
  seek.addEventListener("input", () => { end.hidden = true; box.classList.remove("waiting"); v.currentTime = +seek.value; });
  if (box.requestFullscreen) full.addEventListener("click", () => document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen());
  else full.hidden = true;                       // iPhone: only a bare video can fill the screen, and that would lose the words

  // it starts by itself (there is no sound), unless the visitor asked for less motion or the browser says no
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) wait();
  else start().catch(wait);
})();
