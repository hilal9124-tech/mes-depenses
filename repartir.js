// Répartition d'une rentrée d'argent, en centimes entiers. charges + parts + reste === total, toujours.
// regles : {mode:'montants'|'pourcent', resteVers:id|'', lignes:[{id,nom,centimes,pct,actif,projet?}]}
const Repartition=(()=>{
  const ent=v=>Number.isInteger(v)&&v>=0;
  function calculer(total,charges,regles){
    if(!(ent(total)&&total>0))return{erreur:'Écris un montant, par exemple 931 ou 42,50.'};
    if(!ent(charges))return{erreur:'Le montant des charges n’est pas reconnu.'};
    const pc=regles.mode==='pourcent',act=regles.lignes.filter(l=>l.actif),val=act.map(l=>pc?(typeof l.pct==='number'?Math.round(l.pct*100):NaN):l.centimes);
    if(!val.every(ent))return{erreur:'Une de tes règles contient une valeur non reconnue.'};
    const paye=Math.min(charges,total),base=total-paye;let parts;
    if(pc){
      const somme=val.reduce((a,b)=>a+b,0);   // centièmes de %
      if(somme>10000)return{erreur:`Tes pourcentages font ${(somme/100).toLocaleString('fr-FR')} %. Il faut 100 % au maximum.`};
      const brut=val.map(p=>base*p/10000);parts=brut.map(Math.floor);
      let manque=Math.round(base*somme/10000)-parts.reduce((a,b)=>a+b,0);
      const ordre=brut.map((b,i)=>[b-parts[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
      for(let k=0;manque>0;k++,manque--)parts[ordre[k][1]]++;
    }else{let dispo=base;parts=val.map(v=>{const p=Math.min(v,dispo);dispo-=p;return p})}
    const lignes=act.map((l,i)=>({...l,part:parts[i],bonus:0,prevu:pc?parts[i]:val[i]}));
    let reste=base-parts.reduce((a,b)=>a+b,0);
    const v=lignes.find(l=>l.id===regles.resteVers);if(v&&reste){v.bonus=reste;v.part+=reste;reste=0}
    return{total,charges:paye,chargesManquantes:charges-paye,base,lignes,reste}}
  return{calculer}})();

// Données : regles/repartition ; rentrees/ID {date,total,charges,reste,parts,mouvements} ;
// mouvements/ID {projet,centimes,date,note,rentree} pour chaque part liée à un projet d'épargne.
{
const $=i=>document.getElementById(i),A=window.App,VIDE={mode:'montants',resteVers:'',lignes:[],modeles:[]};
const el=(t,p={},...e)=>{const n=Object.assign(document.createElement(t),p);n.append(...e);return n};
// Ligne de liste : pastille, nom, détail, montant
const ranger=(nom,detail,somme,cl='',...fin)=>{const li=el('li',{className:'tx '+cl});li.innerHTML=A.rond(nom);li.append(el('span',{className:'n'},nom,el('small',{textContent:detail})),el('b',{textContent:somme}),...fin);return li};
const copie=o=>JSON.parse(JSON.stringify(o)),norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
let regles=copie(VIDE),rentrees=[],projets=[],db=null,okRegles=false,okRentrees=false,res=null,minuteur=null,occupe=false,brouillon=null;
const info=t=>$('rep-info').textContent=t;
const valide=()=>regles.lignes.every(l=>Number.isInteger(l.centimes)&&typeof l.pct==='number');
function sauver(){clearTimeout(minuteur);minuteur=null;if(!okRegles||!valide())return;minuteur=setTimeout(()=>{minuteur=null;const r=copie(regles);A.write(()=>db.doc('regles/repartition').set(r)).catch(()=>info('Tes règles n’ont pas été enregistrées. Vérifie ta connexion.'))},500)}
const projetDe=l=>l.projet||projets.find(p=>norm(p.nom)===norm(l.nom))?.id||null;

function resultat(){
  const m=$('rep-montant').value.trim(),c=$('rep-charges').value.trim(),z=$('rep-res');
  res=m?Repartition.calculer(A.parse(m),c?A.parse(c):0,regles):null;
  $('rep-valider').disabled=!okRegles||!okRentrees||occupe||!res||!!res.erreur;
  z.replaceChildren();if(!res)return;
  if(res.erreur){z.append(el('p',{className:'rep-bilan rep-manque',textContent:res.erreur}));return}
  z.append(el('p',{className:'rep-bilan'+(res.reste||res.chargesManquantes?' rep-manque':''),textContent:res.chargesManquantes?`Il manque ${A.eur(res.chargesManquantes)} pour payer les charges.`:res.reste?`${A.eur(res.reste)} ne sont attribués à rien.`:'Tout est réparti.'}));
  const ul=el('ul',{className:'card'}),ligne=(nom,v,cl='',note='')=>ul.append(ranger(nom,v===0?note||'Rien cette fois':note||(v/res.total<.01?'Moins de 1':Math.round(v/res.total*100))+' % du montant',A.eur(v),cl));
  if(res.charges)ligne('Charges',res.charges);
  res.lignes.forEach(l=>ligne(l.nom,l.part,'',l.part<l.prevu?`prévu : ${A.eur(l.prevu)}`:l.bonus?`dont ${A.eur(l.bonus)} de reste`:''));
  if(res.reste)ligne('Non attribué',res.reste,'rep-libre');z.append(ul)}
function chargesDuMois(){const p=A.calc(A.dayAgo(0).slice(0,7)).prevu,b=$('rep-mescharges');b.hidden=!p;b.textContent=`Garder mes charges du mois : ${A.eur(p)}`;b.onclick=()=>{$('rep-charges').value=A.plain(p);resultat()}}
function aide(){const pc=regles.mode==='pourcent',t=regles.lignes.filter(l=>l.actif).reduce((s,l)=>s+(Number(pc?l.pct:l.centimes)||0),0);
  $('rep-aide').textContent=(pc?`Total : ${(Math.round(t*100)/100).toLocaleString('fr-FR')} %.`:`Total : ${A.eur(t)}. L’argent est servi de haut en bas.`)+' Désactive une ligne pour la mettre en pause.'}
function vers(){const s=$('rep-vers');s.replaceChildren(el('option',{value:'',textContent:'Me le signaler'}),...regles.lignes.filter(l=>l.actif).map(l=>el('option',{value:l.id,textContent:'Le mettre dans : '+l.nom})));s.value=regles.resteVers;if(s.selectedIndex<0)s.value=''}
function dessinerRegles(){
  const pc=regles.mode==='pourcent';$('rep-m').setAttribute('aria-pressed',!pc);$('rep-p').setAttribute('aria-pressed',pc);
  $('rep-hyp').hidden=!regles.hypothese;$('rep-hyptxt').textContent=regles.hypothese||'';
  $('rep-modeles').replaceChildren(...(pc?regles.modeles||[]:[]).map(m=>{const b=el('button',{type:'button',className:'ghost',textContent:m.nom});b.onclick=()=>{regles.lignes.forEach(l=>l.pct=m.pct[l.id]||0);tout()};return b}));
  $('rep-regles').replaceChildren(...regles.lignes.map((l,i)=>{
    const lu=()=>pc?String(l.pct).replace('.',','):A.plain(l.centimes),on=el('input',{type:'checkbox',checked:l.actif,id:'rep-on-'+l.id,ariaLabel:l.nom+' : active'}),nom=el('input',{type:'text',value:l.nom,id:'rep-nom-'+l.id,maxLength:40,ariaLabel:'Nom de la priorité'}),
      val=el('input',{type:'text',className:'num',value:lu(),id:'rep-val-'+l.id,inputMode:'decimal',maxLength:12,ariaLabel:l.nom+(pc?', en %':', en €')}),
      haut=el('button',{type:'button',id:'rep-haut-'+l.id,textContent:'↑',disabled:!i,ariaLabel:'Monter '+l.nom}),x=el('button',{type:'button',textContent:'×',ariaLabel:'Supprimer '+l.nom});
    on.onchange=()=>{l.actif=on.checked;tout();$('rep-on-'+l.id)?.focus()};
    nom.oninput=()=>{l.nom=nom.value;vers();resultat();sauver()};
    val.oninput=()=>{const c=val.value.trim()===''?0:A.parse(val.value);if(pc)l.pct=c===null?null:c/100;else l.centimes=c;aide();resultat();sauver()};
    haut.onclick=()=>{regles.lignes.splice(i-1,0,...regles.lignes.splice(i,1));tout();$('rep-haut-'+l.id)?.focus()};
    x.onclick=()=>{const k=regles.lignes.indexOf(l),v=regles.resteVers;regles.lignes.splice(k,1);if(v===l.id)regles.resteVers='';tout();A.toast(l.nom+' supprimé',()=>{regles.lignes.splice(k,0,l);regles.resteVers=v;tout()})};
    return el('li',{className:'rep-regle'+(l.actif?'':' rep-pause')},el('label',{className:'chk'},on),nom,val,haut,x)}));
  if(okRegles&&!regles.lignes.length)$('rep-regles').append(el('li',{className:'empty',textContent:'Aucune règle. Ajoute ta première priorité.'}));
  aide();vers()}
function dessinerListe(){
  $('rep-liste').replaceChildren(...(rentrees.length?[...rentrees].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)).map(r=>{
    const x=el('button',{type:'button',className:'ghost danger',textContent:'Supprimer'});
    x.onclick=()=>{x.disabled=true;A.write(async()=>{for(const id of r.mouvements||[])await db.doc('mouvements/'+id).delete();await db.doc('rentrees/'+r.id).delete()}).then(()=>A.toast('Rentrée supprimée, projets corrigés'),()=>{x.disabled=false;A.toast('Suppression incomplète. Vérifie ta connexion puis réessaie.')})};
    const li=ranger('Rentrée du '+r.date.split('-').reverse().join('/'),[r.charges?'Charges '+A.eur(r.charges):'',...r.parts.filter(p=>p.centimes).map(p=>p.nom+' '+A.eur(p.centimes)),r.reste?'non attribué '+A.eur(r.reste):''].filter(Boolean).join(', '),'+'+A.eur(r.total));
    li.querySelector('b').className='plus';li.querySelector('.n').append(x);return li}):[el('li',{className:'empty',textContent:okRentrees?'Aucune pour l’instant.':''})]))}
const tout=()=>{dessinerRegles();resultat();sauver()};
$('rep-montant').oninput=$('rep-charges').oninput=resultat;
$('rep-m').onclick=()=>{regles.mode='montants';tout()};$('rep-p').onclick=()=>{regles.mode='pourcent';tout()};
$('rep-confirmer').onclick=()=>{delete regles.hypothese;tout();A.toast('Règle confirmée')};
$('rep-plus').onclick=()=>{const id='p-'+A.uid();regles.lignes.push({id,nom:'Nouvelle priorité',centimes:0,pct:0,actif:true});tout();$('rep-nom-'+id).select()};
$('rep-vers').onchange=e=>{regles.resteVers=e.target.value;resultat();sauver()};
$('rep-valider').onclick=async()=>{
  if(!res||res.erreur||occupe)return;occupe=true;$('rep-valider').disabled=true;info('Enregistrement…');
  const id=brouillon??='r-'+A.uid(),date=A.dayAgo(0),parts=res.lignes.map(l=>({id:l.id,nom:l.nom,centimes:l.part,projet:projetDe(l)})),mv=parts.filter(p=>p.projet&&p.centimes);
  const r={date,total:res.total,charges:res.charges,reste:res.reste,parts,mouvements:mv.map(p=>id+'-'+p.id)};
  try{await A.write(async()=>{const faits=[];
      try{for(const p of mv){const c='mouvements/'+id+'-'+p.id;await db.doc(c).set({projet:p.projet,centimes:p.centimes,date,note:'Répartition d’une rentrée d’argent',rentree:id});faits.push(c)}await db.doc('rentrees/'+id).set(r)}
      catch(e){for(const c of faits)await db.doc(c).delete().catch(()=>{});throw e}});
    brouillon=null;$('rep-montant').value=$('rep-charges').value='';info(mv.length?`Enregistré. ${mv.length===1?'1 projet avance':mv.length+' projets avancent'}.`:'Enregistré.')}
  catch{info('Répartition non enregistrée. Vérifie ta connexion puis réessaie.')}
  occupe=false;resultat()};
A.view('repartir',()=>{chargesDuMois();resultat();document.dispatchEvent(new Event('repartir'))});
dessinerRegles();dessinerListe();
const perdu=()=>info('Tes données ne répondent pas. Le calcul marche, mais rien ne sera enregistré.');
A.db.then(d=>{
  if(!d){info('Connecte-toi à Claude avec ton compte pour enregistrer tes répartitions.');return}
  db=d;const pret=()=>{if(okRegles&&okRentrees&&$('rep-info').textContent==='Chargement…')info('');resultat()};
  db.doc('regles/repartition').onSnapshot(s=>{
    if(s.metadata.fromCache&&!s.exists)return;const n=s.exists?{...copie(VIDE),...copie(s.data())}:copie(VIDE);
    const change=JSON.stringify(n)!==JSON.stringify(regles);if(!s.metadata.fromCache)okRegles=true;
    if(change&&!minuteur&&!$('rep-regles').contains(document.activeElement)){regles=n}dessinerSiLibre();pret()},perdu);
  db.collection('rentrees').onSnapshot(s=>{rentrees=s.docs.map(x=>({...copie(x.data()),id:x.id}));if(!s.metadata.fromCache)okRentrees=true;dessinerListe();pret()},perdu);
  db.collection('projets').onSnapshot(s=>{projets=s.docs.map(x=>({...x.data(),id:x.id}))},()=>{});
});
function dessinerSiLibre(){if(!$('rep-regles').contains(document.activeElement))dessinerRegles()}
}
