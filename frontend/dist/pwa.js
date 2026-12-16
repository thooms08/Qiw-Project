/* Pendaftaran service worker QIW dan jembatan ke UI React.
 *
 * Aktif hanya di HTTPS (produksi). Di localhost sengaja dimatikan agar tidak
 * mengganggu hot reload saat pengembangan.
 *
 * Event ke UI:
 * - qiw:pwa-install-available : browser siap menampilkan prompt pasang aplikasi
 * - qiw:pwa-installed         : aplikasi sudah terpasang
 * - qiw:pwa-update            : versi baru siap, panggil window.qiwPwa.applyUpdate()
 */
(function () {
  var isLocal = ['localhost', '127.0.0.1', '[::1]'].indexOf(window.location.hostname) !== -1;
  var state = { deferredPrompt: null, waitingWorker: null };

  window.qiwPwa = {
    canInstall: function () {
      return !!state.deferredPrompt;
    },
    install: function () {
      var prompt = state.deferredPrompt;
      if (!prompt) return Promise.resolve('unavailable');
      state.deferredPrompt = null;
      prompt.prompt();
      return prompt.userChoice.then(function (choice) {
        return choice.outcome;
      });
    },
    hasUpdate: function () {
      return !!state.waitingWorker;
    },
    applyUpdate: function () {
      if (state.waitingWorker) {
        state.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      }
    },
  };

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    state.deferredPrompt = event;
    window.dispatchEvent(new Event('qiw:pwa-install-available'));
  });

  window.addEventListener('appinstalled', function () {
    state.deferredPrompt = null;
    window.dispatchEvent(new Event('qiw:pwa-installed'));
  });

  if (isLocal || !('serviceWorker' in navigator) || window.location.protocol !== 'https:') {
    return;
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker
      .register('/sw.js')
      .then(function (registration) {
        function announce(worker) {
          state.waitingWorker = worker;
          window.dispatchEvent(new Event('qiw:pwa-update'));
        }

        if (registration.waiting && navigator.serviceWorker.controller) {
          announce(registration.waiting);
        }

        registration.addEventListener('updatefound', function () {
          var installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', function () {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              announce(installing);
            }
          });
        });
      })
      .catch(function () {
        /* pendaftaran gagal: aplikasi tetap berjalan normal tanpa PWA */
      });

    // Muat ulang sekali setelah versi baru mengambil alih
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
  });
})();
