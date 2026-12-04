const $ = id => document.getElementById(id);
const MOIS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const MC = ["Jan","Fév","Mar","Avr","Mai","Juin","Juil","Août","Sep","Oct","Nov","Déc"];
const pad = x => String(x).padStart(2,"0");
const iso = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const jj = d => pad(d.getDate())+"/"+pad(d.getMonth()+1);
const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const argent = v => (v>0?"+":"")+v.toFixed(2)+" $";
const cls = v => v>0?"pos":v<0?"neg":"";
function lundi(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x;}

function plage(per,ref){
  if(per==="semaine"){
    const d=lundi(ref); const f=new Date(d); f.setDate(f.getDate()+6);
    return {d:iso(d), f:iso(f), titre:jj(d)+" → "+jj(f), dd:d};
  }
  if(per==="mois"){
    const d=new Date(ref.getFullYear(),ref.getMonth(),1);
    const f=new Date(ref.getFullYear(),ref.getMonth()+1,0);
    return {d:iso(d), f:iso(f), titre:MOIS[d.getMonth()]+" "+d.getFullYear(), dd:d};
  }
  if(per==="annee"){
    const y=ref.getFullYear();
    return {d:y+"-01-01", f:y+"-12-31", titre:String(y), dd:new Date(y,0,1)};
  }
  return {d:"0000-01-01", f:"9999-12-31", titre:"Depuis le début", dd:null};
}

function courbe(vals){
  const W=340,H=170,L=46,R=12,T=12,B=14;
  const mx=Math.max(0,...vals), mn=Math.min(0,...vals);
  const rng=(mx-mn)||1;
  const x=i=>L+(vals.length>1? i*(W-L-R)/(vals.length-1):0);
  const y=v=>T+(mx-v)*(H-T-B)/rng;
  const pts=vals.map((v,i)=>x(i).toFixed(1)+","+y(v).toFixed(1)).join(" ");
  const lt=v=>'<text x="'+(L-5)+'" y="'+(y(v)+4)+'" font-size="10" text-anchor="end" fill="#64748b">'+v.toFixed(0)+'</text>';
  let s='<svg viewBox="0 0 '+W+' '+H+'">';
  s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#cbd5e1" stroke-dasharray="4"/>';
  s+=lt(mx);
  if(mn<0) s+=lt(mn);
  if(mx>0&&mn<0) s+=lt(0);
  s+='<polyline points="'+pts+'" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round"/>';
  const last=vals[vals.length-1];
  s+='<circle cx="'+x(vals.length-1)+'" cy="'+y(last)+'" r="4" fill="'+(last>=0?"#16a34a":"#dc2626")+'"/>';
  return s+'</svg>';
}

function barres(g){
  const W=340,H=170,L=46,R=12,T=12,B=22;
  const vs=g.map(a=>a.v);
  const mx=Math.max(0,...vs), mn=Math.min(0,...vs);
  const rng=(mx-mn)||1;
  const y=v=>T+(mx-v)*(H-T-B)/rng;
  const sl=(W-L-R)/g.length;
  const bw=Math.max(2,Math.min(28,sl*0.7));
  const step=g.length<=12?1:Math.ceil(g.length/8);
  let s='<svg viewBox="0 0 '+W+' '+H+'">';
  s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#cbd5e1"/>';
  s+='<text x="'+(L-5)+'" y="'+(y(mx)+4)+'" font-size="10" text-anchor="end" fill="#64748b">'+mx.toFixed(0)+'</text>';
  if(mn<0) s+='<text x="'+(L-5)+'" y="'+(y(mn)+4)+'" font-size="10" text-anchor="end" fill="#64748b">'+mn.toFixed(0)+'</text>';
  g.forEach((a,i)=>{
    const cx=L+sl*i+sl/2;
    const y0=y(0), y1=y(a.v);
    const col=a.v>0?"#16a34a":a.v<0?"#dc2626":"#cbd5e1";
    s+='<rect x="'+(cx-bw/2).toFixed(1)+'" y="'+Math.min(y0,y1).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(1,Math.abs(y1-y0)).toFixed(1)+'" fill="'+col+'" rx="2"/>';
    if(i%step===0) s+='<text x="'+cx.toFixed(1)+'" y="'+(H-6)+'" font-size="10" text-anchor="middle" fill="#64748b">'+esc(a.l)+'</text>';
  });
  return s+'</svg>';
}

function donut(g,p,net){
  const tot=g+p, C=2*Math.PI*50, fr=tot>0?g/tot:0;
  let s='<svg viewBox="0 0 140 140" style="max-width:200px;margin:0 auto">';
  s+='<circle cx="70" cy="70" r="50" fill="none" stroke="'+(tot>0?"#dc2626":"#e2e8f0")+'" stroke-width="16"/>';
  if(tot>0) s+='<circle cx="70" cy="70" r="50" fill="none" stroke="#16a34a" stroke-width="16" stroke-dasharray="'+(C*fr).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 70 70)"/>';
  s+='<text x="70" y="68" text-anchor="middle" font-size="15" font-weight="bold" fill="'+(net>=0?"#16a34a":"#dc2626")+'">'+net.toFixed(2)+'</text>';
  s+='<text x="70" y="86" text-anchor="middle" font-size="11" fill="#64748b">Net ($)</text></svg>';
  return s;
}

