// Pages « Budget planning » (#projets) et « Compte » (#compte), chargée après le script principal (window.App). Montants en centimes.
//   projets/ID     {nom, objectif, compte, ordre, note, image}   image : fichier de la page, fichier envoyé ou data:
//   comptes/ID     {nom, solde, date, ordre, usage, enveloppes:[{nom, centimes}]}   page « Compte » (#compte)
//   reglages/planning {date}   date écrite par la personne en haut du tableau
//   mouvements/ID  {projet, centimes, date, note}   négatif = retrait
// Épargné d'un projet = somme de ses mouvements : ajouter de l'argent = créer un mouvement.
{
const $=i=>document.getElementById(i);
const {esc,eur,parse,plain,toast,uid}=App;
const num=v=>Number.isFinite(+v)?Math.round(+v):0;
const auj=()=>App.dayAgo(0);
const jour=s=>/^\d{4}-\d\d-\d\d$/.test(s)?new Date(s+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'date inconnue';
const D={projets:null,comptes:null,mouvements:null};
let db=null,fichiers=null;const dlg=$('pj-dlg');
const mvts=id=>D.mouvements.filter(m=>m.projet===id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const epargne=id=>mvts(id).reduce((s,m)=>s+num(m.centimes),0);
const trouve=(c,id)=>D[c].find(x=>x.id===id);
const parOrdre=(a,b)=>num(a.ordre)-num(b.ordre)||String(a.nom).localeCompare(String(b.nom),'fr');

// Une image vient de la base : seules ces trois formes sont acceptées
const imageOk=u=>typeof u==='string'&&/^(images\/[\w-]+\.jpg|\/_blob\/[\w-]+|data:image\/(jpeg|png|webp);base64,[\w+\/=]+)$/.test(u);
const pourcent=(e,o)=>o>0?e>=o?100:Math.max(0,Math.min(99,Math.round(e/o*100))):0;
const photo=(p,pc)=>`<div class="pj-img">${imageOk(p?.image)?`<img src="${esc(p.image)}" alt="">`:App.rond(p?.nom||'projet')}${pc===undefined?'':`<b>${pc} %</b>`}</div>`;
function carte(p){
  const e=epargne(p.id),o=num(p.objectif),pc=pourcent(e,o),fini=o>0&&e>=o;
  return `<article class="pj-card pj-projet${fini?' pj-fini':''}" data-p="${esc(p.id)}">${photo(p,pc)}
<div class="pj-corps"><h3>${esc(p.nom)}</h3><p class="pj-somme">${eur(e)} / ${eur(o)}</p>
<div class="pj-jauge" role="progressbar" aria-label="Réussite de ${esc(p.nom)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${pc}%"></i></div>
<p class="pj-note">${fini?'Objectif atteint':'Il reste '+eur(o-e)}${p.note?'<br>'+esc(p.note):''}</p>
<div class="pj-acts"><button type="button" class="pj-b pj-main pj-plus" data-a="ajout" aria-label="Ajouter de l'argent à ${esc(p.nom)}">+</button><button type="button" class="pj-b" data-a="modif" aria-label="Modifier ${esc(p.nom)}">Modifier</button></div></div></article>`}
const TEINTES=['#5b72ff','#2bcb9a','#f3b04b','#ff6f91','#8159e6','#2583c4'];
function compte(c,i){
  const ps=D.projets.filter(p=>p.compte===c.id).sort(parOrdre),env=Array.isArray(c.enveloppes)?c.enveloppes:[];
  return `<article class="pj-card" data-c="${esc(c.id)}"><div class="pj-row"><span class="ic" style="background:${TEINTES[i%6]}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 18v-7M14 18v-7M18 18v-7M6 18v-7M3 22h18"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/></svg></span><div><h3>${esc(c.nom)}</h3><p class="pj-note">Au ${jour(c.date)}</p></div><b>${eur(num(c.solde))}</b></div>
${c.usage?`<p class="pj-usage">${esc(c.usage)}</p>`:''}
${env.length?`<div><p class="pj-note">Ce que contient ce compte</p><ul class="pj-list">${env.map(x=>`<li><span>${esc(x.nom)}</span><b>${eur(num(x.centimes))}</b></li>`).join('')}</ul></div>`:''}
${ps.length?`<p class="pj-note">Projets du planning liés : ${ps.map(p=>esc(p.nom)).join(', ')}</p>`:''}
<div class="pj-acts"><button type="button" class="pj-b" data-a="compte" aria-label="Modifier ${esc(c.nom)}">Modifier</button></div></article>`}
function rendu(){
  if(!D.projets||!D.comptes||!D.mouvements)return;
  const f=document.activeElement,cf=f?.closest?.('article'),cle=cf&&[cf.dataset.p,cf.dataset.c,f.dataset.a];
  const ps=[...D.projets].sort(parOrdre),ok=ps.filter(p=>num(p.objectif)>0&&epargne(p.id)>=num(p.objectif)),cs=[...D.comptes].sort(parOrdre);
  $('pj-new').disabled=$('cp-new').disabled=false;$('cp-maj').disabled=!cs.length;
  $('pj-somme').innerHTML=App.grand(ps.reduce((s,p)=>s+epargne(p.id),0));
  $('pj-total').textContent=ps.length?`mis de côté sur ${eur(ps.reduce((s,p)=>s+num(p.objectif),0))}, ${ok.length} ${ok.length>1?'objectifs atteints':'objectif atteint'} sur ${ps.length}`:'Aucun projet pour le moment. Crée le premier.';
  $('pj-liste').innerHTML=ps.map(carte).join('');
  const total=cs.reduce((s,c)=>s+num(c.solde),0),ds=cs.map(c=>String(c.date)).sort();
  $('cp-total').innerHTML=App.grand(total);
  $('cp-date').textContent=!cs.length?'Aucun compte pour le moment. Ajoute le premier.':ds[0]===ds.at(-1)?`Actualisé le ${jour(ds[0])}`:`Soldes actualisés entre le ${jour(ds[0])} et le ${jour(ds.at(-1))}`;
  $('cp-bar').hidden=!total;$('cp-bar').innerHTML=cs.map((c,i)=>`<i style="width:${Math.max(0,num(c.solde))/Math.max(1,total)*100}%;background:${TEINTES[i%6]}"></i>`).join('');
  $('pj-comptes').innerHTML=cs.map(compte).join('');
  if(cle)[...document.querySelectorAll('article')].find(a=>a.dataset.p===cle[0]&&a.dataset.c===cle[1])?.querySelector(`[data-a="${cle[2]}"]`)?.focus({preventScroll:true});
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

// Bouton « Supprimer » à deux temps, au bas d'une fenêtre
function supprimer({f,agir},alerte,fn){const b=document.createElement('button');b.type='button';b.className='pj-b danger';b.textContent='Supprimer';let sur=false;
  b.onclick=()=>{if(!sur){sur=true;b.textContent='Confirmer la suppression';f.querySelector('.pj-err').textContent=alerte;return}agir(()=>App.write(fn))};f.querySelector('.pj-acts').append(b)}
// Réduit une photo à 800 px au plus, en JPEG
async function reduire(fichier){const i=await createImageBitmap(fichier),k=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
  const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);
  return new Promise((ok,non)=>c.toBlob(b=>b?ok(b):non(Error('image')),'image/jpeg',.8))}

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
  const neuf=!p,av=neuf?0:epargne(p.id),id=neuf?'p-'+uid():p.id,idM=uid();let image=null;
  const fen=ouvre(neuf?'Nouveau projet':'Modifier '+p.nom,`<div class="pj-choix" id="pj-choix">${photo(p)}<div${fichiers?'':' hidden'}><button type="button" class="pj-b" id="pj-img-b">${p?.image?"Changer l'image":'Choisir une image'}</button><input type="file" id="pj-img-f" accept="image/*" hidden></div></div>
<label>Nom<input type="text" name="nom" maxlength="60" autocomplete="off" value="${esc(p?.nom)}"></label>
<label>Objectif (€)<input type="text" name="objectif" inputmode="decimal" autocomplete="off" value="${neuf?'':plain(num(p.objectif))}"></label>
<label>Déjà mis de côté (€)<input type="text" name="epargne" inputmode="decimal" autocomplete="off" value="${plain(av)}"></label>
<label>Précision (facultatif)<input type="text" name="note" maxlength="80" autocomplete="off" value="${esc(p?.note)}"></label>
<label>Compte où se trouve l'argent<select name="compte"><option value="">À préciser</option>${[...D.comptes].sort(parOrdre).map(c=>`<option value="${esc(c.id)}"${c.id===p?.compte?' selected':''}>${esc(c.nom)}</option>`).join('')}</select></label>`,e=>{
    const nom=texte(e.nom.value,'le nom du projet'),objectif=montant(e.objectif.value,"l'objectif",1),ep=montant(e.epargne.value,'le montant déjà mis de côté');
    const ref=db.doc('projets/'+id),champs={nom,objectif,compte:e.compte.value,note:e.note.value.trim()},diff=ep-av;
    return App.write(async()=>{
      if(image){const r=await fichiers.upload(image);champs.image=r.url?.startsWith('data:')?r.url:'/_blob/'+r.id}
      await(neuf?ref.set({...champs,ordre:Math.max(0,...D.projets.map(x=>num(x.ordre)))+1}):ref.update(champs));
      if(diff)await nouvelle(idM,id,diff,auj(),neuf?'Montant de départ':'Correction du montant');
      if(image&&p?.image?.startsWith('/_blob/'))fichiers.delete(p.image.slice(7)).catch(()=>{})})});
  const {f}=fen;
  $('pj-img-b').onclick=()=>$('pj-img-f').click();
  $('pj-img-f').onchange=async e=>{const x=e.target.files[0];if(!x)return;const err=f.querySelector('.pj-err');err.textContent='';
    try{image=await reduire(x);const u=URL.createObjectURL(image),i=new Image();i.alt='';i.onload=()=>URL.revokeObjectURL(u);i.src=u;f.querySelector('.pj-img').replaceChildren(i)}
    catch{err.textContent="Cette image ne peut pas être lue. Essaie une photo JPEG ou PNG."}};
  if(!neuf){const h=document.createElement('button');h.type='button';h.className='pj-b';h.textContent='Historique';h.onclick=()=>histo(p);f.querySelector('.pj-acts').append(h);
    supprimer(fen,'Le projet et son historique seront effacés pour de bon.',async()=>{for(const m of mvts(p.id))await db.doc('mouvements/'+m.id).delete();await db.doc('projets/'+p.id).delete();if(p.image?.startsWith('/_blob/'))fichiers?.delete(p.image.slice(7)).catch(()=>{})})}}
function histo(p){
  const ms=mvts(p.id);
  const {f,agir}=ouvre('Historique de '+p.nom,ms.length?`<ul class="pj-list" style="margin-bottom:14px">${ms.map(m=>`<li><span>${jour(m.date)}${m.note?'<br><span class="pj-note">'+esc(m.note)+'</span>':''}</span><b>${num(m.centimes)>0?'+':''}${eur(num(m.centimes))}</b><button type="button" class="pj-link" data-m="${esc(m.id)}">Annuler</button></li>`).join('')}</ul>`:'<p>Aucun mouvement pour le moment.</p>');
  f.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.textContent==='Annuler'){b.textContent='Confirmer';return}agir(()=>App.write(()=>db.doc('mouvements/'+b.dataset.m).delete()))})}
