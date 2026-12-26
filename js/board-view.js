/**
 * Board tab: notes and images that can be moved around.
 */
const boardArea = byId('board'),
  boardElements = new Map();

function drawBoard() {
  byId('boardEmpty').hidden = records.board.size > 0 || !isReady;
  for (const [i, el] of boardElements)
    if (!records.board.has(i)) {
      el.remove();
      boardElements.delete(i);
    }
  for (const [i, b] of records.board) {
    let el = boardElements.get(i);
    if (!el) {
      el = createBoardItem(i, b);
      boardElements.set(i, el);
      boardArea.append(el);
    }
    if (el.busy) continue;
    Object.assign(el.style, {
      left: b.x + 'px',
      top: b.y + 'px',
      width: b.w + 'px',
      height: b.type == 'note' ? b.h + 'px' : 'auto',
      zIndex: b.z || 1,
    });
    const t = el.querySelector('textarea');
    if (t && document.activeElement != t && !el.tm) t.value = b.text || '';
  }
}

const topLayer = () => 1 + Math.max(0, ...[...records.board.values()].map((b) => b.z || 1));

function createBoardItem(id, item) {
  const element = document.createElement('div');
  element.className = 'it';
  const handle = document.createElement('div');
  handle.className = 'g';
  const removeButton = document.createElement('button');
  removeButton.textContent = '×';
  removeButton.setAttribute('aria-label', translate('Borrar'));
  removeButton.onclick = () =>
    writeRecord('board/' + id, null, {
      undo: item.type == 'note' ? translate('Nota borrada') : translate('Imagen quitada'),
    });
  handle.append(removeButton);
  element.append(handle);
  if (item.type == 'note') {
    const t = document.createElement('textarea');
    t.setAttribute('aria-label', translate('Nota'));
    t.placeholder = translate('Escribe aquí');
    t.maxLength = 2000;
    const sv = () => {
      clearTimeout(element.tm);
      element.tm = 0;
      if (getRecord('board/' + id) && getRecord('board/' + id).text != t.value)
        writeRecord('board/' + id, { text: t.value }, { patch: true });
    };
    t.oninput = () => {
      clearTimeout(element.tm);
      element.tm = setTimeout(sv, 600);
    };
    t.onblur = sv;
    element.append(t);
  } else {
    const m = document.createElement('img');
    m.alt = item.name || translate('Imagen');
    m.draggable = false;
    m.src = /^data:image\//.test(item.src || '') ? item.src : '';
    element.append(m);
  }
  const resizer = document.createElement('div');
  resizer.className = 'z';
  element.append(resizer);
  element.onpointerdown = (event) => {
    if (event.button || event.target.closest('button,textarea')) return;
    event.preventDefault();
    const o = getRecord('board/' + id),
      rs = event.target == resizer,
      sx = event.clientX,
      sy = event.clientY;
    let n = null;
    element.busy = true;
    element.setPointerCapture(event.pointerId);
    element.style.zIndex = 9999;
    element.onpointermove = (event) => {
      const dx = event.clientX - sx,
        dy = event.clientY - sy;
      n = rs
        ? {
            w: clamp(o.w + dx, 120, 1200),
            ...(o.type == 'note' ? { h: clamp(o.h + dy, 90, 900) } : {}),
          }
        : { x: clamp(o.x + dx, 0, 1900), y: clamp(o.y + dy, 0, 1240) };
      for (const k in n)
        element.style[{ x: 'left', y: 'top', w: 'width', h: 'height' }[k]] = n[k] + 'px';
    };
    element.onpointerup = element.onpointercancel = () => {
      element.onpointermove = element.onpointerup = element.onpointercancel = null;
      element.busy = false;
      if (n) writeRecord('board/' + id, { ...n, z: topLayer() }, { patch: true, undo: '' });
      else drawBoard();
    };
  };
  return element;
}

const freeSpot = () => ({
  x: Math.round(byId('boardViewport').scrollLeft + 30 + Math.random() * 60),
  y: Math.round(byId('boardViewport').scrollTop + 30 + Math.random() * 60),
  z: topLayer(),
});

byId('addNote').onclick = () => {
  const i = newId();
  writeRecord(
    'board/' + i,
    { type: 'note', text: '', w: 220, h: 170, ...freeSpot() },
    { undo: '' },
  );
  requestAnimationFrame(() =>
    requestAnimationFrame(() => boardElements.get(i)?.querySelector('textarea').focus()),
  );
};

byId('addImage').onclick = () => byId('boardFile').click();

byId('boardFile').onchange = (event) => {
  addImages([...event.target.files]);
  event.target.value = '';
};

async function addImages(files, position) {
  files = files.filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  if (!isReady) return;
  let added = 0;
  for (const f of files)
    try {
      const u = URL.createObjectURL(f),
        im = new Image();
      im.src = u;
      await im.decode();
      const s = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)),
        c = document.createElement('canvas');
      c.width = im.naturalWidth * s;
      c.height = im.naturalHeight * s;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const o = {
        type: 'image',
        name: f.name || translate('Imagen'),
        w: 260,
        ...freeSpot(),
        ...(position ? { x: position.x + added * 24, y: position.y + added * 24 } : {}),
      };
      added++;
      o.src = c.toDataURL('image/jpeg', 0.8);
      writeRecord('board/' + newId(), o, { undo: translate('Imagen añadida') });
    } catch (error) {
      console.error(error);
      showToast(translate('No se pudo añadir la imagen.'));
    }
}

const boardScroller = byId('boardViewport');

boardScroller.ondragover = (event) => event.preventDefault();

boardScroller.ondrop = (event) => {
  event.preventDefault();
  const r = boardArea.getBoundingClientRect();
  addImages([...event.dataTransfer.files], {
    x: clamp(Math.round(event.clientX - r.left), 0, 1800),
    y: clamp(Math.round(event.clientY - r.top), 0, 1200),
  });
};

addEventListener('paste', (event) => {
  if (currentTab == 'tablero' && event.clipboardData?.files.length)
    addImages([...event.clipboardData.files]);
});
