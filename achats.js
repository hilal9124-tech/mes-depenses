// Volet « Prochains achats » de la page Charges. achats/ID {nom, centimes, fait, creeLe}
{
const $=i=>document.getElementById(i),A=window.App;
let db=null,achats=null;
const info=t=>$('ac-info').textContent=t,rate=()=>A.toast('Achat non enregistré. Vérifie ta connexion.');
const maj=(id,v)=>A.write(()=>db.doc('achats/'+id).update(v)).catch(()=>{dessiner(true);rate()});
function dessiner(force){
  if(!achats)return;
  const l=[...achats].sort((a,b)=>(a.creeLe||0)-(b.creeLe||0)),reste=l.filter(x=>!x.fait),faits=l.filter(x=>x.fait),t=reste.reduce((s,x)=>s+x.centimes,0),c=A.calc(A.mois()),dispo=c.revenu-c.prevu-t;
  $('ac-ok').disabled=false;$('ac-total').textContent=reste.length?A.eur(t):'';
  info(!reste.length||!c.revenu?'':dispo<0?`Ces achats dépassent de ${A.eur(-dispo)} ce qui te reste après tes charges du mois.`:`Après tes charges du mois et ces achats, il te resterait ${A.eur(dispo)}.`);
  if(!A.libre($('ac-liste').parentElement,()=>dessiner())&&!force)return;
  const html=(l,p)=>l.map((x,i)=>A.ligne(x,i,p,'de l’achat',`<label class="chk"><input type="checkbox" data-k="fait" ${x.fait?'checked':''}>Acheté</label>`)).join('');
  $('ac-liste').innerHTML=html(reste,'ac')||'<p class="empty">Aucun achat prévu. Ajoute le premier avec son montant.</p>';
  $('ac-faits').innerHTML=html(faits,'af');$('ac-faits-box').hidden=!faits.length}
for(const z of['ac-liste','ac-faits']){
  $(z).addEventListener('change',e=>{const k=e.target.dataset.k,x=achats.find(y=>y.id===e.target.closest('[data-id]')?.dataset.id);if(!k||!x)return;
    const v=k==='fait'?e.target.checked:k==='nom'?e.target.value.trim():A.parse(e.target.value);
    if(v===null||v===''){A.toast(k==='nom'?'Un achat doit avoir un nom.':'Montant non reconnu. Exemple : 42,50');e.target.value=k==='nom'?x.nom:A.plain(x.centimes);return}
    setTimeout(()=>maj(x.id,{[k]:v}))});
  $(z).addEventListener('click',e=>{if(!e.target.closest('.x'))return;const {id,...v}=achats.find(y=>y.id===e.target.closest('[data-id]').dataset.id);document.activeElement?.blur();
    A.write(()=>db.doc('achats/'+id).delete()).then(()=>A.toast(v.nom+' : supprimé',()=>A.write(()=>db.doc('achats/'+id).set(v)).catch(rate)),()=>A.toast('Achat non supprimé. Vérifie ta connexion.'))});
  $(z).addEventListener('focusout',()=>setTimeout(()=>dessiner()))}
$('ac-form').addEventListener('submit',async e=>{e.preventDefault();if(!achats||$('ac-ok').disabled)return;
  const err=t=>{$('ac-err').textContent=t;$('ac-err').hidden=!t},nom=$('ac-nom').value.trim(),centimes=A.parse($('ac-prix').value);
  if(!nom){err('Écris ce que tu veux acheter.');$('ac-nom').focus();return}if(!centimes){err('Écris un montant, par exemple 42,50.');$('ac-prix').focus();return}
  err('');$('ac-ok').disabled=true;
  try{await A.write(()=>db.doc('achats/a-'+A.uid()).set({nom,centimes,fait:false,creeLe:Date.now()}));$('ac-nom').value=$('ac-prix').value='';$('ac-nom').focus()}
  catch{err('Achat non enregistré. Vérifie ta connexion puis réessaie.')}$('ac-ok').disabled=false});
document.addEventListener('budget',()=>dessiner());
A.db.then(d=>{if(!d)return;db=d;d.collection('achats').onSnapshot(s=>{if(s.metadata.fromCache&&s.empty&&!achats)return;achats=s.docs.map(x=>({...x.data(),id:x.id}));dessiner()},()=>info('Tes achats ne répondent pas. Recharge la page.'))});
}
