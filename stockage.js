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
window.claude={use:async n=>n==='db'?db:null};

// Sauvegarde et restauration, en bas de la page Budget
const COLS=['mois','depenses','reglages','regles','rentrees','projets','comptes','mouvements'];
const valide=o=>o&&o.format==='mes-depenses'&&o.version===1&&o.docs&&typeof o.docs==='object'&&!Array.isArray(o.docs)&&
  Object.entries(o.docs).every(([k,v])=>/^[a-z]+\/[\w-]+$/i.test(k)&&COLS.includes(k.split('/')[0])&&v&&typeof v==='object'&&!Array.isArray(v));
addEventListener('DOMContentLoaded',()=>{
  const $=i=>document.getElementById(i),dire=t=>$('sv-info').textContent=t;let attente=null;
  $('sv-export').onclick=async()=>{const d=new Date(),nom=`mes-depenses-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
    const f=new File([JSON.stringify({format:'mes-depenses',version:1,docs:D})],nom,{type:'application/json'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});dire('Sauvegarde prête.')}catch(e){if(e.name!=='AbortError')dire('La sauvegarde a échoué. Réessaie.')}return}
    const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);dire('Sauvegarde téléchargée.')};
  $('sv-import').onclick=()=>$('sv-fichier').click();
  $('sv-fichier').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let o;try{o=JSON.parse(await f.text())}catch{}
    if(!valide(o)){attente=null;$('sv-ok').hidden=true;dire('Ce fichier n’est pas une sauvegarde de l’application.');return}
    attente=o.docs;$('sv-ok').hidden=false;dire(`Ce fichier contient ${Object.keys(o.docs).length} éléments. Il remplacera tout ce qui est sur cet appareil.`)};
  $('sv-ok').onclick=()=>{try{ecrire(copie(attente));attente=null;$('sv-ok').hidden=true;dire('Données restaurées.')}catch{dire('Il n’y a pas assez de place sur cet appareil.')}};
});
}
