// Theme: saved choice, else system preference. Loaded in <head> to avoid a flash.
(function(){
  var KEY='jie-perb-theme', root=document.documentElement;
  function sys(){return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}
  function saved(){try{return localStorage.getItem(KEY)}catch(e){return null}}
  function apply(t){root.setAttribute('data-theme',t);var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'#06171d':'#0b2a36';
    document.querySelectorAll('.theme-btn').forEach(function(b){b.setAttribute('aria-label',t==='dark'?'Switch to light mode':'Switch to dark mode');b.setAttribute('aria-pressed',String(t==='dark'))})}
  apply(saved()||sys());
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',function(){if(!saved())apply(sys())});
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.theme-btn');if(!b)return;
    var next=root.getAttribute('data-theme')==='dark'?'light':'dark';
    root.classList.add('theming');apply(next);try{localStorage.setItem(KEY,next)}catch(e){}
    setTimeout(function(){root.classList.remove('theming')},500)});
  document.addEventListener('DOMContentLoaded',function(){apply(root.getAttribute('data-theme'))});
})();