function majCompte(c){
  const neuf=!c,id=neuf?'c-'+uid():c.id,env=[...(Array.isArray(c?.enveloppes)?c.enveloppes:[]),{nom:'',centimes:''},{nom:'',centimes:''}];
  const fen=ouvre(neuf?'Nouveau compte':c.nom,`<label>Nom<input type="text" name="nom" maxlength="60" autocomplete="off" value="${esc(c?.nom)}"></label>
<label>Solde (€)<input type="text" name="solde" inputmode="decimal" autocomplete="off" value="${neuf?'':plain(num(c.solde))}"></label>
<label>Date du solde<input type="date" name="date" value="${neuf?auj():esc(c.date)}"></label>
<label>À quoi il sert (facultatif)<input type="text" name="usage" maxlength="140" autocomplete="off" value="${esc(c?.usage)}"></label>
<p style="margin:0 0 8px">Ce que contient ce compte (facultatif)</p>${env.map((x,i)=>`<div class="pj-env"><input type="text" name="en${i}" aria-label="Nom de la part ${i+1}" placeholder="Nom" maxlength="40" autocomplete="off" value="${esc(x.nom)}"><input type="text" name="em${i}" aria-label="Montant de la part ${i+1}" placeholder="€" inputmode="decimal" autocomplete="off" value="${x.centimes===''?'':plain(num(x.centimes))}"></div>`).join('')}`,e=>{
    const nom=texte(e.nom.value,'le nom du compte'),solde=montant(e.solde.value,'le solde');if(!e.date.value)throw Error('Choisis une date.');
    const enveloppes=env.map((_,i)=>[e['en'+i].value.trim(),e['em'+i].value]).filter(([n,m])=>n||m.trim()).map(([n,m])=>({nom:texte(n,'le nom de chaque part'),centimes:montant(m,`le montant de « ${n} »`)}));
    const v={nom,solde,date:e.date.value,usage:e.usage.value.trim(),enveloppes},ref=db.doc('comptes/'+id);
    return App.write(()=>neuf?ref.set({...v,ordre:Math.max(0,...D.comptes.map(x=>num(x.ordre)))+1}):ref.update(v))});
  if(!neuf)supprimer(fen,'Le compte sera effacé pour de bon. Tes projets sont gardés.',()=>db.doc('comptes/'+id).delete())}
