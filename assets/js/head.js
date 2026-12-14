/* prov-theme — FOUC prevention (sync) + UI (DOMContentLoaded) */
(function(){
  var KEY='prov-theme',ICONS={light:'fa-sun',auto:'fa-circle-half-stroke',dark:'fa-moon'};
  function sys(){return window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';}
  function resolve(p){return p==='auto'?sys():p;}
  function applyTheme(p){document.documentElement.setAttribute('data-theme',resolve(p));}

  /* ── Run sync: set data-theme before first paint ── */
  applyTheme(localStorage.getItem(KEY)||'dark');

  /* ── UI interactions: wait for DOM ── */
  document.addEventListener('DOMContentLoaded',function(){
    function updateUI(p){
      document.querySelectorAll('.theme-opt').forEach(function(b){
        b.classList.toggle('active',b.dataset.themeOpt===p);
      });
      var ic=document.querySelector('.theme-toggle-icon');
      if(ic)ic.className='fas '+ICONS[p]+' theme-toggle-icon';
    }
    function save(p){localStorage.setItem(KEY,p);applyTheme(p);updateUI(p);}

    var cur=localStorage.getItem(KEY)||'dark';
    updateUI(cur);

    /* Watch system pref changes when in auto mode */
    window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change',function(){
      if((localStorage.getItem(KEY)||'dark')==='auto')applyTheme('auto');
    });

    var btn=document.getElementById('themeToggleBtn');
    var opts=document.getElementById('themeOptions');
    if(!btn||!opts)return;

    btn.addEventListener('click',function(e){
      e.stopPropagation();
      var open=opts.classList.toggle('open');
      btn.setAttribute('aria-expanded',String(open));
    });

    opts.querySelectorAll('.theme-opt').forEach(function(o){
      o.addEventListener('click',function(e){
        e.stopPropagation();
        save(o.dataset.themeOpt);
        opts.classList.remove('open');
        btn.setAttribute('aria-expanded','false');
      });
    });

    document.addEventListener('click',function(){
      opts.classList.remove('open');
      btn.setAttribute('aria-expanded','false');
    });
  });
}());

/* Async stylesheets (Google Fonts): <link media="print" data-async-style> switches to
   media=all once loaded. Replaces the inline onload="this.media='all'" handler,
   which the Content-Security-Policy blocks. */
(function(){
  function swap(l){l.media='all';}
  document.querySelectorAll('link[data-async-style]').forEach(function(l){
    if(l.sheet){swap(l);}else{l.addEventListener('load',function(){swap(l);});}
  });
}());

/* Image fallbacks: <img data-fallback="url"> swaps to url on error; data-fallback="hide"
   hides the image. Replaces inline onerror handlers, which the CSP blocks. Listens in
   the capture phase because error events do not bubble. */
document.addEventListener('error',function(e){
  var img=e.target;
  if(!img||img.tagName!=='IMG'||!img.hasAttribute('data-fallback'))return;
  var fb=img.getAttribute('data-fallback');
  img.removeAttribute('data-fallback');
  if(fb==='hide'){img.style.display='none';}else if(fb){img.src=fb;}
},true);
