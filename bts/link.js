// Buttons that carry the current legal description from one BTS tool to another. Shown only inside the BTS page.
{
  const B = parent !== self && parent.BTS;
  const row = document.querySelector('#of .row'), q = document.getElementById('q');
  if (B && row) {
    const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; row.append(b); };
    if (location.pathname.includes('/files')) add('Plot the calls', () => B.send('plot', q.value));
    else add('Check prior files', () => B.send('files', q.value));
    add('Show on Georgia map', () => {
      const t = q.value, l = t.match(/(?:land\s+lots?|\bLL)\s*(F?\d+)/i), d = t.match(/\b(\d+(?:FF|F|C)?)(?:st|nd|rd|th)?\s+(?:land\s+)?district/i), s = t.match(/\b(\d)(?:st|nd|rd|th)\s+section/i);
      B.send('map', l && d ? `lot ${l[1]} district ${d[1]}${s ? ` section ${s[1]}` : ''} Fulton` : '');
    });
  }
}
