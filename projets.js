// Page « Mes projets » (#projets), chargée après le script principal (window.App). Montants en centimes.
//   projets/ID     {nom, objectif, compte, ordre, note}
//   comptes/ID     {nom, solde, date, ordre, enveloppes:[{nom, centimes}]}
//   mouvements/ID  {projet, centimes, date, note}   négatif = retrait
// Épargné d'un projet = somme de ses mouvements : ajouter de l'argent = créer un mouvement.
{
const $=i=>document.getElementById(i);
const {esc,eur,parse,plain,toast,uid}=App;
const num=v=>Number.isFinite(+v)?Math.round(+v):0;
const auj=()=>App.dayAgo(0);
const jour=s=>/^\d{4}-\d\d-\d\d$/.test(s)?new Date(s+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'date inconnue';
const D={projets:null,comptes:null,mouvements:null};
let db=null;const dlg=$('pj-dlg');
const mvts=id=>D.mouvements.filter(m=>m.projet===id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const epargne=id=>mvts(id).reduce((s,m)=>s+num(m.centimes),0);
const trouve=(c,id)=>D[c].find(x=>x.id===id);
const parOrdre=(a,b)=>num(a.ordre)-num(b.ordre)||String(a.nom).localeCompare(String(b.nom),'fr');

function carte(p){
  const e=epargne(p.id),o=num(p.objectif),pc=o>0?Math.max(0,Math.floor(e/o*100+1e-9)):0,c=p.compte&&trouve('comptes',p.compte);
  return `<article class="pj-card${e>=o&&o>0?' pj-fini':''}" data-p="${esc(p.id)}"><div class="pj-row"><div class="pj-ring" style="--p:${Math.min(100,pc)}%" role="progressbar" aria-label="${esc(p.nom)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,pc)}">${pc} %</div>
<div><h3>${esc(p.nom)}</h3><p class="pj-somme">${eur(e)} sur ${eur(o)}</p>
<p class="pj-note">${e>=o&&o>0?'Objectif atteint':'Il reste '+eur(o-e)}${p.note?', '+esc(p.note):''}</p></div></div>
${c?`<button type="button" class="pj-link" data-a="voir" data-c="${esc(c.id)}">Argent sur : ${esc(c.nom)}</button>`:`<button type="button" class="pj-link" data-a="modif">Choisir le compte</button>`}
<div class="pj-acts"><button type="button" class="pj-b pj-main" data-a="ajout" aria-label="Ajouter de l'argent à ${esc(p.nom)}">Ajouter</button><button type="button" class="pj-b" data-a="modif">Modifier</button><button type="button" class="pj-b" data-a="histo">Historique</button></div></article>`}
function compte(c){
  const ps=D.projets.filter(p=>p.compte===c.id).sort(parOrdre),env=Array.isArray(c.enveloppes)?c.enveloppes:[];
  return `<article class="pj-card" id="pj-c-${esc(c.id)}" data-c="${esc(c.id)}" tabindex="-1"><div class="pj-row pj-cpt">${App.rond(c.nom)}<div><h3>${esc(c.nom)}</h3><p class="pj-note">Solde au ${jour(c.date)}</p></div><b>${eur(num(c.solde))}</b></div>
${ps.length?`<div><p class="pj-note">Projets liés à ce compte</p><ul class="pj-list">${ps.map(p=>`<li><span>${esc(p.nom)}</span><b>${eur(epargne(p.id))}</b></li>`).join('')}</ul></div>`:'<p class="pj-note">Aucun projet lié à ce compte.</p>'}
${env.length?`<div><p class="pj-note">Enveloppes notées au ${jour(c.date)}</p><ul class="pj-list">${env.map(x=>`<li><span>${esc(x.nom)}</span><b>${eur(num(x.centimes))}</b></li>`).join('')}</ul></div>`:''}
<div class="pj-acts"><button type="button" class="pj-b" data-a="compte">Mettre à jour le compte</button></div></article>`}
function rendu(){
  if(!D.projets||!D.comptes||!D.mouvements)return;
  const f=document.activeElement,cf=f?.closest?.('#v-projets article'),cle=cf&&[cf.dataset.p,cf.dataset.c,f.dataset.a];
  const ps=[...D.projets].sort(parOrdre),fini=p=>num(p.objectif)>0&&epargne(p.id)>=num(p.objectif);
  const ok=ps.filter(fini),en=ps.filter(p=>!fini(p));
  $('pj-new').disabled=false;
  $('pj-somme').innerHTML=App.grand(ps.reduce((s,p)=>s+epargne(p.id),0));
  $('pj-total').textContent=ps.length?`épargnés sur ${eur(ps.reduce((s,p)=>s+num(p.objectif),0))}, ${ok.length} ${ok.length>1?'objectifs atteints':'objectif atteint'} sur ${ps.length}.`:'Aucun projet pour le moment. Crée le premier.';
  $('pj-cours').innerHTML=en.map(carte).join('');$('pj-ok').innerHTML=ok.map(carte).join('');$('pj-ok-h').hidden=!ok.length;
  $('pj-comptes').innerHTML=[...D.comptes].sort(parOrdre).map(compte).join('');$('pj-cpt-h').hidden=!D.comptes.length;
  if(cle)[...document.querySelectorAll('#v-projets article')].find(a=>a.dataset.p===cle[0]&&a.dataset.c===cle[1])?.querySelector(`[data-a="${cle[2]}"]`)?.focus({preventScroll:true});
}
// --- fenêtres ---
function ouvre(titre,corps,ok,bouton='Enregistrer'){
  dlg.innerHTML=`<form novalidate><h3 id="pj-dlg-t">${esc(titre)}</h3>${corps}<p class="pj-err" role="alert"></p><div class="pj-acts">${ok?`<button class="pj-b pj-main">${bouton}</button>`:''}<button type="button" class="pj-b" data-x>Fermer</button></div></form>`;
  const f=dlg.firstElementChild,err=f.querySelector('.pj-err');
  const agir=async fn=>{const bs=f.querySelectorAll('button');err.textContent='';let m;
    try{m=fn()}catch(e){err.textContent=e.message;return}
    bs.forEach(b=>b.disabled=true);
    try{await m;if(dlg.firstElementChild===f)dlg.close()}
    catch(e){err.textContent="L'enregistrement n'a pas marché. Vérifie ta connexion, puis réessaie.";bs.forEach(b=>b.disabled=false)}};
  f.onsubmit=e=>{e.preventDefault();if(ok)agir(()=>ok(f.elements))};
  f.querySelector('[data-x]').onclick=()=>dlg.close();
  if(!dlg.open)dlg.showModal();
  return{f,agir}}
const montant=(s,quoi,min=0)=>{const n=parse(s);if(n===null||n<min)throw Error(`Écris ${quoi} en euros, par exemple 150 ou 49,90.`);return n};
const texte=(s,quoi)=>{s=s.trim();if(!s)throw Error(`Écris ${quoi}.`);return s};
const nouvelle=(id,projet,centimes,date,note)=>db.doc('mouvements/'+id).set({projet,centimes,date,note});

function ajout(p){
  const id=uid();
  const {f}=ouvre(p.nom,`<p class="pj-note" style="margin-bottom:12px">${eur(epargne(p.id))} épargnés sur ${eur(p.objectif)}</p>
<fieldset class="pj-seg"><label><input type="radio" name="sens" value="1" checked>Ajouter</label><label><input type="radio" name="sens" value="-1">Retirer</label></fieldset>
<label>Montant (€)<input type="text" name="montant" id="pj-f-montant" inputmode="decimal" autocomplete="off"></label>
<label>Date<input type="date" name="date" id="pj-f-date" value="${auj()}"></label>
<label>Note (facultatif)<input type="text" name="note" id="pj-f-note" maxlength="80" autocomplete="off"></label>`,e=>{
    const m=montant(e.montant.value,'le montant',1),s=+e.sens.value;
    if(!e.date.value)throw Error('Choisis une date.');
    if(s<0&&m>epargne(p.id))throw Error(`Ce projet contient ${eur(epargne(p.id))}, tu ne peux pas retirer plus.`);
    return App.write(()=>nouvelle(id,p.id,s*m,e.date.value,e.note.value.trim())).then(()=>toast(`${p.nom} : ${eur(m)} ${s>0?'ajoutés':'retirés'}`,()=>App.write(()=>db.doc('mouvements/'+id).delete()).then(()=>toast('Annulé'),()=>toast("Rien n'a été annulé. Vérifie ta connexion."))))});
  f.elements.montant.focus()}
function modif(p){
  const neuf=!p,av=neuf?0:epargne(p.id),id=neuf?'p-'+uid():p.id,idM=uid();
  const {f,agir}=ouvre(neuf?'Nouveau projet':'Modifier '+p.nom,`<label>Nom<input type="text" name="nom" maxlength="60" autocomplete="off" value="${esc(p?.nom)}"></label>
<label>Objectif (€)<input type="text" name="objectif" inputmode="decimal" autocomplete="off" value="${neuf?'':plain(num(p.objectif))}"></label>
<label>Déjà épargné (€)<input type="text" name="epargne" inputmode="decimal" autocomplete="off" value="${plain(av)}"></label>
<label>Compte où se trouve l'argent<select name="compte"><option value="">À préciser</option>${[...D.comptes].sort(parOrdre).map(c=>`<option value="${esc(c.id)}"${c.id===p?.compte?' selected':''}>${esc(c.nom)}</option>`).join('')}</select></label>`,e=>{
    const nom=texte(e.nom.value,'le nom du projet'),objectif=montant(e.objectif.value,"l'objectif",1),ep=montant(e.epargne.value,'le montant déjà épargné');
    const ref=db.doc('projets/'+id),champs={nom,objectif,compte:e.compte.value};
    const diff=ep-av;
    return App.write(async()=>{await(neuf?ref.set({...champs,ordre:Math.max(0,...D.projets.map(x=>num(x.ordre)))+1}):ref.update(champs));
      if(diff)await nouvelle(idM,id,diff,auj(),neuf?'Montant de départ':'Correction du montant')})});
  if(!neuf){const b=document.createElement('button');b.type='button';b.className='pj-b';b.textContent='Supprimer';let sur=false;
    b.onclick=()=>{if(!sur){sur=true;b.textContent='Confirmer la suppression';f.querySelector('.pj-err').textContent='Le projet et son historique seront effacés pour de bon.';return}
      agir(()=>App.write(async()=>{for(const m of mvts(p.id))await db.doc('mouvements/'+m.id).delete();await db.doc('projets/'+p.id).delete()}))};
    f.querySelector('.pj-acts').append(b)}}
function histo(p){
  const ms=mvts(p.id);
  const {f,agir}=ouvre('Historique de '+p.nom,ms.length?`<ul class="pj-list" style="margin-bottom:14px">${ms.map(m=>`<li><span>${jour(m.date)}${m.note?'<br><span class="pj-note">'+esc(m.note)+'</span>':''}</span><b>${num(m.centimes)>0?'+':''}${eur(num(m.centimes))}</b><button type="button" class="pj-link" data-m="${esc(m.id)}">Annuler</button></li>`).join('')}</ul>`:'<p>Aucun mouvement pour le moment.</p>');
  f.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.textContent==='Annuler'){b.textContent='Confirmer';return}agir(()=>App.write(()=>db.doc('mouvements/'+b.dataset.m).delete()))})}