// Tous les soldes d'un coup, avec une seule date
function majSoldes(){const cs=[...D.comptes].sort(parOrdre);
  ouvre('Mettre à jour les soldes',`<label>Date d'actualisation<input type="date" name="date" value="${auj()}"></label>${cs.map((c,i)=>`<label>${esc(c.nom)} (€)<input type="text" name="s${i}" inputmode="decimal" autocomplete="off" value="${plain(num(c.solde))}"></label>`).join('')}`,e=>{
    const date=e.date.value;if(!date)throw Error('Choisis une date.');const v=cs.map((c,i)=>montant(e['s'+i].value,`le solde de « ${c.nom} »`));
    return App.write(async()=>{for(const[i,c]of cs.entries())await db.doc('comptes/'+c.id).update({solde:v[i],date})})})}

for(const v of['v-projets','v-compte'])$(v).addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b||!db)return;const art=b.closest('article'),p=art.dataset.p&&trouve('projets',art.dataset.p),a=b.dataset.a;
  if(a==='compte')majCompte(trouve('comptes',art.dataset.c));else if(p)({ajout,modif})[a](p)});
$('pj-new').onclick=()=>modif(null);$('cp-new').onclick=()=>majCompte(null);$('cp-maj').onclick=majSoldes;
let datePl='';
$('pj-date').onchange=e=>{const date=e.target.value;if(!db||!date||date===datePl)return;
  App.write(()=>db.doc('reglages/planning').set({date})).then(()=>toast('Date du tableau enregistrée'),()=>{e.target.value=datePl;toast('Date non enregistrée. Vérifie ta connexion.')})};

