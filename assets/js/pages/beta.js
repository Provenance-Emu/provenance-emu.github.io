(function () {
  // Assemble the TF URL at runtime — never appears as plain text in the DOM
  var _p = ["https://", "testflight", ".apple", ".com", "/join/", atob("TldmVVVtS2Y=")];
  var _u = _p.join("");

  var btn = document.getElementById("tf-btn");
  if (!btn) return;

  btn.addEventListener("click", function () {
    window.location.href = _u;
  });

  // Block right-click & copy on the whole page
  document.addEventListener("contextmenu", function (e) { e.preventDefault(); return false; });
  document.addEventListener("copy",        function (e) { e.preventDefault(); return false; });
  document.addEventListener("cut",         function (e) { e.preventDefault(); return false; });
})();

// Was an inline oncontextmenu handler; inline handlers are blocked by the CSP.
(function () {
  var tfBtn = document.getElementById('tf-btn');
  if (tfBtn) tfBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}());
