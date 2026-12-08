/* /console?only=chat&theme=folio&prompt=...  puts the prompt in the message box (it does not send it).
   Injected by app.py before </body> of the console's page; the console's own bundle is not touched. */
(function () {
  var p = new URLSearchParams(location.search).get('prompt');
  if (!p) return;
  p = p.slice(0, 4000);
  var typed = false;
  function put() {
    var t = document.getElementById('c-input');
    if (!t) return false;
    if (!typed && t.value !== p) {
      t.value = p;
      t.dispatchEvent(new Event('input', { bubbles: true }));
      try { t.focus({ preventScroll: true }); t.setSelectionRange(p.length, p.length); } catch (e) {}
    }
    return true;
  }
  var t0 = document.getElementById('c-input');
  if (t0) t0.addEventListener('input', function (e) { if (e.isTrusted) typed = true; });
  put();
  /* the console may reset the box while it starts up: put the text back until the person starts typing */
  addEventListener('load', function () { setTimeout(put, 300); setTimeout(put, 1200); });
})();
