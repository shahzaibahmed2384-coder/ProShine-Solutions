/* ProShine Solutions: header, menu, inquiry form, pause button */
(() => {
'use strict';
const root=document.documentElement;
const WA='923188336530', MAIL='shahzaibahmed2384@gmail.com';
const wa=t=>'https://wa.me/'+WA+'?text='+encodeURIComponent(t);

/* header, mobile menu, reading progress */
const hdr=document.getElementById('hdr'),bur=document.getElementById('burger'),links=[...document.querySelectorAll('#nav a')];
const onScroll=()=>{hdr.classList.toggle('scr',scrollY>30);
 let cur='';for(const a of links)if(document.querySelector(a.hash).getBoundingClientRect().top<innerHeight*.5)cur=a.hash;
 links.forEach(a=>a.hash===cur?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'))};
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);onScroll();
bur.addEventListener('click',()=>{const o=hdr.classList.toggle('open');bur.setAttribute('aria-expanded',o);bur.setAttribute('aria-label',o?'Close menu':'Open menu')});
links.forEach(a=>a.addEventListener('click',()=>{hdr.classList.remove('open');bur.setAttribute('aria-expanded','false');bur.setAttribute('aria-label','Open menu')}));

/* entrances */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv,.hd').forEach(el=>io.observe(el));

/* inquiry form */
const form=document.getElementById('form'),err=document.getElementById('f-err'),done=document.getElementById('done');
const f=id=>document.getElementById(id);
form.addEventListener('submit',e=>{
 e.preventDefault();
 const name=f('f-name').value.trim(),phone=f('f-phone').value.trim();
 f('f-name').classList.toggle('err',!name);f('f-name').setAttribute('aria-invalid',!name);
 const okPhone=/^[+0-9][0-9\s-]{8,15}$/.test(phone);
 f('f-phone').classList.toggle('err',!okPhone);f('f-phone').setAttribute('aria-invalid',!okPhone);
 if(!name||!okPhone){err.textContent=!name?'Please enter your name.':'Please enter a valid phone number.';done.classList.remove('on');f(!name?'f-name':'f-phone').focus();return}
 err.textContent='';
 const lines=['New inquiry for ProShine Solutions','Name: '+name,...(f('f-company').value.trim()?['Company: '+f('f-company').value.trim()]:[]),'Phone: '+phone,'City: '+f('f-city').value,'Service: '+f('f-service').value];
 const m=f('f-msg').value.trim(); if(m) lines.push('Message: '+m);
 const text=lines.join('\n');
 f('send-wa').href=wa(text);
 f('send-mail').href='mailto:'+MAIL+'?subject='+encodeURIComponent('Inquiry: '+f('f-service').value+' – '+name)+'&body='+encodeURIComponent(text);
 done.classList.add('on');
 done.scrollIntoView({behavior:root.classList.contains('still')?'auto':'smooth',block:'nearest'});
});
document.getElementById('yr').textContent=new Date().getFullYear();

/* choosing a service fills in the form */
document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',()=>{f('f-service').value=a.dataset.service}));

/* pause or play all motion */
const pause=f('pause'),show=()=>{const s=root.classList.contains('still');pause.lastElementChild.textContent=s?'Play motion':'Pause motion'};show();
pause.addEventListener('click',()=>{const s=root.classList.toggle('still');try{s?localStorage.setItem('proshine-still','1'):localStorage.removeItem('proshine-still')}catch(e){}show();dispatchEvent(new Event('proshine-motion'))});
})();
