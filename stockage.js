// Base de données locale : tout reste dans le navigateur de cet appareil, rien n'est envoyé.
// Reprend les fonctions utilisées par l'application : doc, collection, where, onSnapshot.
{
const CLE='mes-depenses',subs=new Set();
let D={};
const lire=()=>{try{const v=JSON.parse(localStorage.getItem(CLE)||'{}');return v&&typeof v==='object'?v:{}}catch{return{}}};
const copie=o=>JSON.parse(JSON.stringify(o));
const prevenir=()=>subs.forEach(f=>setTimeout(()=>subs.has(f)&&f()));
// La mémoire ne change que si l'écriture a réussi
const ecrire=n=>{try{localStorage.setItem(CLE,JSON.stringify(n))}catch(e){throw Object.assign(Error('stockage'),{code:'quota_exceeded'})}D=n;prevenir()};
const snap=p=>({id:p.split('/').pop(),exists:p in D,data:()=>p in D?copie(D[p]):undefined,metadata:{fromCache:false}});
const suivre=(lit,cb)=>{const f=()=>cb(lit());subs.add(f);setTimeout(()=>subs.has(f)&&f());return()=>subs.delete(f)};
const OPS={'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'>':(a,b)=>a>b,'<':(a,b)=>a<b};
const requete=(c,filtres=[])=>{const lit=()=>{const docs=Object.keys(D).filter(k=>k.startsWith(c+'/')&&filtres.every(([ch,op,v])=>OPS[op](D[k][ch],v))).map(snap);return{docs,empty:!docs.length,size:docs.length,metadata:{fromCache:false}}};
  return{where:(...f)=>requete(c,[...filtres,f]),get:async()=>lit(),onSnapshot:cb=>suivre(lit,cb)}};
const doc=p=>({get:async()=>snap(p),set:async v=>ecrire({...D,[p]:copie(v)}),
  update:async v=>{if(!(p in D))throw Error('absent');ecrire({...D,[p]:{...D[p],...copie(v)}})},
  delete:async()=>{const n={...D};delete n[p];ecrire(n)},onSnapshot:cb=>suivre(()=>snap(p),cb)});
D=lire();
addEventListener('storage',e=>{if(e.key===CLE||e.key===null){D=lire();prevenir()}});
navigator.storage?.persist?.().catch(()=>{});
const db={doc,collection:c=>requete(c)};
// Une image est gardée avec le reste des données, sous forme de data:
const fichiers={upload:b=>new Promise((ok,non)=>{const r=new FileReader();r.onload=()=>ok({url:r.result});r.onerror=()=>non(r.error);r.readAsDataURL(b)}),delete:async()=>{}};
window.claude={use:async n=>n==='db'?db:n==='assets'?fichiers:null};

// Sauvegarde et restauration, en bas de la page Budget
const COLS=['mois','depenses','reglages','regles','rentrees','projets','comptes','mouvements','achats'];
const bons=d=>d&&typeof d==='object'&&!Array.isArray(d)&&
  Object.entries(d).every(([k,v])=>/^[a-z]+\/[\w-]+$/i.test(k)&&COLS.includes(k.split('/')[0])&&v&&typeof v==='object'&&!Array.isArray(v));
const valide=o=>o&&o.format==='mes-depenses'&&o.version===1&&[o.docs,o.siVide||{},o.completer||{}].every(bons);
// Un fichier « ajout » complète les données au lieu de tout remplacer :
//   siVide : seulement pour une collection encore vide ; docs : écrits ; completer : champs ajoutés à un élément qui existe déjà
const ajouter=o=>{const n=copie(D),vide=c=>!Object.keys(D).some(k=>k.startsWith(c+'/'));
  for(const[k,v]of Object.entries(o.siVide||{}))if(vide(k.split('/')[0]))n[k]=v;
  Object.assign(n,o.docs);for(const[k,v]of Object.entries(o.completer||{}))if(n[k])n[k]={...n[k],...v};return n};
addEventListener('DOMContentLoaded',()=>{
  const $=i=>document.getElementById(i),dire=t=>$('sv-info').textContent=t;let attente=null;
  $('sv-export').onclick=async()=>{const d=new Date(),nom=`mes-depenses-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
    const f=new File([JSON.stringify({format:'mes-depenses',version:1,docs:D})],nom,{type:'application/json'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});dire('Sauvegarde prête.')}catch(e){if(e.name!=='AbortError')dire('La sauvegarde a échoué. Réessaie.')}return}
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);dire('Sauvegarde téléchargée.')};
  // Bandeau d'accueil : tant que les montants n'ont pas été chargés sur cet appareil
  const NON='mes-depenses-sans-fichier',refus=()=>{try{return localStorage.getItem(NON)}catch{return null}};let accueil=false;
  const bandeau=()=>$('bv').hidden=!!refus()||'reglages/imprevus'in D||'reglages/reste'in D;
  const bvErr=x=>{$('bv-err').textContent=x;$('bv-err').hidden=!x};
  subs.add(bandeau);bandeau();
  $('bv-ok').onclick=()=>{accueil=true;$('sv-fichier').click()};
  $('bv-non').onclick=()=>{try{localStorage.setItem(NON,'1')}catch{}$('bv').hidden=true};
  $('sv-import').onclick=()=>{accueil=false;$('sv-fichier').click()};
  $('sv-fichier').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let o;try{o=JSON.parse(await f.text())}catch{}
    if(!valide(o)){attente=null;$('sv-ok').hidden=true;bvErr('Ce fichier ne contient pas tes montants. Choisis « mes-nouveaux-montants.json ».');dire('Ce fichier n’est pas une sauvegarde de l’application.');return}
    bvErr('');
    // Depuis le bandeau, un ajout ou un appareil vide se charge sans autre question
    if(accueil&&(o.ajout||!Object.keys(D).length)){try{ecrire(o.ajout?ajouter(o):copie(o.docs));location.hash='compte';scrollTo(0,0);window.App?.toast('Tes montants sont chargés')}catch{bvErr('Il n’y a pas assez de place sur cet appareil.')}return}
    if(accueil)location.hash='budget';
    attente=o;$('sv-ok').hidden=false;$('sv-ok').textContent=o.ajout?'Ajouter à mes données':'Remplacer mes données';dire(o.ajout?'Ce fichier ajoute de nouveaux montants. Les dépenses déjà notées sont gardées.':`Ce fichier contient ${Object.keys(o.docs).length} éléments. Il remplacera tout ce qui est sur cet appareil.`)};
  $('sv-ok').onclick=()=>{try{ecrire(attente.ajout?ajouter(attente):copie(attente.docs));attente=null;$('sv-ok').hidden=true;dire('Données restaurées.')}catch{dire('Il n’y a pas assez de place sur cet appareil.')}};
});
}