function groupes(per,p,l){
  const g=[];
  const somme=f=>l.filter(f).reduce((s,t)=>s+(t.pnl||0),0);
  if(per==="semaine"){
    const JL=["L","M","M","J","V","S","D"];
    for(let i=0;i<7;i++){ const d=new Date(p.dd); d.setDate(d.getDate()+i); const ds=iso(d); g.push({l:JL[i], v:somme(t=>t.date===ds)}); }
  } else if(per==="mois"){
    const nj=new Date(p.dd.getFullYear(),p.dd.getMonth()+1,0).getDate();
    for(let i=1;i<=nj;i++){ const ds=p.d.slice(0,8)+pad(i); g.push({l:String(i), v:somme(t=>t.date===ds)}); }
  } else if(per==="annee"){
    const y=p.dd.getFullYear();
    for(let m=0;m<12;m++){ const k=y+"-"+pad(m+1); g.push({l:MC[m], v:somme(t=>t.date.slice(0,7)===k)}); }
  } else {
    const ks=[...new Set(l.map(t=>t.date.slice(0,7)))].sort();
    ks.forEach(k=>g.push({l:k.slice(5)+"/"+k.slice(2,4), v:somme(t=>t.date.slice(0,7)===k)}));
  }
  return g;
}

export function rendreStats(trades,per,ref){
  const p=plage(per,ref);
  $("sTitre").textContent=p.titre;
  const vis = per==="tout"?"hidden":"visible";
  $("sPrev").style.visibility=vis; $("sNext").style.visibility=vis;
  const l=trades.filter(t=>t.resultat!=="encours" && t.date>=p.d && t.date<=p.f)
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.creeLe||0)-(b.creeLe||0));
  if(!l.length){
    $("sContenu").innerHTML='<div class="carte"><small>Aucun trade terminé sur cette période. Les trades « En cours » ne sont pas comptés.</small></div>';
    return;
  }
  const pn=t=>t.pnl||0;
  const gagn=l.filter(t=>pn(t)>0), perd=l.filter(t=>pn(t)<0);
  const gains=gagn.reduce((s,t)=>s+pn(t),0);
  const pertes=-perd.reduce((s,t)=>s+pn(t),0);
  const net=gains-pertes;
  const nbTP=l.filter(t=>t.resultat==="tp").length;
  const nbSL=l.filter(t=>t.resultat==="sl").length;
  const nbBE=l.filter(t=>t.resultat==="be").length;
  const wr=(nbTP/l.length*100).toFixed(1)+" %";
  const pf=pertes>0?(gains/pertes).toFixed(2):(gains>0?"∞":"—");
  const gm=gagn.length?gains/gagn.length:0;
  const pm=perd.length?pertes/perd.length:0;
  const best=Math.max(...l.map(pn)), worst=Math.min(...l.map(pn));
  const rrs=l.map(t=>t.rr).filter(x=>x!=null);
  const rrm=rrs.length?(rrs.reduce((a,b)=>a+b,0)/rrs.length).toFixed(2):"—";
  const risque=l.reduce((s,t)=>s+(t.risque||0),0);
  let c=0; const vals=[0]; l.forEach(t=>{c+=pn(t); vals.push(c);});
  const carte=(titre,v,k)=>'<div class="carte"><small>'+titre+'</small><div class="v '+(k||"")+'">'+v+'</div></div>';
  const titreBarres=(per==="annee"||per==="tout")?"Résultat par mois":"Résultat par jour";

  $("sContenu").innerHTML=
    '<div class="carte" style="text-align:center"><small>Résultat net</small><div class="v gros '+cls(net)+'">'+argent(net)+'</div></div>'+
    '<div class="grille">'+
      carte("Trades terminés",l.length)+
      carte("Win rate",wr)+
      carte("Profit factor",pf)+
      carte("RR moyen",rrm)+
      carte("Gain moyen",gm?argent(gm):"—","pos")+
      carte("Perte moyenne",pm?"-"+pm.toFixed(2)+" $":"—","neg")+
      carte("Meilleur trade",argent(best),cls(best))+
      carte("Pire trade",argent(worst),cls(worst))+
      carte("TP / SL / BE",nbTP+" / "+nbSL+" / "+nbBE)+
      carte("Risque total",risque.toFixed(2)+" $")+
    '</div>'+
    '<div class="carte"><b>Courbe de capital</b><br><small>Cumul des résultats sur la période</small>'+courbe(vals)+'</div>'+
    '<div class="carte"><b>'+titreBarres+'</b>'+barres(groupes(per,p,l))+'</div>'+
    '<div class="carte"><b>Gains et pertes</b>'+donut(gains,pertes,net)+
      '<div class="leg"><span class="pos">● Gains '+gains.toFixed(2)+' $</span><span class="neg">● Pertes '+pertes.toFixed(2)+' $</span></div></div>';
}
