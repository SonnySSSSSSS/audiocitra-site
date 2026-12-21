/* Audio Citra lab toys — part A (receipt, windows, freeze, math, undo, thermostat, fax, distance, tula)
 * Registers onto window.acToys only. Scoped CSS injected once with .act-a- prefix.
 * All toys fit inside 260x195px (no clipped captions at 250px), clean up on ctx.signal abort, and respect ctx.reduced.
 */
(function () {
  'use strict';

  var STYLE_ID = 'ac-toys-a-style';

  var CSS = [
    '.act-a{box-sizing:border-box;position:relative;width:100%;max-width:270px;max-height:195px;overflow:hidden;font:700 12px/1.3 "LabType",sans-serif;color:#ece9f2;user-select:none}',
    '.act-a *{box-sizing:border-box}',
    '.act-a-mono{font-family:"LabType",sans-serif}',

    /* 1. receipt — brushed-metal thermal printer slot + creased cream thermal paper */
    '.act-a-rcpt-wrap{display:flex;flex-direction:column;align-items:center;padding:3px 2px 2px;height:190px;overflow:hidden;background:transparent}',
    '.act-a-rcpt-bezel{width:214px;height:13px;border-radius:4px 4px 6px 6px;background:linear-gradient(180deg,#524c5c 0%,#342f3d 48%,#221f28 100%);border:1px solid #16131c;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 3px 6px rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center;padding-bottom:2px;position:relative;z-index:3;flex:none}',
    '.act-a-rcpt-slot{width:194px;height:4px;background:#0a090d;border-radius:2px;box-shadow:inset 0 2px 3px #000}',
    '.act-a-rcpt-led{position:absolute;right:8px;top:4px;width:4px;height:4px;border-radius:50%;background:#66e08a;box-shadow:0 0 5px #66e08a}',
    '.act-a-rcpt-paper{width:206px;background:linear-gradient(180deg,#d8ceba 0%,#f7f1e4 8%,#efe8d7 55%,#f4ede0 88%,#e4dac5 100%);color:#1f1a14;font:400 13px/1.05 "LabPrint",monospace;padding:4px 8px 10px;position:relative;top:-3px;transform-origin:top center;box-shadow:0 10px 20px rgba(0,0,0,.62),inset 1px 0 0 rgba(255,255,255,.6),inset -1px 0 0 rgba(0,0,0,.08);clip-path:polygon(0 0,100% 0,100% 96%,95% 100%,90% 96%,85% 100%,80% 96%,75% 100%,70% 96%,65% 100%,60% 96%,55% 100%,50% 96%,45% 100%,40% 96%,35% 100%,30% 96%,25% 100%,20% 96%,15% 100%,10% 96%,5% 100%,0 96%);animation:act-a-unfurl .85s cubic-bezier(.22,.85,.3,1) both}',
    '.act-a-rcpt-hdr{text-align:center;font-weight:400;letter-spacing:.06em;font-size:15px;line-height:1;border-bottom:1px dashed #7f7462;padding-bottom:2px;margin-bottom:2px;color:#2e261e}',
    '.act-a-rcpt-sub{text-align:center;font-size:13px;line-height:1;letter-spacing:.02em;color:#6e6353;margin:-1px 0 3px}',
    '.act-a-rcpt-line{font-weight:400;font-size:13px;color:#2c251d;margin:1px 0;white-space:normal;word-break:break-word;line-height:1.05}',
    '.act-a-rcpt-row{display:flex;justify-content:space-between;gap:6px;margin:1px 0;font-size:13px;line-height:1.05;color:#3d342a}',
    '.act-a-rcpt-row b{font-weight:400;color:#1b1611}',
    '.act-a-rcpt-sav{margin-top:3px;padding:2px 4px;border-top:1px dashed #7f7462;border-bottom:1px dashed #7f7462;background:rgba(154,48,28,.07);display:flex;flex-direction:column;gap:0;font-weight:400;color:#8a2816;line-height:1.05;font-size:13px}',
    '.act-a-rcpt-bar{margin:4px auto 0;height:10px;width:82%;background:repeating-linear-gradient(90deg,#1e1a15 0 2px,transparent 2px 3.5px,#1e1a15 3.5px 4.5px,transparent 4.5px 7px,#1e1a15 7px 9.5px,transparent 9.5px 11px);opacity:.85}',
    '.act-a-rcpt-foot{text-align:center;font-size:13px;line-height:1;letter-spacing:.04em;margin-top:2px;color:#5c5244;font-weight:400}',
    '@keyframes act-a-unfurl{0%{transform:translateY(-92%) scaleY(.88);opacity:.15}65%{transform:translateY(3%) scaleY(1);opacity:1}100%{transform:translateY(0) scaleY(1);opacity:1}}',
    '.act-a-red .act-a-rcpt-paper{animation:none}',

    /* 2. windows — brushed dark DAW chassis with cascading mini plugin windows */
    '.act-a-win-stage{position:relative;height:186px;width:100%;overflow:hidden;border-radius:8px;background:radial-gradient(120% 90% at 20% 0%,#262133 0%,#14111a 78%);border:1px solid #3c344a;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 4px 14px rgba(0,0,0,.5)}',
    '.act-a-win{position:absolute;width:146px;border-radius:5px;border:1px solid #59506b;background:linear-gradient(180deg,#231f2e 0%,#16131d 100%);box-shadow:0 8px 18px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.12);overflow:hidden;opacity:0;transform:translate(-6px,-6px) scale(.95);animation:act-a-win-in .24s ease-out forwards}',
    '.act-a-win.is-active{border-color:#c9963b;box-shadow:0 10px 22px rgba(0,0,0,.8),0 0 0 1px rgba(232,176,74,.25),inset 0 1px 0 rgba(255,236,190,.2)}',
    '.act-a-win-bar{display:flex;align-items:center;justify-content:space-between;padding:3px 6px;background:linear-gradient(180deg,#3d354d 0%,#272233 100%);border-bottom:1px solid #16131c;font:700 9.5px/1.15 "LabType",sans-serif;letter-spacing:.03em;color:#f3effa;text-shadow:0 1px 0 rgba(0,0,0,.6)}',
    '.act-a-win-dots{display:flex;gap:3px;flex:none}',
    '.act-a-win-dots i{width:5px;height:5px;border-radius:50%;background:#6b627b;display:block;box-shadow:inset 0 1px 1px rgba(0,0,0,.4)}',
    '.act-a-win-dots i:first-child{background:#e06a53}',
    '.act-a-win-dots i:nth-child(2){background:#e2b254}',
    '.act-a-win-body{padding:5px 6px;display:flex;align-items:center;gap:5px;background:linear-gradient(180deg,#120f17 0%,#1a1622 100%)}',
    '.act-a-win-wave{flex:1;height:20px;display:block;background:repeating-linear-gradient(0deg,transparent 0 4px,rgba(255,255,255,.04) 4px 5px);border-radius:2px}',
    '.act-a-win-tag{font:700 8px/1 "LabType",sans-serif;letter-spacing:.05em;color:#e8b04a;background:rgba(232,176,74,.14);border:1px solid rgba(232,176,74,.32);padding:2px 4px;border-radius:3px;flex:none}',
    '.act-a-win-tag.is-old{color:#9a90ac;background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1)}',
    '.act-a-win-prop{position:absolute;left:7px;bottom:6px;z-index:10;background:linear-gradient(180deg,#2e2538 0%,#1e1826 100%);border:1px solid #d46b57;border-radius:4px;padding:3px 7px;font:700 9.5px/1.2 "LabType",sans-serif;letter-spacing:.03em;color:#f7d9d2;box-shadow:0 5px 12px rgba(0,0,0,.65);opacity:0;transform:translateY(5px);animation:act-a-win-in .3s ease-out 1.15s forwards}',
    '.act-a-win-prop b{color:#f0bc5e}',
    '@keyframes act-a-win-in{to{opacity:1;transform:translate(0,0) scale(1)}}',
    '.act-a-red .act-a-win,.act-a-red .act-a-win-prop{animation:none;opacity:1;transform:none}',

    /* 3. freeze — frosted glass rack faceplate + sticky note */
    '.act-a-frz-wrap{position:relative;height:178px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:8px;background:radial-gradient(115% 85% at 50% 35%,#223a4e 0%,#121d27 70%,#0b1218 100%);border:1px solid #486b88;box-shadow:inset 0 1px 0 rgba(210,242,255,.25),inset 0 -8px 20px rgba(0,0,0,.45),0 6px 16px rgba(0,0,0,.55);overflow:hidden;padding:10px 12px;text-align:center}',
    '.act-a-frz-screw{position:absolute;width:6px;height:6px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#b7d2e6,#4c6273 70%);border:1px solid #20313f;z-index:6}',
    '.act-a-frz-screw.tl{left:6px;top:6px}.act-a-frz-screw.tr{right:6px;top:6px}.act-a-frz-screw.bl{left:6px;bottom:6px}.act-a-frz-screw.br{right:6px;bottom:6px}',
    '.act-a-frz-badge{position:relative;z-index:2;font:700 8.5px/1 "LabType",sans-serif;letter-spacing:.12em;color:#a9dcf5;border:1px solid rgba(169,220,245,.35);background:rgba(15,30,42,.65);padding:2px 6px;border-radius:3px;margin-bottom:7px}',
    '.act-a-frz-text{position:relative;z-index:2;font:700 17px/1.12 "LabType",sans-serif;letter-spacing:.03em;color:#edf9ff;text-shadow:0 0 12px rgba(155,222,255,.6),0 2px 0 #163144}',
    '.act-a-frz-sub{position:relative;z-index:2;margin-top:6px;font:700 9px/1.2 "LabType",sans-serif;color:#a2d1ea;letter-spacing:.08em;text-transform:uppercase}',
    '.act-a-frz-note{position:relative;z-index:5;margin-top:9px;padding:4px 8px;background:linear-gradient(180deg,#fcf3d4 0%,#f0e1b1 100%);color:#2a2219;border:1px solid #c7b588;border-radius:2px;font:700 10.5px/1.2 "LabHand",cursive;transform:rotate(-1.8deg);box-shadow:0 5px 12px rgba(0,0,0,.48);opacity:0;animation:act-a-frz-note-in .45s ease-out 1.1s forwards}',
    '@keyframes act-a-frz-note-in{from{opacity:0;transform:rotate(-3deg) translateY(6px)}to{opacity:1;transform:rotate(-1.8deg) translateY(0)}}',
    '.act-a-frz-ice{position:absolute;inset:0;pointer-events:none;z-index:3;background:linear-gradient(135deg,rgba(220,246,255,.32) 0%,transparent 32%,rgba(165,225,255,.16) 66%,rgba(225,248,255,.34) 100%);opacity:0;animation:act-a-frost 1.1s ease-out .1s forwards}',
    '.act-a-frz-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;opacity:0;animation:act-a-frost 1.2s ease-out .25s forwards}',
    '@keyframes act-a-frost{to{opacity:1}}',
    '.act-a-red .act-a-frz-ice,.act-a-red .act-a-frz-svg,.act-a-red .act-a-frz-note{animation:none;opacity:1}',

    /* 4. math — oak-framed slate chalkboard with chalk dust & wooden tray */
    '.act-a-mth-board{height:180px;border-radius:8px;background:radial-gradient(120% 90% at 30% 15%,#2e4234 0%,#1a271f 68%,#121b15 100%);border:5px solid #6b4f33;box-shadow:inset 0 2px 12px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.07),0 6px 14px rgba(0,0,0,.55);padding:10px 12px 16px;font:700 12px/1.38 "LabHand",cursive;color:#f1f5ed;position:relative;overflow:hidden}',
    '.act-a-mth-board::before{content:"";position:absolute;inset:0;background:radial-gradient(60% 45% at 72% 35%,rgba(255,255,255,.05),transparent 70%);pointer-events:none}',
    '.act-a-mth-line{opacity:0;transform:translateX(-4px);animation:act-a-chalk .35s ease-out forwards;position:relative;z-index:1;white-space:normal;word-break:break-word;text-shadow:0 0 1px rgba(255,255,255,.35)}',
    '.act-a-mth-head{font-size:16px;font-weight:700;color:#fff9dc;margin-bottom:2px;letter-spacing:.03em}',
    '.act-a-mth-ok{margin-top:6px;display:inline-block;white-space:normal;line-height:1.25;font-size:10.5px;padding:3px 7px;border:1.5px dashed #cdebb8;border-radius:4px;background:rgba(190,235,170,.08);color:#d8f2c7;font-weight:700;letter-spacing:.02em}',
    '.act-a-mth-tray{position:absolute;left:10px;right:10px;bottom:0;height:6px;border-radius:2px 2px 0 0;background:linear-gradient(180deg,#8b6d4c,#5c452d);box-shadow:0 -1px 3px rgba(0,0,0,.5)}',
    '.act-a-mth-chalk{position:absolute;right:22px;bottom:6px;width:24px;height:4px;border-radius:2px;background:linear-gradient(180deg,#f9f6ee,#d4cec2);transform:rotate(-3deg);box-shadow:0 1px 2px rgba(0,0,0,.5)}',
    '.act-a-mth-eraser{position:absolute;left:18px;bottom:6px;width:28px;height:7px;border-radius:2px;background:linear-gradient(180deg,#3d3630 0%,#3d3630 55%,#7c6248 55%,#5c4631 100%);box-shadow:0 1px 2px rgba(0,0,0,.6)}',
    '@keyframes act-a-chalk{to{opacity:1;transform:translateX(0)}}',
    '.act-a-red .act-a-mth-line{animation:none;opacity:1;transform:none}',

    /* 5. undo — tactile torn cream studio track sheet with tilted eraser (UNDO) & pencil (REDO) */
    '.act-a-undo-wrap{position:relative;height:190px;width:100%;display:flex;align-items:center;justify-content:center;padding:2px 2px 6px;background:transparent}',
    '.act-a-undo-sheet{position:relative;width:100%;height:180px;padding:9px 11px 16px 26px;background-color:#f6eedc;background-image:linear-gradient(90deg,transparent 19px,rgba(204,76,72,.45) 19px,rgba(204,76,72,.45) 20px,transparent 20px),repeating-linear-gradient(180deg,transparent 0 19px,rgba(82,134,196,.28) 19px,rgba(82,134,196,.28) 20px),linear-gradient(172deg,#faf4e6 0%,#f2e8d2 62%,#e8dcc0 100%);color:#231e19;box-shadow:0 8px 18px rgba(0,0,0,.45),0 1px 0 rgba(255,255,255,.7) inset;clip-path:polygon(0 0,100% 0,100% 93%,96% 97%,92% 94%,88% 99%,83% 95%,78% 100%,73% 95%,68% 99%,62% 94%,57% 98%,51% 94%,46% 99%,40% 95%,35% 98%,29% 94%,24% 99%,18% 95%,12% 98%,6% 94%,0 98%);display:flex;flex-direction:column;justify-content:flex-start;overflow:hidden}',
    '.act-a-undo-hole{position:absolute;left:6px;width:8px;height:8px;border-radius:50%;background:rgba(20,16,24,.78);box-shadow:inset 0 1px 2px rgba(0,0,0,.8),0 1px 0 rgba(255,255,255,.45)}',
    '.act-a-undo-hole.h1{top:26px}.act-a-undo-hole.h2{top:86px}.act-a-undo-hole.h3{top:144px}',
    '.act-a-undo-hdr{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin-bottom:2px;position:relative;z-index:2}',
    '.act-a-undo-title{font:700 9.5px/1 "LabType",sans-serif;letter-spacing:.11em;text-transform:uppercase;color:#3d5878}',
    '.act-a-undo-count{font:700 9.5px/1.1 "LabHand",cursive;color:#b82a20;text-align:right;transform:rotate(-2deg)}',
    '.act-a-undo-trace{width:100%;height:50px;display:block;margin:2px 0 2px;position:relative;z-index:2;transition:opacity .25s ease}',
    '.act-a-undo-prose{position:relative;z-index:2;font:700 12.5px/1.28 "LabHand",cursive;color:#231c15;margin:1px 0 0;transition:opacity .25s ease,transform .25s ease}',
    '.act-a-undo-prose.is-gone{opacity:.28;text-decoration:line-through;text-decoration-color:#b82a20;text-decoration-thickness:2px;transform:translateX(-2px)}',
    '.act-a-undo-tools{position:relative;z-index:4;margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between;gap:8px;padding:0 2px 6px}',
    /* Real-looking tilted pink eraser (UNDO) */
    '.act-a-undo-eraser{appearance:none;border:0;padding:0;background:transparent;cursor:pointer;position:relative;width:82px;height:30px;transform:rotate(-10deg);transform-origin:center;transition:transform .14s ease,opacity .15s ease,filter .15s ease;filter:drop-shadow(0 5px 5px rgba(25,18,12,.38))}',
    '.act-a-undo-eraser:hover:not(:disabled),.act-a-undo-eraser:focus-visible:not(:disabled){transform:rotate(-13deg) translateY(-2px);outline:none}',
    '.act-a-undo-eraser:active:not(:disabled){transform:rotate(-8deg) translateY(1px)}',
    '.act-a-undo-eraser:disabled{opacity:.42;cursor:default;filter:grayscale(.35) drop-shadow(0 2px 2px rgba(0,0,0,.2))}',
    '.act-a-undo-eraser-body{display:flex;align-items:stretch;width:100%;height:100%;border-radius:4px 6px 5px 4px;overflow:hidden;border:1.5px solid #8a3a45;background:linear-gradient(180deg,#f7a6b2 0%,#e9788b 62%,#cf5a6e 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.55)}',
    '.act-a-undo-eraser-cap{width:22px;flex:none;background:linear-gradient(180deg,#5a85b8 0%,#3c618e 65%,#2b4668 100%);border-right:1.5px solid #263b56}',
    '.act-a-undo-eraser-lbl{flex:1;display:flex;align-items:center;justify-content:center;font:700 10.5px/1 "LabType",sans-serif;letter-spacing:.12em;color:#5a1924;text-shadow:0 1px 0 rgba(255,220,226,.55)}',
    /* Real-looking tilted wooden pencil (REDO) */
    '.act-a-undo-pencil{appearance:none;border:0;padding:0;background:transparent;cursor:pointer;position:relative;width:118px;height:20px;transform:rotate(6deg);transform-origin:center;transition:transform .14s ease,opacity .15s ease,filter .15s ease;filter:drop-shadow(0 5px 4px rgba(25,18,12,.38))}',
    '.act-a-undo-pencil:hover:not(:disabled),.act-a-undo-pencil:focus-visible:not(:disabled){transform:rotate(9deg) translateY(-2px);outline:none}',
    '.act-a-undo-pencil:active:not(:disabled){transform:rotate(4deg) translateY(1px)}',
    '.act-a-undo-pencil:disabled{opacity:.42;cursor:default;filter:grayscale(.35) drop-shadow(0 2px 2px rgba(0,0,0,.2))}',
    '.act-a-undo-pencil-body{display:flex;align-items:center;width:100%;height:100%}',
    '.act-a-undo-pencil-tip{width:0;height:0;border-top:8px solid transparent;border-bottom:8px solid transparent;border-right:18px solid #d9b583;position:relative;flex:none}',
    '.act-a-undo-pencil-tip::before{content:"";position:absolute;left:0;top:-2.5px;border-top:2.5px solid transparent;border-bottom:2.5px solid transparent;border-right:6px solid #2b2724}',
    '.act-a-undo-pencil-shaft{flex:1;height:16px;background:linear-gradient(180deg,#f6c945 0%,#eab427 42%,#c99316 100%);border-top:1px solid #966b0c;border-bottom:1px solid #755206;display:flex;align-items:center;justify-content:center;font:700 9.5px/1 "LabType",sans-serif;letter-spacing:.14em;color:#4a3304}',
    '.act-a-undo-pencil-ferrule{width:11px;height:16px;flex:none;background:linear-gradient(180deg,#e0e4e8 0%,#a7aeb6 55%,#777e85 100%);border:1px solid #595e63;border-left:0}',
    '.act-a-undo-pencil-end{width:10px;height:14px;flex:none;border-radius:0 4px 4px 0;background:linear-gradient(180deg,#f29aa7 0%,#d96b7e 100%);border:1px solid #8a3a45;border-left:0}',

    /* 6. thermostat — inked vintage comic caricature closeup + calibrated analog meter */
    '.act-a-thm-wrap{display:flex;align-items:center;justify-content:center;height:190px;width:100%;padding:0;background:transparent;cursor:pointer;outline:none}',
    '.act-a-thm-wrap:focus-visible{filter:drop-shadow(0 0 4px rgba(255,180,90,.85))}',
    '.act-a-thm-svg{width:100%;max-width:264px;height:188px;display:block;flex:none}',
    '.act-a-thm-needle{transform-origin:201px 118px;transition:transform .42s cubic-bezier(.34,1.35,.5,1)}',
    '.act-a-red .act-a-thm-needle{transition:none}',

    /* 7. fax — static img of Bender with the Robot Devil on his shoulder */
    '.act-a-fax-wrap{display:flex;align-items:center;justify-content:center;height:190px;width:100%;padding:0;background:transparent;overflow:hidden}',
    '.act-a-fax-img{height:190px;width:auto;display:block;clip-path:inset(0 0 0 2.3%)}',

    /* 8. distance — moody studio stage perspective */
    '.act-a-dst-stage{position:relative;height:180px;border-radius:8px;background:linear-gradient(180deg,#14182a 0%,#261f35 58%,#191522 59%,#0f0d14 100%);border:1px solid #3c3450;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 16px rgba(0,0,0,.55);overflow:hidden}',
    '.act-a-dst-horizon{position:absolute;left:0;right:0;top:58%;height:1px;background:linear-gradient(90deg,transparent,rgba(232,176,74,.45),transparent)}',
    '.act-a-dst-persp{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '.act-a-dst-singer{position:absolute;left:50%;top:58%;transform-origin:50% 100%;animation:act-a-recede 2s cubic-bezier(.35,.08,.3,1) both}',
    '@keyframes act-a-recede{0%{transform:translate(-50%,-100%) scale(1.22)}100%{transform:translate(-50%,-100%) scale(.3)}}',
    '.act-a-dst-bub{position:absolute;right:10px;top:14px;background:#f2eef9;color:#1a1524;font:700 10.5px/1.18 "LabHand",cursive;padding:5px 9px;border-radius:10px;box-shadow:0 5px 14px rgba(0,0,0,.5);opacity:0;transform:translateY(5px) scale(.9);animation:act-a-bub-in .35s ease-out .8s forwards}',
    '.act-a-dst-bub::after{content:"";position:absolute;left:12px;bottom:-4px;width:8px;height:8px;background:#f2eef9;transform:rotate(45deg)}',
    '.act-a-dst-bub2{position:absolute;left:10px;top:44px;max-width:132px;background:#f9e9c8;color:#241b0f;font:700 10.5px/1.2 "LabHand",cursive;padding:5px 9px;border-radius:10px;box-shadow:0 5px 14px rgba(0,0,0,.5);opacity:0;transform:translateY(5px) scale(.9);animation:act-a-bub-in .38s ease-out 1.45s forwards}',
    '.act-a-dst-bub2::after{content:"";position:absolute;right:14px;bottom:-4px;width:8px;height:8px;background:#f9e9c8;transform:rotate(45deg)}',
    '@keyframes act-a-bub-in{to{opacity:1;transform:translateY(0) scale(1)}}',
    '.act-a-red .act-a-dst-singer{animation:none;transform:translate(-50%,-100%) scale(.3)}',
    '.act-a-red .act-a-dst-bub,.act-a-red .act-a-dst-bub2{animation:none;opacity:1;transform:none}',

    /* 9. tula — walnut/brass analog VU meter peeking in with wrapped punchline */
    '.act-a-tul-stage{position:relative;height:186px;border-radius:8px;background:radial-gradient(120% 90% at 30% 20%,#241f2e 0%,#14111a 72%,#0d0b12 100%);border:1px solid #3c344a;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 16px rgba(0,0,0,.55);overflow:hidden;padding:10px 10px 10px 12px;display:flex;flex-direction:column;justify-content:space-between}',
    '.act-a-tul-meter{position:absolute;right:-6px;top:14px;width:118px;height:96px;transform-origin:100% 60%;animation:act-a-peek 2.1s cubic-bezier(.34,.1,.3,1) forwards;z-index:1}',
    '.act-a-tul-needle{transform-origin:59px 72px;animation:act-a-nod-n 2.4s ease-in-out forwards}',
    '.act-a-tul-cap{position:relative;z-index:2;font:700 10.5px/1.25 "LabHand",cursive;color:#cbc3da;max-width:122px;opacity:0;animation:act-a-bub-in .35s ease-out .4s forwards}',
    '.act-a-tul-cap2{position:relative;z-index:2;font:700 10.5px/1.24 "LabHand",cursive;color:#f5d592;background:rgba(20,16,26,.82);border:1px solid rgba(232,176,74,.38);border-radius:5px;padding:5px 7px;width:100%;white-space:normal;word-break:break-word;box-shadow:0 4px 10px rgba(0,0,0,.45);opacity:0;animation:act-a-bub-in .38s ease-out 1.25s forwards}',
    '@keyframes act-a-peek{0%{transform:translateX(84px) rotate(12deg)}30%{transform:translateX(0) rotate(-3deg)}55%{transform:translateX(-4px) rotate(-5deg)}78%{transform:translateX(-1px) rotate(2deg)}100%{transform:translateX(0) rotate(-2deg)}}',
    '@keyframes act-a-nod-n{0%,22%{transform:rotate(-28deg)}42%{transform:rotate(14deg)}62%{transform:rotate(-6deg)}82%{transform:rotate(20deg)}100%{transform:rotate(12deg)}}',
    '.act-a-red .act-a-tul-meter{animation:none;transform:translateX(0) rotate(-2deg)}',
    '.act-a-red .act-a-tul-needle{animation:none;transform:rotate(12deg)}',
    '.act-a-red .act-a-tul-cap,.act-a-red .act-a-tul-cap2{animation:none;opacity:1;transform:none}'
  ].join('\n');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.setAttribute('data-ac-toys', 'a');
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function makeRoot(host, ctx) {
    ensureStyle();
    var el = document.createElement('div');
    el.className = 'act-a' + (ctx && ctx.reduced ? ' act-a-red' : '');
    host.appendChild(el);
    return el;
  }

  function setTimer(ctx, fn, ms) {
    var id = window.setTimeout(fn, ms);
    if (ctx && ctx.signal) {
      ctx.signal.addEventListener('abort', function () {
        window.clearTimeout(id);
      }, { once: true });
    }
    return id;
  }

  var toys = {
    receipt: function (host, ctx) {
      var root = makeRoot(host, ctx);
      root.innerHTML =
        '<div class="act-a-rcpt-wrap">' +
          '<div class="act-a-rcpt-bezel"><div class="act-a-rcpt-slot"></div><span class="act-a-rcpt-led"></span></div>' +
          '<div class="act-a-rcpt-paper" role="img" aria-label="Spanda thermal receipt">' +
            '<div class="act-a-rcpt-hdr">SPANDA AUDIO MART</div>' +
            '<div class="act-a-rcpt-sub">THERMAL RECEIPT · #0042</div>' +
            '<div class="act-a-rcpt-row"><span>Came for one thing</span><b>$5.99</b></div>' +
            '<div class="act-a-rcpt-line">Left with 7 overpriced gold SPDIF cables</div>' +
            '<div class="act-a-rcpt-row"><span>Sub-total</span><b>$1,499.00</b></div>' +
            '<div class="act-a-rcpt-sav"><span>Savings:</span><span>Prepare for berating by wife</span></div>' +
            '<div class="act-a-rcpt-bar"></div>' +
            '<div class="act-a-rcpt-foot">NO REFUNDS ON VIBES</div>' +
          '</div>' +
        '</div>';
    },

    windows: function (host, ctx) {
      var root = makeRoot(host, ctx);
      var stage = document.createElement('div');
      stage.className = 'act-a-win-stage';
      var names = [
        'Snare',
        'Snare 2',
        'Snare FINAL',
        'Snare FINAL REAL',
        'Definitely Snare'
      ];
      names.forEach(function (label, i) {
        var isLast = i === names.length - 1;
        var w = document.createElement('div');
        w.className = 'act-a-win' + (isLast ? ' is-active' : '');
        w.style.left = (6 + i * 22) + 'px';
        w.style.top = (6 + i * 23) + 'px';
        w.style.zIndex = String(i + 1);
        if (!(ctx && ctx.reduced)) w.style.animationDelay = (i * 0.14) + 's';
        w.innerHTML =
          '<div class="act-a-win-bar">' +
            '<span>' + label + '</span>' +
            '<span class="act-a-win-dots"><i></i><i></i><i></i></span>' +
          '</div>' +
          '<div class="act-a-win-body">' +
            '<svg class="act-a-win-wave" viewBox="0 0 90 20" aria-hidden="true">' +
              '<path d="M0 10 L10 10 L14 3 L19 17 L24 5 L29 14 L34 8 L40 12 L48 10 L90 10" fill="none" stroke="' +
              (isLast ? '#f0bc5e' : '#8e84a6') +
              '" stroke-width="1.5" stroke-linejoin="round"/>' +
            '</svg>' +
            '<span class="act-a-win-tag' + (isLast ? '' : ' is-old') + '">' + (isLast ? 'ACTIVE' : 'OLD') + '</span>' +
          '</div>';
        stage.appendChild(w);
      });
      var prop = document.createElement('div');
      prop.className = 'act-a-win-prop';
      prop.innerHTML = '<b>Source:</b> hi-hat.wav';
      stage.appendChild(prop);
      root.appendChild(stage);
    },

    freeze: function (host, ctx) {
      var root = makeRoot(host, ctx);
      root.innerHTML =
        '<div class="act-a-frz-wrap">' +
          '<span class="act-a-frz-screw tl"></span><span class="act-a-frz-screw tr"></span>' +
          '<span class="act-a-frz-screw bl"></span><span class="act-a-frz-screw br"></span>' +
          '<div class="act-a-frz-badge">CRYO-FREEZE · MK II</div>' +
          '<div class="act-a-frz-text">CPU temperature<br>unaffected</div>' +
          '<div class="act-a-frz-sub">track frozen · fans still loud</div>' +
          '<div class="act-a-frz-note">Could you freeze my electric bill too?</div>' +
          '<div class="act-a-frz-ice"></div>' +
          '<svg class="act-a-frz-svg" viewBox="0 0 260 178" aria-hidden="true">' +
            '<path d="M0 0 L46 20 L30 50 M260 0 L212 24 L228 58 M0 178 L38 148 L70 162 M260 178 L216 144 L188 164" ' +
              'fill="none" stroke="rgba(225,248,255,.6)" stroke-width="1.3"/>' +
            '<path d="M18 0 L12 24 L28 32 M240 0 L248 28 L230 38 M0 88 L22 94 L12 110 M260 92 L238 100 L248 118" ' +
              'fill="none" stroke="rgba(195,236,255,.42)" stroke-width="1"/>' +
          '</svg>' +
        '</div>';
    },

    math: function (host, ctx) {
      var root = makeRoot(host, ctx);
      var lines = [
        { t: '3! = 6', c: 'act-a-mth-head' },
        { t: '6 ÷ 1 café = 6 vibes', c: '' },
        { t: '6 × 0.00 dB = 6?', c: '' },
        { t: '∴ 3! = 6  (Q.E.D.)', c: '' },
        { t: 'Note to self: apply for math PhD', c: 'act-a-mth-ok' }
      ];
      var html = '<div class="act-a-mth-board">';
      lines.forEach(function (item, i) {
        var d = ctx && ctx.reduced ? 0 : (i === lines.length - 1 ? 1.15 : i * 0.22);
        html += '<div class="act-a-mth-line ' + item.c + '" style="animation-delay:' + d + 's">' + item.t + '</div>';
      });
      html += '<div class="act-a-mth-tray"></div><div class="act-a-mth-eraser"></div><div class="act-a-mth-chalk"></div></div>';
      root.innerHTML = html;
    },

    undo: function (host, ctx) {
      var root = makeRoot(host, ctx);
      var clauses = ['I added a filter.', 'Then 21 more.'];
      var count = clauses.length;
      var restoreId = null;
      var listenOpts = ctx && ctx.signal ? { signal: ctx.signal } : undefined;

      root.innerHTML =
        '<div class="act-a-undo-wrap">' +
          '<div class="act-a-undo-sheet">' +
            '<span class="act-a-undo-hole h1" aria-hidden="true"></span>' +
            '<span class="act-a-undo-hole h2" aria-hidden="true"></span>' +
            '<span class="act-a-undo-hole h3" aria-hidden="true"></span>' +
            '<div class="act-a-undo-hdr">' +
              '<span class="act-a-undo-title">GĀLANA · TRACK SHEET</span>' +
              '<span class="act-a-undo-count"></span>' +
            '</div>' +
            '<svg class="act-a-undo-trace" viewBox="0 0 220 50" aria-hidden="true">' +
              /* faint grid axis */
              '<line x1="2" y1="30" x2="218" y2="30" stroke="rgba(61,88,120,.35)" stroke-width="1" stroke-dasharray="3 3"/>' +
              /* 1st filter curve */
              '<path class="act-a-undo-f1" d="M2 30 C16 30,22 10,36 10 C50 10,56 30,72 30" fill="none" stroke="#2c4f7a" stroke-width="2" stroke-linecap="round"/>' +
              /* 21 more chaotic filter peaks */
              '<path class="act-a-undo-f2" d="M72 30 C78 14,82 42,88 18 C94 6,99 38,105 14 C111 44,116 8,122 28 C128 10,133 42,139 16 C145 4,151 36,158 14 C164 42,170 9,176 26 C182 8,188 40,196 18 C202 10,208 32,218 28" fill="none" stroke="#2c4f7a" stroke-width="1.6" stroke-linecap="round"/>' +
              /* red pencil scribble annotations */
              '<path class="act-a-undo-scr" d="M30 8 C38 4,44 12,35 15 M78 6 L96 42 M118 4 C132 10,144 3,156 12 M168 44 C180 34,196 46,208 38" fill="none" stroke="#c82d23" stroke-width="1.6" stroke-linecap="round" opacity=".82"/>' +
              '<text x="148" y="45" font-family="LabHand,cursive" font-size="9" font-weight="700" fill="#c82d23" class="act-a-undo-scribble-lbl">×22!</text>' +
            '</svg>' +
            '<div class="act-a-undo-prose"></div>' +
            '<div class="act-a-undo-tools">' +
              '<button type="button" class="act-a-undo-eraser" data-act="undo" aria-label="Undo">' +
                '<span class="act-a-undo-eraser-body">' +
                  '<span class="act-a-undo-eraser-cap"></span>' +
                  '<span class="act-a-undo-eraser-lbl">UNDO</span>' +
                '</span>' +
              '</button>' +
              '<button type="button" class="act-a-undo-pencil" data-act="redo" aria-label="Redo">' +
                '<span class="act-a-undo-pencil-body">' +
                  '<span class="act-a-undo-pencil-tip"></span>' +
                  '<span class="act-a-undo-pencil-shaft">REDO</span>' +
                  '<span class="act-a-undo-pencil-ferrule"></span>' +
                  '<span class="act-a-undo-pencil-end"></span>' +
                '</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      var prose = root.querySelector('.act-a-undo-prose');
      var stat = root.querySelector('.act-a-undo-count');
      var f1 = root.querySelector('.act-a-undo-f1');
      var f2 = root.querySelector('.act-a-undo-f2');
      var scr = root.querySelector('.act-a-undo-scr');
      var scrLbl = root.querySelector('.act-a-undo-scribble-lbl');
      var undoBtn = root.querySelector('[data-act="undo"]');
      var redoBtn = root.querySelector('[data-act="redo"]');

      function clearRestore() {
        if (restoreId !== null) {
          window.clearTimeout(restoreId);
          restoreId = null;
        }
      }

      if (ctx && ctx.signal) {
        ctx.signal.addEventListener('abort', clearRestore, { once: true });
      }

      function render(note) {
        if (count === 0) {
          prose.textContent = 'Nothing left.';
          prose.classList.add('is-gone');
          f1.style.opacity = '0.18';
          f2.style.opacity = '0.12';
          scr.style.opacity = '0.15';
          scrLbl.textContent = '0';
        } else if (count === 1) {
          prose.textContent = clauses[0];
          prose.classList.remove('is-gone');
          f1.style.opacity = '1';
          f2.style.opacity = '0.16';
          scr.style.opacity = '0.25';
          scrLbl.textContent = '×1';
        } else {
          prose.textContent = clauses.slice(0, count).join(' ');
          prose.classList.remove('is-gone');
          f1.style.opacity = '1';
          f2.style.opacity = '1';
          scr.style.opacity = '0.82';
          scrLbl.textContent = '×22!';
        }
        stat.textContent = note || (count === clauses.length ? '22 filters active' : count + ' of ' + clauses.length + ' kept');
        undoBtn.disabled = count === 0;
        redoBtn.disabled = count === clauses.length;
      }

      function scheduleAutoRestore() {
        clearRestore();
        if (count < clauses.length) {
          restoreId = setTimer(ctx, function () {
            restoreId = null;
            count = clauses.length;
            render('I can quit whenever I want.');
          }, 1350);
        }
      }

      render();

      undoBtn.addEventListener('click', function () {
        if (count <= 0) return;
        count -= 1;
        render(count === 1 ? 'Removed 21 filters' : 'Removed last filter');
        scheduleAutoRestore();
      }, listenOpts);

      redoBtn.addEventListener('click', function () {
        if (count >= clauses.length) return;
        count += 1;
        render(count === clauses.length ? 'I can quit whenever I want.' : 'Restored filter');
        scheduleAutoRestore();
      }, listenOpts);
    },

    thermostat: function (host, ctx) {
      var root = makeRoot(host, ctx);
      var dadId = null;
      root.innerHTML =
        '<div class="act-a-thm-wrap" role="button" tabindex="0" aria-label="Furious comic dad pointing at analog meter, tap to bump level">' +
          '<svg class="act-a-thm-svg" viewBox="0 0 264 188" aria-hidden="true">' +
            '<defs>' +
              '<radialGradient id="act-a-cm-bg" cx="42%" cy="48%" r="65%">' +
                '<stop offset="0%" stop-color="#f7c95c"/>' +
                '<stop offset="68%" stop-color="#d96b27"/>' +
                '<stop offset="100%" stop-color="#7c1d18"/>' +
              '</radialGradient>' +
              '<linearGradient id="act-a-cm-skin" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0%" stop-color="#ffcab0"/>' +
                '<stop offset="52%" stop-color="#ea8c6a"/>' +
                '<stop offset="100%" stop-color="#b84a39"/>' +
              '</linearGradient>' +
              '<linearGradient id="act-a-cm-shirt" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#3f6a8a"/>' +
                '<stop offset="100%" stop-color="#1e3447"/>' +
              '</linearGradient>' +
              '<linearGradient id="act-a-cm-face" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#fbf3df"/>' +
                '<stop offset="100%" stop-color="#dfd0ad"/>' +
              '</linearGradient>' +
              '<linearGradient id="act-a-cm-bezel" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0%" stop-color="#5c5349"/>' +
                '<stop offset="50%" stop-color="#2e2822"/>' +
                '<stop offset="100%" stop-color="#171310"/>' +
              '</linearGradient>' +
            '</defs>' +
            /* Unified comic burst backdrop */
            '<rect x="2" y="2" width="260" height="184" rx="8" fill="url(#act-a-cm-bg)" stroke="#1b110d" stroke-width="3"/>' +
            '<g opacity=".28" stroke="#fff3c9" stroke-width="3">' +
              '<line x1="78" y1="92" x2="6" y2="54"/><line x1="78" y1="92" x2="4" y2="96"/>' +
              '<line x1="78" y1="92" x2="12" y2="148"/><line x1="78" y1="92" x2="142" y2="6"/>' +
              '<line x1="78" y1="92" x2="220" y2="12"/>' +
            '</g>' +
            /* Big inked vintage comic lettering */
            '<g class="act-a-thm-lettering">' +
              '<rect x="8" y="6" width="248" height="30" rx="5" fill="#fff7df" stroke="#18100c" stroke-width="2.6"/>' +
              '<polygon points="84,36 96,36 88,46" fill="#fff7df" stroke="#18100c" stroke-width="2.6" stroke-linejoin="round"/>' +
              '<line x1="85" y1="35" x2="95" y2="35" stroke="#fff7df" stroke-width="3.2"/>' +
              '<text x="132" y="28" text-anchor="middle" font-size="20" font-weight="400" font-family="LabComic,sans-serif" letter-spacing=".8" fill="#c21d15" stroke="#18100c" stroke-width="0.7" class="act-a-thm-msg">WHO TOUCHED THIS?!</text>' +
            '</g>' +
            /* Calibrated Analog Meter integrated on the right */
            '<g>' +
              '<rect x="148" y="54" width="106" height="106" rx="12" fill="url(#act-a-cm-bezel)" stroke="#16110e" stroke-width="3"/>' +
              '<rect x="157" y="63" width="88" height="72" rx="6" fill="url(#act-a-cm-face)" stroke="#241d17" stroke-width="2.2"/>' +
              /* Scale arcs */
              '<path d="M167 112 A36 36 0 0 1 235 112" fill="none" stroke="#241e19" stroke-width="2"/>' +
              '<path d="M214 78 A36 36 0 0 1 235 112" fill="none" stroke="#cf261d" stroke-width="5.5"/>' +
              /* Fine calibration ticks */
              '<g stroke="#241e19" stroke-width="1.5" stroke-linecap="round">' +
                '<line x1="167" y1="112" x2="173" y2="110"/><line x1="172" y1="95" x2="177" y2="97"/>' +
                '<line x1="183" y1="81" x2="186" y2="86"/><line x1="201" y1="76" x2="201" y2="82"/>' +
                '<line x1="219" y1="81" x2="216" y2="86"/><line x1="230" y1="95" x2="225" y2="97"/>' +
                '<line x1="235" y1="112" x2="229" y2="110"/>' +
              '</g>' +
              '<text x="172" y="122" font-size="7.5" font-weight="700" font-family="LabType,sans-serif" fill="#3a3128">-20</text>' +
              '<text x="201" y="92" text-anchor="middle" font-size="7.5" font-weight="700" font-family="LabType,sans-serif" fill="#3a3128">0</text>' +
              '<text x="231" y="122" text-anchor="end" font-size="7.5" font-weight="700" font-family="LabType,sans-serif" fill="#b81f17">+3</text>' +
              '<text x="201" y="109" text-anchor="middle" font-size="11.5" font-weight="700" font-family="LabType,sans-serif" letter-spacing=".5" fill="#231c15">VU</text>' +
              /* Glass glare */
              '<path d="M162 68 L192 68 L170 100 L162 100 Z" fill="#fff" opacity=".28"/>' +
              /* Pivot needle */
              '<g class="act-a-thm-needle">' +
                '<line x1="201" y1="118" x2="201" y2="70" stroke="#c81e18" stroke-width="3" stroke-linecap="round"/>' +
              '</g>' +
              '<circle cx="201" cy="118" r="7" fill="#1f1915" stroke="#b39c7d" stroke-width="1.6"/>' +
              '<circle cx="201" cy="118" r="2.2" fill="#e6d6bd"/>' +
              /* Brass nameplate screws */
              '<rect x="169" y="141" width="64" height="12" rx="3" fill="#241e19" stroke="#7d6b56" stroke-width="1.2"/>' +
              '<text x="201" y="150" text-anchor="middle" font-size="7.5" font-weight="700" font-family="LabType,sans-serif" fill="#f5c96e" letter-spacing=".9">LEVEL METER</text>' +
            '</g>' +
            /* Comic steam puffs behind Dad */
            '<path d="M16 66 C10 56,22 46,32 54 C36 42,50 44,48 56" fill="#fff4d8" stroke="#18100c" stroke-width="2" stroke-linejoin="round"/>' +
            '<path d="M114 66 C122 54,136 52,134 66" fill="#fff4d8" stroke="#18100c" stroke-width="2" stroke-linejoin="round"/>' +
            /* Furious comic Dad closeup on left */
            '<g>' +
              /* Shoulders / shirt / tie */
              '<path d="M6 186 L12 136 Q66 116 122 140 L132 186 Z" fill="url(#act-a-cm-shirt)" stroke="#18100c" stroke-width="3"/>' +
              '<path d="M40 132 L64 158 L88 132" fill="#f4eee0" stroke="#18100c" stroke-width="2.5"/>' +
              '<path d="M64 158 L54 186 L74 186 Z" fill="#b8241d" stroke="#18100c" stroke-width="2"/>' +
              /* Ears */
              '<ellipse cx="22" cy="100" rx="9" ry="14" fill="#d97558" stroke="#18100c" stroke-width="2.6"/>' +
              '<ellipse cx="110" cy="100" rx="9" ry="14" fill="#d97558" stroke="#18100c" stroke-width="2.6"/>' +
              /* Head contour */
              '<path d="M26 88 C24 46,108 46,106 88 C108 124,90 144,66 144 C42 144,24 124,26 88 Z" fill="url(#act-a-cm-skin)" stroke="#18100c" stroke-width="3"/>' +
              /* Expressive wild tufts of hair */
              '<path d="M25 82 C14 68,20 48,38 56 C34 40,56 38,54 54 C46 66,36 74,30 88 Z" fill="#5b4e44" stroke="#18100c" stroke-width="2.4" stroke-linejoin="round"/>' +
              '<path d="M107 82 C118 68,112 48,94 56 C98 40,78 40,78 55 C86 67,96 75,102 88 Z" fill="#5b4e44" stroke="#18100c" stroke-width="2.4" stroke-linejoin="round"/>' +
              /* Anger vein & forehead creases */
              '<path d="M78 60 L84 68 L92 64 M84 68 L80 76" fill="none" stroke="#a61610" stroke-width="2.4" stroke-linecap="round"/>' +
              '<path d="M46 68 Q66 74 86 68" fill="none" stroke="#78281c" stroke-width="1.8" stroke-linecap="round"/>' +
              /* Exaggerated furious eyes */
              '<ellipse cx="48" cy="91" rx="11" ry="9" fill="#fffdf6" stroke="#18100c" stroke-width="2.5"/>' +
              '<ellipse cx="84" cy="91" rx="11" ry="9" fill="#fffdf6" stroke="#18100c" stroke-width="2.5"/>' +
              '<circle cx="51" cy="92" r="3.4" fill="#18100c"/>' +
              '<circle cx="87" cy="92" r="3.4" fill="#18100c"/>' +
              /* Heavy scowling bushy brows */
              '<path d="M30 78 L58 89 L56 80 L34 71 Z" fill="#3a2f28" stroke="#18100c" stroke-width="2" stroke-linejoin="round"/>' +
              '<path d="M102 78 L74 89 L76 80 L98 71 Z" fill="#3a2f28" stroke="#18100c" stroke-width="2" stroke-linejoin="round"/>' +
              /* Dimensional bulbous nose */
              '<path d="M62 90 C54 108,58 114,68 114 C78 114,80 106,72 90" fill="#d9674e" stroke="#18100c" stroke-width="2.4"/>' +
              /* Thick furious mustache */
              '<path d="M38 119 Q66 105 94 119 Q82 126 66 121 Q50 126 38 119 Z" fill="#4f433b" stroke="#18100c" stroke-width="2.2" stroke-linejoin="round"/>' +
              /* Roaring yelling mouth */
              '<path d="M44 123 Q66 146 88 123 Z" fill="#590c0c" stroke="#18100c" stroke-width="2.5"/>' +
              '<rect x="50" y="123" width="32" height="5.5" rx="1.5" fill="#fff7e6" stroke="#18100c" stroke-width="1.2"/>' +
              '<ellipse cx="66" cy="136" rx="10" ry="4" fill="#d94e4e"/>' +
            '</g>' +
            /* Foreshortened arm, fist & pointing finger aiming right at the meter */
            '<g>' +
              '<path d="M98 158 L136 130 L146 148 L108 178 Z" fill="#2e526e" stroke="#18100c" stroke-width="2.6"/>' +
              '<circle cx="144" cy="136" r="12" fill="url(#act-a-cm-skin)" stroke="#18100c" stroke-width="2.6"/>' +
              '<path d="M148 131 L182 114 C187 112,191 119,185 123 L152 140 Z" fill="url(#act-a-cm-skin)" stroke="#18100c" stroke-width="2.6" stroke-linejoin="round"/>' +
              '<path d="M174 119 L180 116" stroke="#fff3e6" stroke-width="2" stroke-linecap="round"/>' +
            '</g>' +
          '</svg>' +
        '</div>';

      var wrap = root.querySelector('.act-a-thm-wrap');
      var needle = root.querySelector('.act-a-thm-needle');
      var msg = root.querySelector('.act-a-thm-msg');
      var listenOpts = ctx && ctx.signal ? { signal: ctx.signal } : undefined;

      function applyAngle(deg) {
        needle.style.transform = 'rotate(' + deg + 'deg)';
      }

      if (ctx && ctx.signal) {
        ctx.signal.addEventListener('abort', function () {
          if (dadId !== null) {
            window.clearTimeout(dadId);
            dadId = null;
          }
        }, { once: true });
      }

      if (ctx && ctx.reduced) {
        applyAngle(36);
      } else {
        applyAngle(8);
        setTimer(ctx, function () { applyAngle(36); }, 180);
      }

      function bump() {
        if (dadId !== null) {
          window.clearTimeout(dadId);
          dadId = null;
        }
        applyAngle(54);
        msg.textContent = 'WHO TOUCHED THIS?!';
        dadId = setTimer(ctx, function () {
          dadId = null;
          applyAngle(36);
          msg.textContent = 'YOU PAYING THE BILL?';
        }, 950);
      }

      wrap.addEventListener('click', bump, listenOpts);
      wrap.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          bump();
        }
      }, listenOpts);
    },

    /* Static img: Bender with the Robot Devil on his shoulder */
    fax: function (host, ctx) {
      var root = makeRoot(host, ctx);
      root.innerHTML =
        '<div class="act-a-fax-wrap">' +
          '<img class="act-a-fax-img" src="img/agni-bender.png" alt="Bender with the Robot Devil on his shoulder">' +
        '</div>';
    },

    distance: function (host, ctx) {
      var root = makeRoot(host, ctx);
      root.innerHTML =
        '<div class="act-a-dst-stage">' +
          '<svg class="act-a-dst-persp" viewBox="0 0 260 180" aria-hidden="true">' +
            '<line x1="130" y1="104" x2="8" y2="180" stroke="rgba(232,176,74,.18)" stroke-width="1"/>' +
            '<line x1="130" y1="104" x2="252" y2="180" stroke="rgba(232,176,74,.18)" stroke-width="1"/>' +
            '<line x1="130" y1="104" x2="72" y2="180" stroke="rgba(232,176,74,.09)" stroke-width="1"/>' +
            '<line x1="130" y1="104" x2="188" y2="180" stroke="rgba(232,176,74,.09)" stroke-width="1"/>' +
          '</svg>' +
          '<div class="act-a-dst-horizon"></div>' +
          '<svg class="act-a-dst-singer" width="38" height="68" viewBox="0 0 38 68" aria-label="Receding singer">' +
            '<circle cx="19" cy="11" r="7" fill="#f0bc5e"/>' +
            '<path d="M19 18 L19 42 M19 24 L8 34 M19 24 L30 16 M19 42 L11 64 M19 42 L27 64" ' +
              'stroke="#ece9f2" stroke-width="3" stroke-linecap="round"/>' +
            '<circle cx="32" cy="13" r="3" fill="#8b8499"/>' +
          '</svg>' +
          '<div class="act-a-dst-bub">hello?</div>' +
          '<div class="act-a-dst-bub2">Can I get more me?</div>' +
        '</div>';
    },

    tula: function (host, ctx) {
      var root = makeRoot(host, ctx);
      root.innerHTML =
        '<div class="act-a-tul-stage">' +
          '<div class="act-a-tul-cap">Just checking<br>your levels..</div>' +
          '<svg class="act-a-tul-meter" viewBox="0 0 118 96" aria-label="Analog meter peeking in">' +
            '<rect x="6" y="10" width="106" height="78" rx="9" fill="#2b2430" stroke="#e8b04a" stroke-width="2"/>' +
            '<rect x="14" y="18" width="90" height="58" rx="5" fill="#f2ead6" stroke="#4a4037" stroke-width="1.2"/>' +
            '<path d="M24 62 A36 36 0 0 1 94 62" fill="none" stroke="#4a4236" stroke-width="2"/>' +
            '<path d="M74 37 A36 36 0 0 1 94 62" fill="none" stroke="#c83c2b" stroke-width="3"/>' +
            '<g class="act-a-tul-needle">' +
              '<line x1="59" y1="72" x2="59" y2="28" stroke="#1e1814" stroke-width="2" stroke-linecap="round"/>' +
            '</g>' +
            '<circle cx="59" cy="72" r="5" fill="#3a332b"/>' +
            '<text x="59" y="69" text-anchor="middle" font-size="8" font-weight="700" font-family="LabType,sans-serif" letter-spacing=".5" fill="#5e5446">VU</text>' +
          '</svg>' +
          '<div class="act-a-tul-cap2">Once again louder wins.. why does this keep happening??!</div>' +
        '</div>';
    }
  };

  Object.assign(window.acToys ||= {}, toys);
})();
