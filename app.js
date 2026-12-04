import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { rendreStats } from "./stats.js";

if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js"); }

const app = initializeApp({
  apiKey: "AIzaSyAqfbmgnpgIbUpmMYhMM0APy9NfVfeOyS4",
  authDomain: "djamas-elio.firebaseapp.com",
  projectId: "djamas-elio",
  storageBucket: "djamas-elio.firebasestorage.app",
  messagingSenderId: "353913986918",
  appId: "1:353913986918:web:47906e0a462b5def4c72a7"
});
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

const JOURS = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi"];
const pad = x => String(x).padStart(2,"0");
const iso = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const jj = d => pad(d.getDate())+"/"+pad(d.getMonth()+1);
const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const argent = v => (v>0?"+":"")+v.toFixed(2)+" $";
const cls = v => v>0?"pos":v<0?"neg":"";
const n = id => parseFloat(String($(id).value).replace(",","."));
const nv = x => isNaN(x)?null:x;
const val = v => v==null?"":v;
function lundi(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x;}

let user=null, trades=[], stop=null, semaine=lundi(new Date()), jourSel=null, editId=null, sens="BUY", resultat="encours";
let per="semaine", ref=new Date();

const stats = () => rendreStats(trades, per, ref);

function montrer(nom){
  ["vueSemaine","vueJour","vueForm"].forEach(v=>$(v).classList.toggle("hidden", v!==nom));
  if(nom==="vueSemaine") rendreSemaine();
  if(nom==="vueJour") rendreJour();
  window.scrollTo(0,0);
}
function page(nom){
  $("pageJournal").classList.toggle("hidden", nom!=="journal");
  $("pageStats").classList.toggle("hidden", nom!=="stats");
  document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("on", b.dataset.p===nom));
  if(nom==="stats") stats();
  window.scrollTo(0,0);
}
function rafraichir(){
  if(!$("vueSemaine").classList.contains("hidden")) rendreSemaine();
  if(!$("vueJour").classList.contains("hidden")) rendreJour();
  if(!$("pageStats").classList.contains("hidden")) stats();
}

function rendreSemaine(){
  const fin=new Date(semaine); fin.setDate(fin.getDate()+4);
  $("titreSemaine").textContent = jj(semaine)+" → "+jj(fin);
  let h="", total=0, nb=0;
  for(let i=0;i<5;i++){
    const d=new Date(semaine); d.setDate(d.getDate()+i);
    const ds=iso(d);
    const l=trades.filter(t=>t.date===ds);
    const net=l.reduce((s,t)=>s+(t.pnl||0),0);
    total+=net; nb+=l.length;
    h+='<div class="carte jour" data-date="'+ds+'"><div><b>'+JOURS[i]+'</b><br><small>'+jj(d)+' · '+l.length+' trade'+(l.length>1?'s':'')+'</small></div><div class="'+cls(net)+'"><b>'+argent(net)+'</b></div></div>';
  }
  $("jours").innerHTML=h;
  $("totalSemaine").innerHTML='Résultat de la semaine : <b class="'+cls(total)+'">'+argent(total)+'</b> · '+nb+' trade'+(nb>1?'s':'');
}

function badge(r){
  if(r==="tp") return '<span class="badge" style="background:#16a34a">TP</span>';
  if(r==="sl") return '<span class="badge" style="background:#dc2626">SL</span>';
  if(r==="be") return '<span class="badge" style="background:#64748b">BE</span>';
  return '<span class="badge" style="background:#2563eb">En cours</span>';
}

