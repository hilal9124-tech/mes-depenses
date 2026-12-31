// Volet « Mon argent restant » de la page Répartir. Montants en centimes.
//   reglages/reste     {montant, lignes:[{id, nom, centimes}]}   montant écrit à la main
//   reglages/imprevus  {total, dontNom, dont, parMois, seuil}
{
const $=i=>document.getElementById(i),A=window.App,copie=o=>JSON.parse(JSON.stringify(o));
const COUL=['#5b72ff','#ff6f91','#f3b04b','#2bcb9a','#8159e6','#2583c4','#c9622a'];
const S={reste:{montant:0,lignes:[]},imprevus:{total:0,dontNom:'',dont:0,parMois:0,seuil:0}},pret={},attente={reste:0,imprevus:0};let db=null;
const ecrire=(id,v)=>{if(document.activeElement!==$(id))$(id).value=v};
const barre=(z,parts,tot)=>$(z).innerHTML=parts.map(([c,v])=>`<i style="width:${tot?Math.max(0,v)/tot*100:0}%;background:${c}"></i>`).join('');
function sauver(k,change){
  if(!pret[k])return;const avant=S[k],n=copie(avant);change(n);S[k]=n;attente[k]++;dessiner();
  A.write(()=>db.doc('reglages/'+k).set(copie(n))).then(()=>attente[k]--,()=>{attente[k]--;if(S[k]===n)S[k]=avant;dessiner();A.toast('Non enregistré. Vérifie ta connexion.')})}
function dessiner(){
  if(pret.reste){
    const {montant,lignes}=S.reste,t=lignes.reduce((s,l)=>s+l.centimes,0),libre=montant-t,c=A.calc(A.dayAgo(0).slice(0,7)),calcul=c.revenu-c.prevu;
    $('rs-montant').disabled=$('rs-plus').disabled=false;ecrire('rs-montant',A.plain(montant));
    $('rs-bilan').textContent=libre<0?`Tu as réparti ${A.eur(-libre)} de trop.`:!libre?montant?'Tout est réparti.':'Écris le montant à répartir.':t?`${A.eur(libre)} ne sont pas encore définis.`:'Rien n’est encore défini.';
    $('rs-bilan').className=libre<0?'rs-trop':'';barre('rs-bar',lignes.map((l,i)=>[COUL[i%7],l.centimes]),Math.max(montant,t));
    $('rs-total').textContent=t?A.eur(t):'';
    $('rs-calcul').hidden=!c.revenu||calcul<0||calcul===montant;$('rs-calcul').textContent=`Utiliser ${A.eur(calcul)}`;
    $('rs-note').textContent=!c.revenu?'':calcul===montant?'Ce montant correspond à tes revenus moins tes charges du mois.':`Avec les montants de l’onglet Charges, tes revenus (${A.eur(c.revenu)}) moins tes charges (${A.eur(c.prevu)}) font ${A.eur(calcul)}.`;
    if(A.libre($('rs-lignes'),dessiner))
      $('rs-lignes').innerHTML=lignes.map((l,i)=>A.ligne(l,i,'rs','de la destination')).join('')||'<p class="empty">Pas encore défini. Ajoute une destination et son montant quand tu auras décidé.</p>'}
  if(pret.imprevus){
    const {total,dontNom,dont,parMois,seuil}=S.imprevus;
    for(const e of document.querySelectorAll('[data-i]')){e.disabled=false;ecrire(e.id,e.dataset.i==='dontNom'?dontNom:A.plain(S.imprevus[e.dataset.i]))}
    $('im-total').innerHTML=A.grand(total);
    $('im-etat').textContent=[dont?`dont ${A.eur(dont)} pour ${dontNom||'une part réservée'}, et ${A.eur(Math.max(0,total-dont))} pour le reste.`:'',parMois?`Je mets ${A.eur(parMois)} par mois.`:'',seuil?total>=seuil?`Mon seuil de ${A.eur(seuil)} est atteint.`:`Il manque ${A.eur(seuil-total)} pour atteindre mon seuil de ${A.eur(seuil)}.`:''].filter(Boolean).join(' ');
    barre('im-bar',[[COUL[2],Math.min(dont,total)],[COUL[3],total-dont]],Math.max(total,seuil))}}
const lu=(e,avant)=>{const t=e.target.value.trim(),v=t===''?0:A.parse(t);if(v===null){A.toast('Montant non reconnu. Exemple : 42,50');e.target.value=A.plain(avant)}return v};
$('rs-montant').onchange=e=>{const v=lu(e,S.reste.montant);if(v!==null)sauver('reste',n=>n.montant=v)};
$('rs-calcul').onclick=()=>{const c=A.calc(A.dayAgo(0).slice(0,7)),avant=S.reste.montant;sauver('reste',n=>n.montant=c.revenu-c.prevu);A.toast('Montant remplacé',()=>sauver('reste',n=>n.montant=avant))};
$('rs-plus').onclick=()=>{document.activeElement?.blur();sauver('reste',n=>n.lignes.push({id:'l-'+A.uid(),nom:'Nouvelle destination',centimes:0}));$('rs-lignes').querySelector('.charge:last-child [data-k=nom]')?.select()};
$('rs-lignes').addEventListener('change',e=>{const id=e.target.closest('[data-id]')?.dataset.id,k=e.target.dataset.k,l=S.reste.lignes.find(x=>x.id===id);if(!l||!k)return;
  let v;if(k==='nom'){v=e.target.value.trim();if(!v){e.target.value=l.nom;A.toast('Une destination doit avoir un nom.');return}}else if((v=lu(e,l.centimes))===null)return;
  setTimeout(()=>sauver('reste',n=>{const x=n.lignes.find(x=>x.id===id);if(x)x[k]=v}))});
$('rs-lignes').addEventListener('click',e=>{if(!e.target.closest('.x'))return;const id=e.target.closest('[data-id]').dataset.id,i=S.reste.lignes.findIndex(x=>x.id===id),l=S.reste.lignes[i];document.activeElement?.blur();
  sauver('reste',n=>n.lignes.splice(i,1));A.toast(l.nom+' : supprimé',()=>sauver('reste',n=>n.lignes.splice(i,0,l)))});
$('pan-reste').addEventListener('focusout',()=>setTimeout(dessiner));
for(const e of document.querySelectorAll('[data-i]'))e.addEventListener('change',ev=>{const k=e.dataset.i,v=k==='dontNom'?e.value.trim():lu(ev,S.imprevus[k]);if(v!==null)sauver('imprevus',n=>n[k]=v)});
document.addEventListener('repartir',dessiner);
A.db.then(d=>{if(!d){$('rs-bilan').textContent='Connecte-toi à Claude avec ton compte pour voir tes montants.';return}db=d;
  for(const k of['reste','imprevus'])d.doc('reglages/'+k).onSnapshot(s=>{if(s.metadata.fromCache&&!s.exists)return;if(!s.metadata.fromCache)pret[k]=true;
    if(!attente[k]&&s.exists)S[k]={...S[k],...copie(s.data())};dessiner()},()=>$('rs-bilan').textContent='Tes montants ne répondent pas. Recharge la page.')});
}