App.view('compte',rendu);
App.view('projets',rendu);
const dire=t=>$('pj-msg').textContent=t;
(async()=>{
  const t=setTimeout(()=>dire('Tes projets ne répondent pas encore. Ils apparaîtront dès que la connexion revient.'),10000);
  db=await App.db;
  if(!db){clearTimeout(t);$('pj-total').textContent=$('pj-somme').textContent=$('cp-total').textContent='';$('cp-date').textContent='Ouvre la page en étant connecté à ton compte Claude.';dire('Tes projets ne peuvent pas être chargés ici. Ouvre la page en étant connecté à ton compte Claude.');return}
  window.claude.use('assets').then(a=>fichiers=a,()=>{});
  db.doc('reglages/planning').onSnapshot(s=>{if(s.metadata.fromCache&&!s.exists)return;datePl=s.data()?.date||'';$('pj-date').disabled=false;if(document.activeElement!==$('pj-date'))$('pj-date').value=datePl},()=>{});
  const vus=new Set();
  for(const c of Object.keys(D))db.collection(c).onSnapshot(s=>{
    if(!s.metadata.fromCache){vus.add(c);if(vus.size===3){clearTimeout(t);dire('')}}
    else if(s.empty&&!D[c])return;
    D[c]=s.docs.map(d=>({...d.data(),id:d.id}));rendu()
  },()=>{clearTimeout(t);dire('La connexion à tes données est coupée. Recharge la page pour continuer.')});
})();
}