function rendreJour(){
  const dt=new Date(jourSel+"T00:00:00");
  $("titreJour").textContent = JOURS[(dt.getDay()+6)%7]+" "+jj(dt);
  const l=trades.filter(t=>t.date===jourSel).sort((a,b)=>(a.creeLe||0)-(b.creeLe||0));
  if(!l.length){ $("listeTrades").innerHTML='<div class="carte"><small>Aucun trade ce jour-là.</small></div>'; return; }
  $("listeTrades").innerHTML = l.map(t=>
    '<div class="carte"><div style="display:flex;justify-content:space-between"><div><b>'+esc(t.instrument)+'</b> '+esc(t.sens)+' · '+esc(t.tf)+badge(t.resultat)+'</div><b class="'+cls(t.pnl||0)+'">'+argent(t.pnl||0)+'</b></div>'+
    '<small>'+(t.rr!=null?'RR 1:'+t.rr+' · ':'')+(t.risque!=null?'Risque '+t.risque+' $ · ':'')+(t.emotion?esc(t.emotion):'')+'</small>'+
    (t.commentaire?'<div style="margin-top:6px;font-size:14px">'+esc(t.commentaire)+'</div>':'')+
    '<div class="mini"><button data-a="edit" data-id="'+t.id+'">Modifier</button><button data-a="del" data-id="'+t.id+'">Supprimer</button></div></div>'
  ).join("");
}

function pipDefaut(s){
  s=s.toUpperCase();
  if(s.includes("JPY")) return 0.01;
  if(s.includes("GOLD")||s.includes("XAU")) return 0.1;
  if(s.includes("BTC")) return 1;
  if(!s) return "";
  return 0.0001;
}

function calcul(){
  const e=n("fEntry"), s=n("fSL"), t=n("fTP"), p=n("fPip");
  const r={slPips:null,tpPips:null,rr:null};
  if(p>0){
    if(!isNaN(e)&&!isNaN(s)) r.slPips=Math.round(Math.abs(e-s)/p*10)/10;
    if(!isNaN(e)&&!isNaN(t)) r.tpPips=Math.round(Math.abs(e-t)/p*10)/10;
  }
  if(r.slPips>0&&r.tpPips!=null) r.rr=Math.round(r.tpPips/r.slPips*100)/100;
  const parts=[];
  if(r.slPips!=null) parts.push("SL : "+r.slPips+" pips");
  if(r.tpPips!=null) parts.push("TP : "+r.tpPips+" pips");
  if(r.rr!=null) parts.push("RR : 1:"+r.rr);
  $("calc").textContent = parts.length ? parts.join("  ·  ") : "Remplis Entry, SL, TP et la valeur d'un pip pour voir les pips et le RR.";
  return r;
}

function marquer(sel,v){ document.querySelectorAll(sel+" button").forEach(b=>b.classList.toggle("on", b.dataset.v===v)); }

function ouvrirForm(t){
  editId = t?t.id:null;
  $("titreForm").textContent = t?"Modifier le trade":"Nouveau trade";
  $("fInstr").value = t?t.instrument:"";
  sens = t?t.sens:"BUY"; marquer("#cSens",sens);
  $("fTf").value = t?t.tf:"M15";
  $("fEntry").value = t?val(t.entry):"";
  $("fSL").value = t?val(t.sl):"";
  $("fTP").value = t?val(t.tp):"";
  $("fLot").value = t?val(t.lot):"";
  $("fRisk").value = t?val(t.risque):"";
  $("fPip").value = t?val(t.pip):"";
  resultat = t?t.resultat:"encours"; marquer("#cRes",resultat);
  $("fMontant").value = t&&t.pnl?Math.abs(t.pnl):"";
  $("fEmotion").value = t?(t.emotion||""):"";
  $("fCom").value = t?(t.commentaire||""):"";
  $("errF").textContent="";
  calcul();
  montrer("vueForm");
}

function decaler(k){
  if(per==="semaine") ref=new Date(ref.getFullYear(),ref.getMonth(),ref.getDate()+7*k);
  else if(per==="mois") ref=new Date(ref.getFullYear(),ref.getMonth()+k,1);
  else if(per==="annee") ref=new Date(ref.getFullYear()+k,0,1);
  stats();
}

document.querySelectorAll("#cSens button").forEach(b=>b.onclick=()=>{sens=b.dataset.v;marquer("#cSens",sens);});
document.querySelectorAll("#cRes button").forEach(b=>b.onclick=()=>{resultat=b.dataset.v;marquer("#cRes",resultat);});
document.querySelectorAll("#cPer button").forEach(b=>b.onclick=()=>{per=b.dataset.v;marquer("#cPer",per);ref=new Date();stats();});
document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>page(b.dataset.p));
$("sPrev").onclick=()=>decaler(-1);
$("sNext").onclick=()=>decaler(1);
["fEntry","fSL","fTP","fPip"].forEach(id=>$(id).oninput=calcul);
$("fInstr").oninput=()=>{$("fPip").value=pipDefaut($("fInstr").value);calcul();};

