(function(){
const cfg=window.PSH_CONFIG||{},endpoint=(cfg.formEndpoint||'').trim(),wa=cfg.whatsappNumber||'966561584191';
function data(form){const x={};new FormData(form).forEach((v,k)=>x[k]=String(v).trim());return x}
function fallback(x){const lines=[x.type==='interest'?'إظهار اهتمام بمنتج':'طلب اتصال',`المنتج: ${x.product||'-'}`,`اسم الشركة: ${x.company||'-'}`,`الاسم: ${x.name||'-'}`,`رقم الهاتف: ${x.phone||'-'}`,x.email?`البريد: ${x.email}`:'',x.message?`ملاحظات: ${x.message}`:''].filter(Boolean);window.open(`https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`,'_blank','noopener')}
async function submit(form,success){const x=data(form);x.source=location.href;x.timestamp=new Date().toISOString();if(endpoint){try{await fetch(endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(x)});if(success){success.textContent='تم إرسال طلبك بنجاح. سنتواصل معك قريبًا.';success.style.display='block'}form.reset();return}catch(e){console.warn(e)}}if(success){success.textContent='سيتم فتح واتساب الآن لإرسال بيانات الطلب.';success.style.display='block'}fallback(x)}
const modal=document.getElementById('callbackModal'),open=document.getElementById('openCallbackModal'),close=document.getElementById('closeCallbackModal'),form=document.getElementById('callbackForm'),ok=document.getElementById('callbackSuccess');
if(open&&modal)open.addEventListener('click',()=>{modal.classList.add('open');modal.setAttribute('aria-hidden','false')});
if(close&&modal)close.addEventListener('click',()=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true')});
if(modal)modal.addEventListener('click',e=>{if(e.target===modal){modal.classList.remove('open');modal.setAttribute('aria-hidden','true')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&modal.classList.contains('open')){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');if(open)open.focus()}});
if(form)form.addEventListener('submit',e=>{e.preventDefault();submit(form,ok)});
const interest=document.getElementById('interestForm'),interestOk=document.getElementById('interestSuccess');
// The prices page opens the form with the product already chosen: index.html?product=...#contact
if(interest){const want=new URLSearchParams(location.search).get('product'),sel=interest.elements.product;if(want&&[...sel.options].some(o=>o.value===want))sel.value=want}
// The interest form goes to the platform's admin page (طلبات الاهتمام). If it cannot be sent, the visitor gets the reason and a WhatsApp link.
if(interest)interest.addEventListener('submit',async e=>{
  e.preventDefault();const b=interest.querySelector('[type=submit]'),t=b.textContent,x=data(interest);if(b.disabled)return;
  const tell=(m,bad)=>{interestOk.textContent=m;interestOk.classList.toggle('err',!!bad);interestOk.style.display='block'};
  b.disabled=true;b.textContent='جارٍ الإرسال';interestOk.style.display='none';
  try{
    const r=await fetch(cfg.platformUrl+'web_interest_send',{method:'POST',signal:AbortSignal.timeout(20000),headers:{apikey:cfg.platformKey,'content-type':'application/json'},body:JSON.stringify({p_product:x.product,p_company:x.company,p_name:x.name,p_phone:x.phone,p_email:x.email||null,p_note:x.message||null})});
    if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(/[\u0600-\u06FF]/.test(j.message||'')?j.message:'')}
    interest.reset();tell('وصلنا اهتمامك. سنتواصل معك قريبًا.');
  }catch(err){
    tell((/[\u0600-\u06FF]/.test(err.message)?err.message:'تعذر الإرسال. تحقق من الاتصال وحاول مرة أخرى.')+' أو ',true);
    const a=document.createElement('a');a.href='#';a.textContent='أرسلها عبر واتساب';a.addEventListener('click',ev=>{ev.preventDefault();fallback(x)});interestOk.append(a);
  }
  b.disabled=false;b.textContent=t;
});
})();