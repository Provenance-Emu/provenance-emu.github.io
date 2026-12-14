(function () {
  var input = document.getElementById('license-search');
  var filterBtns = document.querySelectorAll('[data-filter]');
  var typePills = document.querySelectorAll('[data-license-type]');
  var rows = document.querySelectorAll('tr[data-name]');
  var noResults = document.getElementById('no-results');

  var activeFilter = 'all';
  var activeType = 'all';
  var searchTerm = '';

  function applyFilters() {
    var totalVisible = 0;

    rows.forEach(function (row) {
      var name = row.dataset.name;
      var isRA = row.dataset.isRetroarch === 'true';
      var licType = row.dataset.licenseGroup;

      var matchSearch = !searchTerm || name.indexOf(searchTerm) !== -1;
      var matchFilter =
        activeFilter === 'all' ||
        (activeFilter === 'native' && !isRA) ||
        (activeFilter === 'retroarch' && isRA);
      var matchType = activeType === 'all' || licType === activeType;

      var visible = matchSearch && matchFilter && matchType;
      row.style.display = visible ? '' : 'none';
      if (visible) totalVisible++;
    });

    // Hide section wrappers if all their rows are hidden
    document.querySelectorAll('.license-section').forEach(function (section) {
      var visibleRows = section.querySelectorAll('tr[data-name]:not([style*="display: none"])');
      // Also check rows hidden via style=""
      var anyVisible = false;
      section.querySelectorAll('tr[data-name]').forEach(function (r) {
        if (r.style.display !== 'none') anyVisible = true;
      });
      section.style.display = anyVisible ? '' : 'none';
    });

    if (noResults) {
      noResults.style.display = totalVisible === 0 ? '' : 'none';
    }
  }

  if (input) {
    input.addEventListener('input', function (e) {
      searchTerm = e.target.value.toLowerCase();
      applyFilters();
    });
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filterBtns.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      applyFilters();
    });
  });

  typePills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      typePills.forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
      activeType = pill.dataset.licenseType;
      applyFilters();
    });
  });
})();
