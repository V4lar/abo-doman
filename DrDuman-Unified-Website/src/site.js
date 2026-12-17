(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  // Mobile menu
  var mb = $('.menu-btn'), menu = $('#menu');
  function setMenu(open) {
    mb.setAttribute('aria-expanded', open);
    mb.textContent = open ? mb.dataset.close : mb.dataset.open;
    menu.classList.toggle('open', open);
  }
  mb.addEventListener('click', function () { setMenu(mb.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); mb.focus(); }
  });

  // Lengthening slider: 7 days of waiting, then about 1 mm a day up to 30 mm.
  var lab = $('.lab');
  if (lab) {
    var input = $('#day');
    var draw = function () {
      var d = +input.value, mm = Math.max(0, Math.min(30, d - 7));
      $('#day-out').textContent = d;
      $('#mm-out').textContent = mm;
      var ph = d <= 7 ? lab.dataset.p0 : d <= 37 ? lab.dataset.p1 : lab.dataset.p2;
      if ($('#phase').textContent !== ph) $('#phase').textContent = ph;
      if (window.setLimb) window.setLimb(mm / 30);
      input.style.setProperty('--p', (d / 45 * 100) + '%');
    };
    input.addEventListener('input', draw);
    draw();
  }

  // Contact form composes a WhatsApp message. Nothing is stored or sent by the site.
  var form = $('.ask');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = form.elements.name, bad = !n.value.trim();
    $('#f-err').hidden = !bad;
    n.setAttribute('aria-invalid', bad);
    if (bad) { n.focus(); return; }
    var lines = [form.dataset.hello];
    ['name', 'country', 'area', 'msg'].forEach(function (k) {
      var el = form.elements[k], v = el.value.trim();
      if (v) lines.push($('label[for="' + el.id + '"]', form).firstChild.textContent.trim() + ': ' + v);
    });
    window.open('https://wa.me/' + form.dataset.wa + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
  });
})();
