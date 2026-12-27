(() => {
  const room = document.getElementById('home'), img = room.querySelector(':scope > img');
  const display = document.createElement('canvas');
  display.width = 1672; display.height = 941;
  display.setAttribute('aria-hidden','true');
  display.className = 'instruments';
  img.after(display);
  const g = display.getContext('2d');
  if (!g) return;
  const {sin,cos,exp,PI} = Math;
  function glow(x,y,r,colour) {
    const light = g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,colour); light.addColorStop(1,'transparent');
    g.fillStyle=light; g.fillRect(x-r,y-r,2*r,2*r);
  }
  function flight(t) {
    g.save();
    g.clip(new Path2D('M1078 321 Q1053 182 1145 96 L1390 36 L1442 119 L1431 214 L1630 250 L1644 309 Z'));
    const u = (t+22)%66/66;
    g.globalAlpha=Math.min(1,u*12,(1-u)*12);g.translate(1550-550*u,200-64*u+sin(t*.36)*3);
    g.rotate(.1);g.scale(.81+.21*u,.81+.21*u);
    const metal=g.createLinearGradient(0,-14,0,14);
    ['#ffd785','#926541','#372d30','#121926','#080f17'].forEach((c,i)=>metal.addColorStop(i/4,c));
    g.fillStyle='#171a22';
    g.fill(new Path2D('M29 0 L50 -15 L56 -15 L54 0 L56 13 L48 13 Z M-17 9 H4 L1 16 H-13 Z'));
    g.fillStyle=metal;g.fill(new Path2D('M-49 0 C-48 -19 15 -18 51 0 C15 17 -48 18 -49 0'));
    g.strokeStyle='#f3be7344';g.lineWidth=.8;g.stroke(new Path2D('M-48 0 Q-15 -7 49 0 M-48 0 Q-15 6 49 0'));
    g.fillStyle='#ffd98d';for(let x=-13;x<1;x+=4)g.fillRect(x,13,2,1.5);
    glow(53,-13,4,'rgba(255,95,42,'+Math.pow(Math.max(0,cos(3*t)),12)+')');
    g.restore();
  }
  function trace(t) {
    const amp=.62+.19*sin(t*2.4)+.13*sin(t*5.1);
    g.save();g.translate(752,516);g.rotate(-.062);
    g.strokeStyle='#8affad';g.shadowColor='#20ff78';g.shadowBlur=5;g.lineWidth=1.9;
    g.beginPath();
    for(let x=0;x<100;x++){
      const phase=x*.17+t*2;
      g.lineTo(x,amp*(29*sin(phase)+8*sin(phase*2+t)+4*cos(phase*3)));
    }
    g.stroke();g.restore();
    g.save();g.transform(1,.079,-.18,1,1458,457);
    g.beginPath();
    for(let x=0;x<191;x++){
      const peak=(c,w)=>exp(-(((x-c)/w)**2));
      const level=18+amp*(94*peak(34,12)+56*peak(69,6)+32*peak(96,15)+14*peak(142,18))
        +8*sin(.21*x+t*3)+6*sin(.73*x+t*5)+4*sin(2*x+t*8);
      g.lineTo(x,146-level);
    }
    g.strokeStyle='#89f784';g.lineWidth=1.45;g.stroke();
    g.lineTo(190,147);g.lineTo(0,147);g.fillStyle='#68ed602b';g.fill();g.restore();
    const lit=Math.round(amp*8);
    for(let i=0;i<8;i++){
      const y=518-i*10.9;
      if(i>=lit){g.fillStyle='#160f0cf2';g.fillRect(1346,y-4,12,9);}
      else glow(1352,y,10,i<3?'#a8ff5655':i<6?'#ffbe4877':'#ff4f2055');
    }
    for(const x of [1051,1166])glow(x,446,34,'rgba(255,181,65,'+(.15+amp*.25)+')');
  }
  let time=0, last=0, timer;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(){
    g.clearRect(727,405,945,245);g.clearRect(1010,70,655,194);
    flight(time);trace(time);
  }
  function frame(){
    const now=performance.now();time+=Math.min(90,now-last)/1000;last=now;
    draw();timer=setTimeout(frame,50);
  }
  function sync(){
    clearTimeout(timer);
    if(document.hidden || !room.classList.contains('on'))return;
    if(reduce.matches || document.documentElement.classList.contains('still')){draw();return;}
    last=performance.now();frame();
  }
  new MutationObserver(sync).observe(room,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',sync);addEventListener('motion-toggle',sync);
  sync();
})();
