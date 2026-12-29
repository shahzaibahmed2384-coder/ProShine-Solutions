/* ProShine Solutions: header, menu, inquiry form, pause button */
(() => {
'use strict';
const root=document.documentElement;
const f=id=>document.getElementById(id);
const WA='923188336530', MAIL='shahzaibahmed2384@gmail.com';
const wa=t=>'https://wa.me/'+WA+'?text='+encodeURIComponent(t);

/* header, mobile menu, reading progress */
const hdr=document.getElementById('hdr'),bur=document.getElementById('burger'),links=[...document.querySelectorAll('#nav a')];
const onScroll=()=>{hdr.classList.toggle('scr',scrollY>30);
 let cur='';for(const a of links)if(document.querySelector(a.hash).getBoundingClientRect().top<innerHeight*.5)cur=a.hash;
 links.forEach(a=>a.hash===cur?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'))};
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);onScroll();
const menu=o=>{hdr.classList.toggle('open',o);root.classList.toggle('lock',o);const t=bur.querySelector('b');if(t)t.textContent=o?'Close':'Menu';bur.setAttribute('aria-expanded',o);bur.setAttribute('aria-label',o?'Close menu':'Open menu')};
bur.addEventListener('click',()=>menu(!hdr.classList.contains('open')));
links.forEach(a=>a.addEventListener('click',()=>menu(false)));
addEventListener('keydown',e=>{if(e.key==='Escape'&&hdr.classList.contains('open')){menu(false);bur.focus()}});
document.addEventListener('click',e=>{if(!hdr.contains(e.target))menu(false)});

/* entrances */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv,.hd').forEach(el=>io.observe(el));

/* inquiry form */
const form=document.getElementById('form'),err=document.getElementById('f-err'),done=document.getElementById('done');
/* marks the first missing field, or returns true when all are fine */
const check=(rules,out,box)=>{let bad=null;
 for(const [id,ok,text] of rules){const el=f(id);el.classList.toggle('err',!ok);el.setAttribute('aria-invalid',!ok);if(!ok&&!bad)bad=[el,text]}
 out.textContent=bad?bad[1]:'';if(bad){box.classList.remove('on');bad[0].focus()}return !bad};
const val=id=>f(id).value.trim();
const phoneOk=p=>/^[+0-9()\s.-]+$/.test(p)&&/^\d{10,13}$/.test(p.replace(/\D/g,''));
const reveal=box=>{box.classList.add('on');box.scrollIntoView({behavior:root.classList.contains('still')?'auto':'smooth',block:'nearest'})};
form.addEventListener('submit',e=>{
 e.preventDefault();
 if(!check([['f-name',val('f-name'),'Please enter your name.'],['f-phone',phoneOk(val('f-phone')),'Please enter a full phone number, for example 0318 8336530.'],['f-city',val('f-city'),'Please choose your area.'],['f-service',val('f-service'),'Please choose a service.']],err,done))return;
 const lines=['New inquiry for ProShine Solutions','Name: '+val('f-name')];
 if(val('f-company'))lines.push('Company: '+val('f-company'));
 lines.push('Phone: '+val('f-phone'),'Area: '+val('f-city'),'Service: '+val('f-service'));
 if(val('f-msg'))lines.push('Message: '+val('f-msg'));
 const text=lines.join('\n');
 f('send-wa').href=wa(text);
 f('send-mail').href='mailto:'+MAIL+'?subject='+encodeURIComponent('Inquiry: '+val('f-service')+' – '+val('f-name'))+'&body='+encodeURIComponent(text);
 reveal(done);
});
/* an edit after "Send" would leave old details in the links, so ask to press it again */
form.addEventListener('input',()=>done.classList.remove('on'));

/* customer review: goes to the owner on WhatsApp */
const rf=f('r-form'),rdone=f('r-done');
rf.addEventListener('submit',e=>{
 e.preventDefault();
 const s=rf.querySelector('[name=stars]:checked');
 if(!s){f('r-err').textContent='Please choose a star rating.';rdone.classList.remove('on');rf.querySelector('[name=stars]').focus();return}
 if(!check([['r-name',val('r-name'),'Please enter your first name.'],['r-text',val('r-text'),'Please write a short review.']],f('r-err'),rdone))return;
 const lines=['Review for ProShine Solutions','Rating: '+s.value+' out of 5','Name: '+val('r-name')];
 if(val('r-area'))lines.push('Area: '+val('r-area'));
 if(val('r-service'))lines.push('Service: '+val('r-service'));
 lines.push('Review: '+val('r-text'),'May be shown on the website: '+(f('r-ok').checked?'Yes':'No'));
 f('r-send').href=wa(lines.join('\n'));reveal(rdone);
});
rf.addEventListener('input',()=>rdone.classList.remove('on'));

/* reviews from assets/reviews.js; nothing is shown until there are real ones */
const mk=(t,c,x)=>{const el=document.createElement(t);if(c)el.className=c;if(x)el.textContent=x;return el};
const starRow=n=>{const el=mk('span','rate');el.setAttribute('role','img');el.setAttribute('aria-label',n+' out of 5 stars');
 for(let i=1;i<=5;i++){const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS('http://www.w3.org/2000/svg','use');s.setAttribute('class','ico'+(i<=Math.round(n)?' full':''));u.setAttribute('href','#i-star');s.append(u);el.append(s)}return el};
const revs=(window.PROSHINE_REVIEWS||[]).filter(r=>r&&r.name&&r.text&&r.stars>=1&&r.stars<=5);
if(revs.length){
 const avg=(revs.reduce((a,r)=>a+r.stars,0)/revs.length).toFixed(1);
 f('r-avg').append(mk('b','',avg),mk('span','','out of 5, from '+revs.length+(revs.length>1?' customer reviews':' customer review')));f('r-avg').hidden=false;
 f('r-list').append(...revs.map(r=>{const li=mk('li'),q=mk('blockquote','',r.text),who=mk('p');who.append(mk('b','',r.name),mk('span','',[r.service,r.area].filter(Boolean).join(', ')));li.append(starRow(r.stars),q,who);return li}));f('r-list').hidden=false;
}
document.getElementById('yr').textContent=new Date().getFullYear();

/* choosing a service fills in the form */
document.querySelectorAll('[data-service]').forEach(a=>a.addEventListener('click',()=>{f('f-service').value=a.dataset.service;f('f-service').classList.remove('err');done.classList.remove('on')}));

/* pause or play all motion */
const pause=f('pause'),show=()=>{const s=root.classList.contains('still');pause.lastElementChild.textContent=s?'Play motion':'Pause motion'};show();
pause.addEventListener('click',()=>{const s=root.classList.toggle('still');try{s?localStorage.setItem('proshine-still','1'):localStorage.removeItem('proshine-still')}catch(e){}show();dispatchEvent(new Event('proshine-motion'))});
})();
