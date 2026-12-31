// Volet « Prochains achats » de la page Charges. achats/ID {nom, centimes, fait, creeLe}
// C'est une liste d'envies : centimes vaut null quand le montant n'est pas connu.
{
const $=i=>document.getElementById(i),A=window.App;
let db=null,achats=null;
const info=t=>$('ac-info').textContent=t,rate=()=>A.toast('Achat non enregistré. Vérifie ta connexion.');
const maj=(id,v)=>A.write(()=>db.doc('achats/'+id).update(v)).catch(()=>{dessiner(true);rate()});
function dessiner(force){
  if(!achats)return;
  const l=[...achats].sort((a,b)=>(a.creeLe||0)-(b.creeLe||0)),reste=l.filter(x=>!x.fait),faits=l.filter(x=>x.fait),t=reste.reduce((s,x)=>s+(x.centimes||0),0),sans=reste.filter(x=>x.centimes==null).length,c=A.calc(A.mois()),dispo=c.revenu-c.prevu-t;
  $('ac-ok').disabled=false;$('ac-total').textContent=[t?A.eur(t):'',sans?sans+' sans montant':''].filter(Boolean).join(' + ');
  info(!t||!c.revenu?'':dispo<0?`Ces achats dépassent de ${A.eur(-dispo)} ce qui te reste après tes charges du mois.`:`Après tes charges du mois et ces achats, il te resterait ${A.eur(dispo)}${sans?', sans compter ceux dont tu ne connais pas le montant':''}.`);
  if(!A.libre($('ac-liste').parentElement,()=>dessiner())&&!force)return;
  const html=(l,p)=>l.map((x,i)=>A.ligne(x,i,p,'de l’achat',`<label class="chk"><input type="checkbox" data-k="fait" ${x.fait?'checked':''}>Acheté</label>`)).join('');
  $('ac-liste').innerHTML=html(reste,'ac')||'<p class="empty">Aucun achat prévu. Ajoute le premier avec son montant.</p>';
  $('ac-faits').innerHTML=html(faits,'af');$('ac-faits-box').hidden=!faits.length}
for(const z of['ac-liste','ac-faits']){
  $(z).addEventListener('change',e=>{const k=e.target.dataset.k,x=achats.find(y=>y.id===e.target.closest('[data-id]')?.dataset.id);if(!k||!x)return;
    const v=k==='fait'?e.target.checked:k==='nom'?e.target.value.trim():e.target.value.trim()?A.parse(e.target.value):undefined; // champ vidé : montant inconnu
    if(v===null||v===''){A.toast(k==='nom'?'Un achat doit avoir un nom.':'Montant non reconnu. Exemple : 42,50');e.target.value=k==='nom'?x.nom:x.centimes==null?'':A.plain(x.centimes);return}
    setTimeout(()=>maj(x.id,{[k]:v??null}))});
  $(z).addEventListener('click',e=>{if(!e.target.closest('.x'))return;const {id,...v}=achats.find(y=>y.id===e.target.closest('[data-id]').dataset.id);document.activeElement?.blur();
    A.write(()=>db.doc('achats/'+id).delete()).then(()=>A.toast(v.nom+' : supprimé',()=>A.write(()=>db.doc('achats/'+id).set(v)).catch(rate)),()=>A.toast('Achat non supprimé. Vérifie ta connexion.'))});
  $(z).addEventListener('focusout',()=>setTimeout(()=>dessiner()))}
$('ac-inconnu').onchange=e=>{$('ac-prix').disabled=e.target.checked;if(e.target.checked)$('ac-prix').value=''};
$('ac-form').addEventListener('submit',async e=>{e.preventDefault();if(!achats||$('ac-ok').disabled)return;
  const err=t=>{$('ac-err').textContent=t;$('ac-err').hidden=!t},nom=$('ac-nom').value.trim(),prix=$('ac-prix').value.trim(),centimes=$('ac-inconnu').checked||!prix?null:A.parse(prix);
  if(!nom){err('Écris ce que tu veux acheter.');$('ac-nom').focus();return}if(centimes===null&&prix&&!$('ac-inconnu').checked){err('Montant non reconnu. Écris par exemple 42,50, ou laisse vide.');$('ac-prix').focus();return}
  err('');$('ac-ok').disabled=true;
  try{await A.write(()=>db.doc('achats/a-'+A.uid()).set({nom,centimes,fait:false,creeLe:Date.now()}));$('ac-nom').value=$('ac-prix').value='';$('ac-inconnu').checked=$('ac-prix').disabled=false;$('ac-nom').focus()}
  catch{err('Achat non enregistré. Vérifie ta connexion puis réessaie.')}$('ac-ok').disabled=false});
document.addEventListener('budget',()=>dessiner());
A.db.then(d=>{if(!d)return;db=d;d.collection('achats').onSnapshot(s=>{if(s.metadata.fromCache&&s.empty&&!achats)return;achats=s.docs.map(x=>({...x.data(),id:x.id}));dessiner()},()=>info('Tes achats ne répondent pas. Recharge la page.'))});
}
