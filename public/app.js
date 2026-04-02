(function () {
  'use strict';

  // ── Default starter content ──────────────────────────────────────────────

  const DEFAULT_HTML = `<div class="card">
  <h2>Hello, Workbench</h2>
  <p>Edit the HTML and CSS tabs on the left — the preview updates instantly.</p>
  <button class="btn">Click me</button>
</div>`;

  const DEFAULT_CSS = `.card {
  padding: 32px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  max-width: 480px;
  margin: 40px auto;
  font-family: system-ui, sans-serif;
}

h2 {
  margin: 0 0 10px;
  color: #1a1a2e;
}

p {
  color: #555;
  line-height: 1.6;
  margin: 0 0 20px;
}

.btn {
  padding: 10px 22px;
  background: #6c63ff;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.btn:hover {
  background: #5a52e0;
}`;

  // ── Shared Tab key handler ───────────────────────────────────────────────
  //
  // When the hint list is open, Tab picks the top (currently active) item.
  // Otherwise fall through to normal indentation.

  function handleTab(cm) {
    if (cm.state.completionActive) {
      cm.state.completionActive.pick();
    } else {
      cm.execCommand('indentMore');
    }
  }

  // ── Create editors ───────────────────────────────────────────────────────

  const sharedOptions = {
    theme: 'material-darker',
    lineNumbers: true,
    lineWrapping: false,
    indentUnit: 2,
    tabSize: 2,
    indentWithTabs: false,
    extraKeys: {
      Tab: handleTab,
    },
  };

  const htmlEditor = CodeMirror(document.getElementById('html-editor-wrap'), {
    ...sharedOptions,
    mode: 'htmlmixed',
    autofocus: true,
    value: DEFAULT_HTML,
    extraKeys: {
      Tab: handleTab,
      'Ctrl-Space': (cm) => cm.showHint({ hint: CodeMirror.hint.html, completeSingle: false }),
    },
  });

  const cssEditor = CodeMirror(document.getElementById('css-editor-wrap'), {
    ...sharedOptions,
    mode: 'css',
    value: DEFAULT_CSS,
    extraKeys: {
      Tab: handleTab,
      'Ctrl-Space': (cm) => cm.showHint({ hint: CodeMirror.hint.css, completeSingle: false }),
    },
  });

  // ── Auto-suggestions on keystroke ────────────────────────────────────────
  //
  // Shows the hint dropdown while the user is typing.
  // Skipped for deletions ('+delete') and programmatic setValue calls.
  // Each editor gets its own timer to avoid cross-editor interference.

  function attachHints(editor, hintFn) {
    let hintTimer = null;
    editor.on('change', function (cm, change) {
      // Ignore deletions and programmatic changes
      if (change.origin === 'setValue' || change.origin === '+delete') return;

      // Don't re-trigger if the list is already showing
      if (cm.state.completionActive) return;

      const cursor = cm.getCursor();
      if (cursor.ch === 0) return;

      clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        // Guard again — user might have moved away
        if (cm.state.completionActive) return;
        cm.showHint({
          hint: hintFn,
          completeSingle: false,
          alignWithWord: true,
        });
      }, 120);
    });
  }

  attachHints(htmlEditor, CodeMirror.hint.html);
  attachHints(cssEditor, CodeMirror.hint.css);

  // ── Preview rendering ────────────────────────────────────────────────────

  const previewFrame = document.getElementById('preview-frame');
  let previewTimer = null;
  let previewDark = false;

  function buildDoc() {
    const darkBase = previewDark
      ? 'html, body { background: #1a1a2e; color: #e0e0e0; }'
      : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; }
${darkBase}
${cssEditor.getValue()}
</style>
</head>
<body>
${htmlEditor.getValue()}
</body>
</html>`;
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      previewFrame.srcdoc = buildDoc();
    }, 60);
  }

  htmlEditor.on('change', schedulePreview);
  cssEditor.on('change', schedulePreview);

  // Force-refresh button
  document.getElementById('refresh-btn').addEventListener('click', function () {
    previewFrame.srcdoc = buildDoc();
  });

  // Dark mode toggle for preview
  const darkModeBtn = document.getElementById('dark-mode-btn');

  darkModeBtn.addEventListener('click', function () {
    previewDark = !previewDark;
    previewFrame.classList.toggle('preview-dark', previewDark);
    darkModeBtn.classList.toggle('active', previewDark);
    darkModeBtn.innerHTML = previewDark ? '&#9728;' : '&#9790;';
    darkModeBtn.title = previewDark ? 'Switch to light mode' : 'Switch to dark mode';
    previewFrame.srcdoc = buildDoc();
  });

  // Reset button — restore both editors to their defaults
  document.getElementById('reset-btn').addEventListener('click', function () {
    htmlEditor.setValue(DEFAULT_HTML);
    cssEditor.setValue(DEFAULT_CSS);
  });

  // ── Tab switching ────────────────────────────────────────────────────────

  let activeTab = 'html';
  const htmlWrap = document.getElementById('html-editor-wrap');
  const cssWrap  = document.getElementById('css-editor-wrap');

  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      const target = tab.dataset.tab;
      if (target === activeTab) return;

      document.querySelectorAll('.tab').forEach(function (t) {
        t.classList.remove('active');
      });
      tab.classList.add('active');

      htmlWrap.classList.toggle('hidden', target !== 'html');
      cssWrap.classList.toggle('hidden',  target !== 'css');

      activeTab = target;

      // CodeMirror needs a refresh when its container becomes visible
      setTimeout(function () {
        (target === 'html' ? htmlEditor : cssEditor).refresh();
      }, 0);
    });
  });

  // ── Draggable divider ────────────────────────────────────────────────────

  const divider     = document.getElementById('divider');
  const editorPanel = document.getElementById('editor-panel');
  const appEl       = document.getElementById('app');
  let dragging = false;

  divider.addEventListener('mousedown', function (e) {
    dragging = true;
    divider.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    e.preventDefault();
  });

  document.addEventListener('mousemove', function (e) {
    if (!dragging) return;
    const appRect = appEl.getBoundingClientRect();
    let w = e.clientX - appRect.left;
    w = Math.max(180, Math.min(w, appRect.width - 180));
    editorPanel.style.width = w + 'px';
  });

  document.addEventListener('mouseup', function () {
    if (!dragging) return;
    dragging = false;
    divider.classList.remove('dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    // Refresh both editors after resize in case one was hidden
    htmlEditor.refresh();
    cssEditor.refresh();
  });

  // ── Mobile view switching ────────────────────────────────────────────────

  document.querySelectorAll('.mobile-nav-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const view = btn.dataset.view;

      document.querySelectorAll('.mobile-nav-btn').forEach(function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');

      appEl.classList.toggle('mobile-show-editor', view === 'editor');
      appEl.classList.toggle('mobile-show-preview', view === 'preview');

      if (view === 'editor') {
        // CodeMirror needs a refresh when its container becomes visible again
        setTimeout(function () {
          (activeTab === 'html' ? htmlEditor : cssEditor).refresh();
        }, 0);
      }
    });
  });

  // ── Initial render ───────────────────────────────────────────────────────

  previewFrame.srcdoc = buildDoc();

}());