function majCompte(c){
  const env=[...(Array.isArray(c.enveloppes)?c.enveloppes:[]),{nom:'',centimes:''},{nom:'',centimes:''}];
  ouvre(c.nom,`<label>Solde (€)<input type="text" name="solde" inputmode="decimal" autocomplete="off" value="${plain(num(c.solde))}"></label>
<label>Date du solde<input type="date" name="date" value="${auj()}"></label>
<p style="margin:0 0 8px">Enveloppes dans ce compte (facultatif)</p>${env.map((x,i)=>`<div class="pj-env"><input type="text" name="en${i}" aria-label="Nom de l'enveloppe ${i+1}" placeholder="Nom" maxlength="40" autocomplete="off" value="${esc(x.nom)}"><input type="text" name="em${i}" aria-label="Montant de l'enveloppe ${i+1}" placeholder="€" inputmode="decimal" autocomplete="off" value="${x.centimes===''?'':plain(num(x.centimes))}"></div>`).join('')}`,e=>{
    const solde=montant(e.solde.value,'le solde');if(!e.date.value)throw Error('Choisis une date.');
    const enveloppes=env.map((_,i)=>[e['en'+i].value.trim(),e['em'+i].value]).filter(([n,m])=>n||m.trim()).map(([n,m])=>({nom:texte(n,"le nom de l'enveloppe"),centimes:montant(m,`le montant de « ${n} »`)}));
    const date=e.date.value;return App.write(()=>db.doc('comptes/'+c.id).update({solde,date,enveloppes}))})}

