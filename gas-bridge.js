/* Jembatan google.script.run -> fetch ke Web App Apps Script.
   Otomatis tidak aktif bila halaman dibuka langsung dari Apps Script. */
(function () {
  if (window.google && window.google.script && window.google.script.run) return;

  function callServer(fn, args) {
    var cfg = window.APP_CONFIG || {};
    var url = cfg.GAS_URL;
    if (!url || url.indexOf('GANTI_DENGAN') > -1) {
      return Promise.reject(new Error('GAS_URL belum diisi di config.js'));
    }
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, args: args }),
      redirect: 'follow'
    }).then(function (r) {
      if (!r.ok) throw new Error('Server error ' + r.status);
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); }
      catch (e) { throw new Error('Respon server tidak valid. Pastikan Web App di-deploy dengan akses "Anyone".'); }
      if (!j.ok) throw new Error(j.error || 'Terjadi kesalahan di server');
      return j.result;
    }).catch(function (e) {
      if (e && e.name === 'TypeError') throw new Error('Tidak ada koneksi internet atau server tidak dapat dijangkau.');
      throw e;
    });
  }

  function runner(ok, fail) {
    return new Proxy({}, {
      get: function (_, name) {
        if (name === 'withSuccessHandler') return function (f) { return runner(f, fail); };
        if (name === 'withFailureHandler') return function (f) { return runner(ok, f); };
        if (name === 'withUserObject') return function () { return runner(ok, fail); };
        if (typeof name !== 'string' || name === 'then') return undefined;
        return function () {
          var args = Array.prototype.slice.call(arguments);
          callServer(name, args).then(
            function (res) { if (ok) ok(res); },
            function (err) { if (fail) fail(err); else console.error(err); }
          );
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = runner(null, null);
})();
