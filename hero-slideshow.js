/* Hero slideshow — cycles the academy car through different paint colours */
(function(){
  'use strict';
  var hero=document.getElementById('hero');
  if(!hero)return;
  var slides=[].slice.call(hero.querySelectorAll('.hero-slide'));
  var dots=[].slice.call(hero.querySelectorAll('.hero-swatch'));
  var label=document.getElementById('heroColorName');
  var toggle=document.getElementById('heroToggle');
  if(slides.length<2)return;

  var INTERVAL=3500;
  var current=0,timer=null,userPaused=false;
  var reduceMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Load the remaining colours after the page has finished loading */
  function loadRest(){
    slides.forEach(function(img){
      if(img.dataset.src){
        if(img.dataset.srcset)img.srcset=img.dataset.srcset;
        img.src=img.dataset.src;
        img.removeAttribute('data-src');
        img.removeAttribute('data-srcset');
      }
    });
  }
  if(document.readyState==='complete')loadRest();
  else window.addEventListener('load',loadRest);

  function show(i){
    current=(i+slides.length)%slides.length;
    slides.forEach(function(s,n){
      s.classList.toggle('is-active',n===current);
    });
    dots.forEach(function(d,n){
      var on=n===current;
      d.classList.toggle('is-active',on);
      d.setAttribute('aria-pressed',on?'true':'false');
    });
    if(label)label.textContent=slides[current].dataset.color||'';
  }

  function start(){
    stop();
    if(userPaused||reduceMotion||document.hidden)return;
    timer=setInterval(function(){show(current+1)},INTERVAL);
  }
  function stop(){if(timer){clearInterval(timer);timer=null}}

  dots.forEach(function(d){
    d.addEventListener('click',function(){
      show(parseInt(d.dataset.index,10));
      start();                                /* restart the timer after a manual pick */
    });
  });

  function setToggle(){
    if(!toggle)return;
    var paused=userPaused||reduceMotion;
    toggle.innerHTML='<i class="fa-solid '+(paused?'fa-play':'fa-pause')+'" aria-hidden="true"></i>';
    toggle.setAttribute('aria-label',paused?'Play colour slideshow':'Pause colour slideshow');
  }
  if(toggle){
    toggle.addEventListener('click',function(){
      if(reduceMotion){reduceMotion=false;userPaused=false}
      else userPaused=!userPaused;
      setToggle();
      start();
    });
  }

  document.addEventListener('visibilitychange',function(){document.hidden?stop():start()});
  setToggle();
  start();
})();
