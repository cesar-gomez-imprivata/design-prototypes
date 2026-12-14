// Filter dropdowns — click to open, click an option to select, click outside or re-click to close
document.querySelectorAll('[data-dropdown]').forEach(dropdown => {
  const selectBox = dropdown.querySelector('[data-select-box]');
  const menu = dropdown.querySelector('[data-dropdown-menu]');
  const valueEl = dropdown.querySelector('[data-select-value]');

  function closeMenu(){
    menu.classList.remove('open');
    selectBox.classList.remove('open');
  }

  selectBox.addEventListener('click', () => {
    const willOpen = !menu.classList.contains('open');
    document.querySelectorAll('[data-dropdown-menu].open').forEach(m => {
      m.classList.remove('open');
      m.closest('[data-dropdown]').querySelector('[data-select-box]').classList.remove('open');
    });
    if(willOpen){
      menu.classList.add('open');
      selectBox.classList.add('open');
    }
  });

  menu.querySelectorAll('li').forEach(item => {
    item.addEventListener('click', e => {
      e.stopPropagation();
      menu.querySelectorAll('li').forEach(li => li.classList.remove('selected'));
      item.classList.add('selected');
      valueEl.textContent = item.dataset.value;
      valueEl.classList.remove('placeholder');
      closeMenu();
    });
  });
});

document.addEventListener('click', e => {
  if(!e.target.closest('[data-dropdown]')){
    document.querySelectorAll('[data-dropdown-menu].open').forEach(m => {
      m.classList.remove('open');
      m.closest('[data-dropdown]').querySelector('[data-select-box]').classList.remove('open');
    });
  }
});

// Sample utilization data (Jan 2026 – Dec 2026), stacked: enrollment + verification + identification
const months = ['Jan 2026','Feb 2026','Mar 2026','Apr 2026','May 2026','Jun 2026','Jul 2026','Aug 2026','Sep 2026','Oct 2026','Nov 2026','Dec 2026'];
const data = [
  {enrollment:28, verification:95, identification:80},
  {enrollment:16, verification:17, identification:25},
  {enrollment:14, verification:19, identification:15},
  {enrollment:9,  verification:5,  identification:6},
  {enrollment:10, verification:9,  identification:9},
  {enrollment:22, verification:38, identification:22},
  {enrollment:12, verification:9,  identification:1},
  {enrollment:20, verification:44, identification:17},
  {enrollment:15, verification:12, identification:1},
  {enrollment:26, verification:62, identification:33},
  {enrollment:24, verification:56, identification:28},
  {enrollment:17, verification:21, identification:1},
];
const colors = {enrollment:'#15385c', verification:'#c0509b', identification:'#f6a623'};

// "data as of" should always reflect today's date/time, not a hardcoded value
const asofEl = document.querySelector('[data-asof]');
if(asofEl){
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  asofEl.textContent = `data as of ${stamp}`;
}

// derive the stat totals from the same chart data instead of hardcoding them
['enrollment', 'verification', 'identification'].forEach(key => {
  const total = data.reduce((sum, d) => sum + d[key], 0);
  const statEl = document.querySelector(`[data-stat="${key}"]`);
  if(statEl) statEl.textContent = total;
});

const svg = document.getElementById('trendChart');
const W = 980, H = 420;
const padL = 40, padR = 10, padT = 10, padB = 36;
const plotW = W - padL - padR, plotH = H - padT - padB;
const maxVal = 200;
const barSlot = plotW / data.length;
const barW = barSlot * 0.9;

function el(name, attrs){
  const e = document.createElementNS('http://www.w3.org/2000/svg', name);
  for(const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

const activeSeries = {enrollment:true, verification:true, identification:true};
const seriesKeys = ['enrollment', 'verification', 'identification'];
const baseY = padT + plotH;

// static chart furniture (axes, gridlines, month labels) — drawn once
svg.appendChild(el('line', {x1:padL, x2:padL, y1:padT, y2:padT + plotH, stroke:'#e0e0e0', 'stroke-width':1}));

for(let v = 0; v <= maxVal; v += 50){
  const y = padT + plotH - (v / maxVal) * plotH;
  svg.appendChild(el('line', {x1:padL, x2:W - padR, y1:y, y2:y, stroke:'#eeeeee', 'stroke-width':1, 'stroke-dasharray':'2,3'}));
  const label = el('text', {x:padL - 8, y:y + 4, 'text-anchor':'end', 'font-size':11, fill:'#808080', 'font-family':'Noto Sans, sans-serif'});
  label.textContent = v;
  svg.appendChild(label);
}

// persistent bar-segment rects, created once so attribute changes animate via CSS transition
const barRects = data.map((d, i) => {
  const x = padL + i * barSlot + (barSlot - barW) / 2;
  const rects = {};
  seriesKeys.forEach(key => {
    const rect = el('rect', {x, y:baseY, width:barW, height:0, fill:colors[key], class:'bar-seg'});
    svg.appendChild(rect);
    rects[key] = rect;
  });
  const label = el('text', {x:x + barW / 2, y:H - padB + 16, 'text-anchor':'middle', 'font-size':11, fill:'#808080', 'font-family':'Noto Sans, sans-serif'});
  label.textContent = months[i];
  svg.appendChild(label);
  return rects;
});

function drawChart(){
  data.forEach((d, i) => {
    let yCursor = baseY;
    seriesKeys.forEach(key => {
      const rect = barRects[i][key];
      const val = d[key];
      if(activeSeries[key] && val > 0){
        const segH = (val / maxVal) * plotH;
        yCursor -= segH;
        rect.setAttribute('y', yCursor);
        rect.setAttribute('height', segH);
        rect.style.opacity = 1;
      } else {
        rect.setAttribute('y', yCursor);
        rect.setAttribute('height', 0);
        rect.style.opacity = 0;
      }
    });
  });
}

drawChart();

document.querySelectorAll('.legend-item[data-series]').forEach(item => {
  item.addEventListener('click', () => {
    const key = item.dataset.series;
    activeSeries[key] = !activeSeries[key];
    item.classList.toggle('off', !activeSeries[key]);
    drawChart();
  });
});
