/* motion is off for visitors who ask for less of it, or who paused it */
(function(){var c=document.documentElement.classList;c.add('js');try{if(matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('proshine-still'))c.add('still')}catch(e){}})();
