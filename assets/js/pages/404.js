(function() {
  var path = window.location.pathname.replace(/\/$/, '');
  var match = path.match(/^\/game\/([a-fA-F0-9]{32})$/);
  if (!match) return; // not a game URL — standard 404 stays visible

  var md5 = match[1];
  var params = new URLSearchParams(window.location.search);
  var isShortcut = params.has('shortcut');

  document.getElementById('standard-404').style.display = 'none';

  if (isShortcut) {
    // ── Shortcut mode: prepare Web Clip meta tags ──
    var title = params.get('title') || 'Game';
    var system = params.get('system') || '';
    var iconUrl = params.get('icon') || '';

    // Show shortcut UI
    document.getElementById('game-shortcut').style.display = '';
    document.getElementById('shortcut-title').textContent = title;
    if (system) {
      document.getElementById('shortcut-system').textContent = system;
    }

    // Dynamic icon: load box art into apple-touch-icon
    if (iconUrl) {
      var img = document.getElementById('shortcut-icon-img');
      img.src = iconUrl;
      img.alt = title;
      img.style.display = '';
      document.getElementById('shortcut-icon-fallback').style.display = 'none';

      // Inject apple-touch-icon so "Add to Home Screen" uses the game art
      var touchIcon = document.createElement('link');
      touchIcon.rel = 'apple-touch-icon';
      touchIcon.sizes = '180x180';
      touchIcon.href = iconUrl;
      document.head.appendChild(touchIcon);
    }

    // Set page title → becomes the default Web Clip name
    document.title = title;

    // Inject apple-mobile-web-app meta tags
    var metaTitle = document.createElement('meta');
    metaTitle.name = 'apple-mobile-web-app-title';
    metaTitle.content = title;
    document.head.appendChild(metaTitle);

    var metaCapable = document.createElement('meta');
    metaCapable.name = 'apple-mobile-web-app-capable';
    metaCapable.content = 'yes';
    document.head.appendChild(metaCapable);

    var metaStatusBar = document.createElement('meta');
    metaStatusBar.name = 'apple-mobile-web-app-status-bar-style';
    metaStatusBar.content = 'black-translucent';
    document.head.appendChild(metaStatusBar);

    // Clean URL via replaceState so the Web Clip saves as /game/<md5>
    // (a clean universal link, no query params)
    history.replaceState(null, title, '/game/' + md5);

  } else {
    // ── Standard deep link fallback ──
    document.getElementById('game-deeplink').style.display = '';
    document.getElementById('game-md5').textContent = md5;
  }
})();