$('v-projets').addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b||!db)return;const art=b.closest('article'),p=art.dataset.p&&trouve('projets',art.dataset.p);
  const a=b.dataset.a;
  if(a==='voir'){const c=$('pj-c-'+b.dataset.c);c?.scrollIntoView({block:'center'});c?.focus({preventScroll:true})}
  else if(a==='compte')majCompte(trouve('comptes',art.dataset.c));
  else if(p)({ajout,modif,histo})[a](p)});
$('pj-new').onclick=()=>modif(null);

App.view('projets',rendu);
const dire=t=>$('pj-msg').textContent=t;
(async()=>{
  const t=setTimeout(()=>dire('Tes projets ne répondent pas encore. Ils apparaîtront dès que la connexion revient.'),10000);
  db=await App.db;
  if(!db){clearTimeout(t);$('pj-total').textContent=$('pj-somme').textContent='';dire('Tes projets ne peuvent pas être chargés ici. Ouvre la page en étant connecté à ton compte Claude.');return}
  const vus=new Set();
  for(const c of Object.keys(D))db.collection(c).onSnapshot(s=>{
    if(!s.metadata.fromCache){vus.add(c);if(vus.size===3){clearTimeout(t);dire('')}}
    else if(s.empty&&!D[c])return;
    D[c]=s.docs.map(d=>({...d.data(),id:d.id}));rendu()
  },()=>{clearTimeout(t);dire('La connexion à tes données est coupée. Recharge la page pour continuer.')});
})();
}