$("prev").onclick=()=>{semaine.setDate(semaine.getDate()-7);rendreSemaine();};
$("next").onclick=()=>{semaine.setDate(semaine.getDate()+7);rendreSemaine();};
$("jours").onclick=e=>{const c=e.target.closest(".jour");if(!c)return;jourSel=c.dataset.date;montrer("vueJour");};
$("retourSemaine").onclick=()=>montrer("vueSemaine");
$("btnNouveau").onclick=()=>ouvrirForm(null);
$("retourJour").onclick=()=>montrer("vueJour");
$("btnAnnuler").onclick=()=>montrer("vueJour");
$("listeTrades").onclick=async e=>{
  const b=e.target.closest("button"); if(!b)return;
  const id=b.dataset.id;
  if(b.dataset.a==="edit") ouvrirForm(trades.find(t=>t.id===id));
  if(b.dataset.a==="del" && confirm("Supprimer ce trade ?")){
    try{ await deleteDoc(doc(db,"users",user.uid,"trades",id)); }catch(err){ alert("Erreur : "+err.code); }
  }
};

$("btnSave").onclick=async()=>{
  $("errF").textContent="";
  const instr=$("fInstr").value.trim().toUpperCase();
  if(!instr){ $("errF").textContent="Indique l'instrument."; return; }
  const c=calcul();
  const m=Math.abs(n("fMontant"))||0;
  const pnl = resultat==="tp"?m : resultat==="sl"?-m : 0;
  const dt=new Date(jourSel+"T00:00:00");
  const d={
    date:jourSel, jour:JOURS[(dt.getDay()+6)%7], instrument:instr, sens:sens, tf:$("fTf").value,
    entry:nv(n("fEntry")), sl:nv(n("fSL")), tp:nv(n("fTP")), lot:nv(n("fLot")), risque:nv(n("fRisk")), pip:nv(n("fPip")),
    slPips:c.slPips, tpPips:c.tpPips, rr:c.rr,
    resultat:resultat, pnl:pnl, emotion:$("fEmotion").value, commentaire:$("fCom").value.trim()
  };
  try{
    if(editId){ await updateDoc(doc(db,"users",user.uid,"trades",editId), d); }
    else { d.creeLe=Date.now(); await addDoc(collection(db,"users",user.uid,"trades"), d); }
    montrer("vueJour");
  }catch(e){ $("errF").textContent="Erreur : "+(e.code||e.message); }
};

function msg(c){
  if(c.includes("invalid-email")) return "Adresse e-mail invalide.";
  if(c.includes("weak-password")) return "Mot de passe trop court (6 caractères minimum).";
  if(c.includes("email-already-in-use")) return "Cet e-mail a déjà un compte.";
  if(c.includes("invalid-credential")||c.includes("wrong-password")||c.includes("user-not-found")) return "E-mail ou mot de passe incorrect.";
  return "Erreur : "+c;
}
$("btnInscrire").onclick=async()=>{ $("err").textContent=""; try{ await createUserWithEmailAndPassword(auth,$("email").value.trim(),$("mdp").value); }catch(e){ $("err").textContent=msg(e.code); } };
$("btnConnexion").onclick=async()=>{ $("err").textContent=""; try{ await signInWithEmailAndPassword(auth,$("email").value.trim(),$("mdp").value); }catch(e){ $("err").textContent=msg(e.code); } };
$("btnQuitter").onclick=()=>signOut(auth);

onAuthStateChanged(auth, u=>{
  user=u;
  $("connexion").classList.toggle("hidden", !!u);
  $("app").classList.toggle("hidden", !u);
  if(stop){ stop(); stop=null; }
  if(u){
    stop=onSnapshot(collection(db,"users",u.uid,"trades"), snap=>{
      trades=snap.docs.map(d=>({id:d.id,...d.data()}));
      rafraichir();
    });
    montrer("vueSemaine");
    page("journal");
  } else { trades=[]; }
});
