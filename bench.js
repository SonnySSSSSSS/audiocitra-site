// Plot directly from the accessible tables so the chart and raw readings agree.
for (const figure of document.querySelectorAll('.plot[data-test]')) {
  const rows = [...figure.querySelectorAll('tbody tr')].map(row =>
    [...row.cells].map(cell => Number(cell.textContent)));
  const labels = [...figure.querySelectorAll('th')].map(th => th.textContent);
  const [ticks, base, step, log] = {
    laya: [[-42,-30,-18,-6,0], -48, 12, false],
    samya: [[20,100,1000,5000,20000], -3, 3, true],
    usma: [[0,25,50,75,100], -60, 15, false]
  }[figure.dataset.test];
  const svg = figure.querySelector('svg'), input = figure.querySelector('input');
  const reading = figure.querySelector('.reading');
  const scale = n => log ? Math.log10(n) : n;
  const position = n => (scale(n)-scale(rows[0][0])) / (scale(rows.at(-1)[0])-scale(rows[0][0]));
  const columns = labels.map((text,i) => {
    const span = document.createElement('span');
    span.append(text+' ');
    const value = document.createElement('b');
    span.append(value);
    reading.append(span);
    return value;
  });
  function draw() {
    const width = svg.clientWidth, height = svg.clientHeight;
    if (!width) return;
    const x = n => 42 + position(n)*(width-66);
    const y = n => height-32-(n-base)/(4*step)*(height-52);
    const row = rows[input.valueAsNumber];
    svg.replaceChildren();
    function add(tag, attrs, text) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key,v] of Object.entries(attrs)) e.setAttribute(key,v);
      if (text !== undefined) e.textContent = text;
      svg.append(e);
    }
    for (let i=0; i<=4; i++) {
      const v = base+i*step;
      add('line',{x1:42,x2:width-24,y1:y(v),y2:y(v),stroke:'var(--line)'});
      add('text',{x:32,y:y(v)+4,'text-anchor':'end'},v);
    }
    for (const n of ticks) {
      add('text',{x:x(n),y:height-8,'text-anchor':'middle'}, n>=1000 ? n/1000+'k' : n);
    }
    add('line',{x1:x(row[0]),x2:x(row[0]),y1:18,y2:height-32,stroke:'var(--mute)','stroke-dasharray':'2 4'});
    row.forEach((v,i) => {
      columns[i].textContent = i ? v.toFixed(2) : v;
      if (!i) return;
      const color = i===1 ? 'var(--accent)' : 'var(--paper)';
      add('polyline',{points:rows.map(r=>x(r[0])+','+y(r[i])).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':i===1?'none':'7 4'});
      add('circle',{cx:x(row[0]),cy:y(v),r:5,fill:color,stroke:'var(--night)','stroke-width':2});
    });
    input.setAttribute('aria-valuetext', row.map((n,i)=>labels[i]+' '+n).join(', '));
  }
  input.addEventListener('input',draw);
  svg.addEventListener('pointermove',e=>{
    if (e.pointerType==='touch') return;
    inspect(e);
  });
  svg.addEventListener('click',inspect);
  function inspect(e) {
    const frac=(e.clientX-svg.getBoundingClientRect().left-42)/(svg.clientWidth-66);
    const distance = r => Math.abs(position(r[0])-frac);
    input.value = rows.indexOf(rows.reduce((a,b)=>distance(a)<distance(b)?a:b));
    draw();
  }
  figure.querySelector('.trace').hidden=false;
  new ResizeObserver(draw).observe(svg);
  draw();
}
