// Interacción de la portada: ventanas que pasan al frente, selectores, editor de prueba y comparador de temas.
{
  const $ = id => document.getElementById(id);

  // Ventanas apiladas: la elegida pasa al frente y las demás conservan su orden.
  const deck = $('deck');
  deck.addEventListener('click', e => {
    const sheet = e.target.closest('.sheet');
    if (!sheet || sheet.dataset.pos === '0') return;
    const from = Number(sheet.dataset.pos);
    for (const s of deck.children) {
      const pos = Number(s.dataset.pos);
      if (s === sheet) s.dataset.pos = 0;
      else if (pos < from) s.dataset.pos = pos + 1;
      s.querySelector('.strip').setAttribute('aria-pressed', String(s === sheet));
    }
    syncDeck();
  });
  // Las capturas de atrás están tapadas: no reciben el foco.
  function syncDeck(){ for (const s of deck.children) s.querySelector('.zoom').tabIndex = s.dataset.pos === '0' ? 0 : -1; }
  syncDeck();

  // Selectores que cambian la captura (paneles y ejecución).
  for (const [pick, views] of [['layPick', 'layViews'], ['runPick', 'runViews']]) {
    $(pick).addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      for (const b of $(pick).children) b.setAttribute('aria-pressed', String(b === btn));
      for (const v of $(views).children) v.hidden = v.dataset.view !== btn.dataset.show;
    });
  }

  const range = $('cmpR');
  range.addEventListener('input', () => $('cmp').style.setProperty('--x', range.value + '%'));

  // Editor de prueba
  const WORDS = {
    en: ['Hello, Multipad', 'Change this text and watch the result.', 'Clicks'],
    es: ['Hola, Multipad', 'Cambia este texto y mira el resultado.', 'Clics'],
    pt: ['Olá, Multipad', 'Mude este texto e veja o resultado.', 'Cliques'],
    fr: ['Bonjour, Multipad', 'Modifiez ce texte et regardez le résultat.', 'Clics'],
  };
  const sample = l => {
    const [title, text, clicks] = WORDS[l] || WORDS.en;
    return {
      html: `<h1>${title}</h1>\n<p>${text}</p>\n\n<button id="add">\n  ${clicks}: <b id="total">0</b>\n</button>\n`,
      css: `body {\n  margin: 0;\n  padding: 32px;\n  font-family: system-ui, sans-serif;\n  color: #121a3a;\n  background: #ffd98a;\n}\n\nh1 {\n  margin: 0;\n  font-size: 40px;\n  color: #2f4fd8;\n}\n\nbutton {\n  padding: 12px 20px;\n  border: 0;\n  border-radius: 10px;\n  font-size: 18px;\n  color: white;\n  background: #6a3cf5;\n}\n`,
      js: `const add = document.querySelector('#add');\nconst total = document.querySelector('#total');\nlet count = 0;\n\nadd.addEventListener('click', () => {\n  count = count + 1;\n  total.textContent = count;\n});\n`,
    };
  };
  const RULES = {
    html: /(?<c><!--[\s\S]*?-->)|(?<t><\/?[\w-]+|\/?>)|(?<s>"[^"\n]*")|(?<n>\b[\w-]+(?==))/g,
    css: /(?<c>\/\*[\s\S]*?\*\/)|(?<n>#[\da-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|%|rem|em|s|vh|vw)?)|(?<k>[\w-]+(?=\s*:))|(?<t>[.#]?[\w-]+(?=[^{};]*\{))/g,
    js: /(?<c>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<s>'[^'\n]*'|"[^"\n]*"|`[^`]*`)|(?<k>\b(?:const|let|var|function|return|if|else|for|while|new|true|false|null|async|await)\b|=>)|(?<n>\b\d+(?:\.\d+)?\b)/g,
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const paint = (src, kind) => {
    let out = '', last = 0;
    for (const m of src.matchAll(RULES[kind])) {
      const cls = Object.keys(m.groups).find(k => m.groups[k] !== undefined);
      out += esc(src.slice(last, m.index)) + `<span class="${cls}">${esc(m[0])}</span>`;
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last)) + '\n';
  };

  const code = $('code'), hl = $('hl'), live = $('liveChk'), pos = $('pos');
  let files = sample('en'), file = 'html', edited = false, timer = 0, lang = 'en';
  const run = () => {
    $('preview').srcdoc = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${files.css.replace(/<\/style/gi, '<\\/style')}</style>${files.html}<script>${files.js.replace(/<\/script/gi, '<\\/script')}<\/script>`;
  };
  const scroll = () => { hl.scrollTop = code.scrollTop; hl.scrollLeft = code.scrollLeft; };
  const where = () => {
    const before = code.value.slice(0, code.selectionStart).split('\n');
    pos.textContent = `Ln ${before.length}, Col ${before.at(-1).length + 1}`;
  };
  const draw = () => { hl.innerHTML = paint(code.value, file); scroll(); where(); };
  const show = f => {
    file = f;
    for (const b of $('tryTabs').children) b.setAttribute('aria-pressed', String(b.dataset.file === f));
    $('kind').textContent = { html: 'HTML', css: 'CSS', js: 'JavaScript' }[f];
    code.value = files[f]; code.setSelectionRange(0, 0); code.scrollTop = code.scrollLeft = 0; draw();
  };
  const changed = () => {
    files[file] = code.value; edited = true; draw();
    clearTimeout(timer); if (live.checked) timer = setTimeout(run, 250);
  };
  code.addEventListener('input', changed);
  code.addEventListener('scroll', scroll);
  for (const ev of ['click', 'keyup']) code.addEventListener(ev, where);
  // Tab escribe espacios; Escape suelta el editor para poder salir con el teclado.
  let free = false;
  code.addEventListener('keydown', e => {
    if (e.key === 'Escape') { free = true; return; }
    if (e.key === 'Tab' && !e.shiftKey && !free) { e.preventDefault(); code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end'); changed(); }
    else if (e.key === 'F5' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); run(); }
    if (e.key !== 'Tab') free = false;
  });
  code.addEventListener('blur', () => { free = false; });
  $('tryTabs').addEventListener('click', e => { if (e.target.dataset.file) show(e.target.dataset.file); });
  $('runBtn').addEventListener('click', run);
  live.addEventListener('change', () => { if (live.checked) run(); });
  const reset = () => { files = sample(lang); edited = false; show(file); run(); };
  $('resetBtn').addEventListener('click', reset);
  document.addEventListener('mp:lang', e => { lang = e.detail; if (!edited) reset(); });
  lang = document.documentElement.lang;
  reset();
}
