/* ============================================================
   core.js — socle commun des widgets Zoho Creator (SDK v2)
   Tiré des 6 widgets du projet Brome (juillet → septembre 2026), divergences corrigées.
   Règle : un seul core.js, copié tel quel dans app/js/ de chaque widget.
   On corrige ICI puis on recopie partout (sinon les widgets divergent).
   Usage : Core.configure({ tag:'[mon-widget]', apiNames:{ context:'context_api' }, mock: window.WidgetMock });
   ============================================================ */
(function(){
  'use strict';

  const CFG = { tag:'[widget]', apiNames:{}, mock:null };
  function configure(o){ Object.assign(CFG, o||{}); }

  /* ---------------- Environnement ----------------
     Hors iframe Creator, le SDK se charge mais ses promesses ne se résolvent JAMAIS :
     toujours tester avant d'appeler, sinon le démarrage reste bloqué. */
  function inCreatorFrame(){ try{ return window.self !== window.top; }catch(e){ return true; } }
  function creatorAvailable(){ return inCreatorFrame() && !!(window.ZOHO && ZOHO.CREATOR && ZOHO.CREATOR.DATA); }
  function isDemo(){ return !creatorAvailable(); }

  /* ---------------- Valeurs ---------------- */
  function $(id){ return document.getElementById(id); }
  // Échappe aussi " et ' : sûr dans le texte ET dans les attributs HTML
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
  // Accepte 12, "12", "12,5", "1 234,50 $"
  function num(v){ if(v==null||v==='') return 0; if(typeof v==='number') return isNaN(v)?0:v; const n=parseFloat(String(v).replace(/\s/g,'').replace(',','.').replace(/[^0-9.\-]/g,'')); return isNaN(n)?0:n; }
  function round2(v){ return Math.round(num(v)*100)/100; }
  function isTrue(v){ return v===true || v==='true' || v==='1' || v===1; }
  // Lookups : objet {ID, display_value} | {ID, zc_display_value} | ID nu. Toujours une CHAÎNE (IDs > 16 chiffres).
  function lookupId(v){ if(v==null||v==='') return ''; if(typeof v==='object') return String(v.ID||v.id||''); return String(v); }
  function lookupText(v){ if(v==null||v==='') return ''; if(typeof v==='object') return String(v.display_value||v.zc_display_value||v.Name||''); return String(v); }
  function sameId(a,b){ return String(a)===String(b); }

  // Parse tolérant d'un blob JSON écrit par Deluge : list.toString() d'une liste de maps
  // donne {…},{…} SANS crochets, et {…} pour un seul élément.
  function safeArr(raw){
    if(Array.isArray(raw)) return raw;
    if(raw==null || raw==='') return [];
    if(typeof raw==='object') return [raw];
    const s=String(raw).trim(); if(!s) return [];
    try{ const p=JSON.parse(s); if(Array.isArray(p)) return p; if(p && typeof p==='object') return [p]; }catch(e){}
    if(s.charAt(0)==='{'){ try{ const q=JSON.parse('['+s+']'); if(Array.isArray(q)) return q; }catch(e2){} }
    return [];
  }

  /* ---------------- Dates ----------------
     Deluge zoho.currentdate = fuseau du COMPTE ; new Date() = fuseau du NAVIGATEUR. */
  const pad=n=>String(n).padStart(2,'0');
  function isoDate(d){ d=d||new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  const MONTHS={jan:0,feb:1,fev:1,mar:2,apr:3,avr:3,may:4,mai:4,jun:5,jui:5,jul:6,aug:7,aou:7,sep:8,oct:9,nov:10,dec:11};
  // "2026-09-21" | "21-Sep-2026" | "21/09/2026" | "Sep 21, 2026" → "2026-09-21" ('' si illisible)
  function parseCreatorDate(s){
    if(!s) return ''; s=String(s).trim();
    let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s); if(m) return m[1]+'-'+m[2]+'-'+m[3];
    m=/^(\d{1,2})-([A-Za-zéû]{3})[A-Za-zéû]*-(\d{4})/.exec(s);
    if(m){ const mo=MONTHS[m[2].toLowerCase().normalize('NFD').replace(/[^a-z]/g,'').slice(0,3)]; if(mo!=null) return m[3]+'-'+pad(mo+1)+'-'+pad(+m[1]); }
    m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); if(m) return m[3]+'-'+pad(+m[2])+'-'+pad(+m[1]);
    const d=new Date(s); if(!isNaN(d)) return isoDate(d);
    return '';
  }
  // Format attendu par les formulaires Creator : dd-MMM-yyyy, mois en anglais
  function toCreatorDate(isoStr){ const p=String(isoStr).slice(0,10).split('-'); if(p.length<3) return ''; const mo=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+p[1]-1]; return pad(+p[2])+'-'+mo+'-'+p[0]; }
  function fmtMoney(v, locale, currency){ return num(v).toLocaleString(locale||'fr-CA',{style:'currency',currency:currency||'CAD'}); }

  /* ---------------- Paramètres du widget ----------------
     getQueryParams = paramètres de l'URL de la page (#Page:X?id=…) ; getWidgetParams = config du manifeste.
     Délai de sécurité UNIQUEMENT ici (promesses jamais résolues hors Creator) — jamais sur un vrai chargement. */
  function resolveParams(timeoutMs){
    const out={};
    if(!inCreatorFrame() || !(window.ZOHO && ZOHO.CREATOR && ZOHO.CREATOR.UTIL)) return Promise.resolve(out);
    const U=ZOHO.CREATOR.UTIL, ps=[];
    if(U.getWidgetParams) ps.push(U.getWidgetParams().then(p=>{ if(p) Object.assign(out,p); }).catch(()=>{}));
    if(U.getQueryParams)  ps.push(U.getQueryParams().then(p=>{ if(p) Object.assign(out,p); }).catch(()=>{}));
    const fallback=new Promise(res=>setTimeout(res, timeoutMs||1800));
    return Promise.race([Promise.all(ps), fallback]).then(()=>out);
  }
  function initParams(){
    if(!creatorAvailable() || !ZOHO.CREATOR.UTIL.getInitParams) return Promise.resolve({});
    return ZOHO.CREATOR.UTIL.getInitParams().then(p=>p||{}).catch(()=>({}));
  }

  /* ---------------- Custom API ----------------
     La fonction Deluge reçoit UN paramètre string `payload` (JSON).
     Ne rejette JAMAIS : renvoie toujours {status, code, message, …}. */
  function callApi(key, payload){
    const name=CFG.apiNames[key]||key; payload=payload||{};
    if(isDemo()){
      if(CFG.mock && CFG.mock.invoke) return CFG.mock.invoke(name, payload);
      return Promise.resolve({status:'error',code:'EXCEPTION',message:'Mode démo sans mock pour '+name});
    }
    return ZOHO.CREATOR.DATA.invokeCustomApi({ api_name:name, http_method:'POST', payload:{ payload: JSON.stringify(payload) } })
      .then(r=>{
        const raw=(r && (r.result || r.data)) || r; let o;
        try{ o=(typeof raw==='string') ? JSON.parse(raw) : raw; }catch(e){ o={status:'error',code:'EXCEPTION',message:'Réponse illisible'}; }
        if(!o || o.status!=='success') console.warn(CFG.tag, name, '→', o);
        return o || {status:'error',code:'EXCEPTION',message:'Réponse vide'};
      })
      .catch(e=>{
        const msg=String((e && (e.responseText || e.message)) || e);
        console.warn(CFG.tag, name, 'échec →', msg);
        return {status:'error',code:'EXCEPTION',message:msg};
      });
  }

  /* ---------------- Lecture ----------------
     ⚠ Seuls les champs présents dans les COLONNES du rapport sont renvoyés (même avec field_config:'all').
     ⚠ Rapport vide = code 3100 ou 9280 / HTTP 400 : ce n'est pas une erreur. */
  const REPORT_STATUS={};   // rapport → {rows, error} : distingue « vide » de « inaccessible »
  function isEmptyReportError(e){ const s=String((e && (e.responseText || e.message || e.description)) || (typeof e==='object' ? JSON.stringify(e) : e)); return /3100|9280|no data|no record/i.test(s); }

  // Tous les enregistrements d'un rapport, pagination record_cursor (max 1000 par appel, plafond 50 pages).
  function getAll(report, criteria){
    if(isDemo()) return (CFG.mock && CFG.mock.getRecords) ? CFG.mock.getRecords(report, criteria).then(r=>(r && r.data) || []) : Promise.resolve([]);
    let acc=[], pages=0; const MAX_PAGES=50;
    REPORT_STATUS[report]={rows:0,error:''};
    function next(cursor){
      const cfg={ report_name:report, field_config:'all', max_records:1000 };
      if(criteria) cfg.criteria=criteria;
      if(cursor) cfg.record_cursor=cursor;
      return ZOHO.CREATOR.DATA.getRecords(cfg).then(r=>{
        const batch=(r && r.data) || []; acc=acc.concat(batch); pages++;
        REPORT_STATUS[report].rows=acc.length;
        const cur=r && (r.record_cursor || r.recordCursor || (r.info && r.info.record_cursor));
        if(cur && batch.length && pages<MAX_PAGES) return next(cur);
        if(cur && pages>=MAX_PAGES) console.warn(CFG.tag, 'getAll("'+report+'") : plafond de '+MAX_PAGES+' pages atteint, données tronquées');
        return acc;
      }).catch(e=>{
        if(!isEmptyReportError(e)){ REPORT_STATUS[report].error=String((e && (e.responseText || e.message)) || e).slice(0,220); console.warn(CFG.tag, 'getRecords "'+report+'" →', e); }
        return acc;
      });
    }
    return next(null);
  }
  // Un enregistrement avec ses lignes de sous-formulaire (getRecords ne les renvoie pas)
  function getById(report, id){
    if(isDemo()) return (CFG.mock && CFG.mock.getRecords) ? CFG.mock.getRecords(report, '(ID == '+id+')').then(r=>((r && r.data) || [])[0] || null) : Promise.resolve(null);
    const D=ZOHO.CREATOR.DATA;
    const byCriteria=()=>D.getRecords({ report_name:report, criteria:'(ID == '+id+')', field_config:'all', max_records:200 }).then(r=>((r && r.data) || [])[0] || null).catch(()=>null);
    if(D.getRecordById) return D.getRecordById({ report_name:report, id:String(id), field_config:'all' }).then(r=>(r && r.data) || null).catch(byCriteria);
    return byCriteria();
  }
  // Signale les champs attendus absents : presque toujours une colonne manquante dans le rapport
  function warnMissing(rows, fields, report){
    if(!rows || !rows.length) return [];
    const missing=fields.filter(f=>rows[0][f]===undefined);
    if(missing.length) console.warn(CFG.tag, 'Rapport « '+report+' » : champ(s) absent(s) de la réponse → ajouter aux COLONNES du rapport :', missing.join(', '));
    return missing;
  }

  /* ---------------- Écriture ----------------
     Réservé aux écritures simples. Les écritures métier (lignes, statuts, Books/CRM) passent par une Custom API.
     Ne JAMAIS écrire un sous-formulaire depuis le widget. */
  // addRecords renvoie du « bulk » même pour 1 record : { code:3000, data:[ { code:3000, data:{ ID:"…" } } ] }
  function extractId(r){
    if(!r) return '';
    const pick=o=>(!o || typeof o!=='object') ? '' : String(o.ID || o.id || (o.data && (o.data.ID || o.data.id)) || '');
    let v=pick(r); if(v) return v;
    const arr=Array.isArray(r.data) ? r.data : (r.data ? [r.data] : []);
    for(const x of arr){ v=pick(x); if(v) return v; }
    return '';
  }
  // Message lisible depuis les formes d'erreur Creator ({code,message}, {error:{Champ:"msg"}}, bulk…)
  function creatorErrorText(r){
    const out=[];
    const add=(v,label)=>{ if(v==null) return; if(typeof v==='object'){ Object.keys(v).forEach(k=>add(v[k],k)); return; }
      const t=String(v).trim(); if(!t) return;
      const line=(label && !/^\d+$/.test(label) && !/^(error|message|description|error_message|msg)$/i.test(label)) ? label+' : '+t : t;
      if(out.indexOf(line)<0) out.push(line); };
    (function scan(o,depth){ if(!o || typeof o!=='object' || depth>6) return;
      ['error','message','description','error_message','msg'].forEach(k=>{ if(o[k]!=null) add(o[k],k); });
      if(o.code!=null && o.code!==3000 && typeof o.code!=='object' && out.indexOf('code '+o.code)<0) out.push('code '+o.code);
      Object.keys(o).forEach(k=>{ if(o[k] && typeof o[k]==='object') scan(o[k],depth+1); });
    })(r,0);
    const txt=out.join(' · '); return txt.length>320 ? txt.slice(0,320)+'…' : txt;
  }
  function addRecord(form, data){
    if(isDemo()) return Promise.resolve('DEMO-'+Date.now());
    return ZOHO.CREATOR.DATA.addRecords({ form_name:form, payload:{ data:data } }).then(r=>{
      const id=extractId(r);
      if(!id){ const why=creatorErrorText(r); console.warn(CFG.tag, 'addRecords sans ID →', JSON.stringify(r)); throw new Error(why ? 'Creator a refusé la création → '+why : 'Creator n\'a renvoyé aucun ID (voir la console)'); }
      return id;
    });
  }
  // Forme confirmée : le critère va DANS payload
  function updateRecord(report, id, data){
    if(isDemo()) return Promise.resolve(String(id));
    return ZOHO.CREATOR.DATA.updateRecords({ report_name:report, payload:{ criteria:'(ID == '+id+')', data:data } }).then(r=>{
      const d=r && (r.data || r.result);
      if((r && r.code && r.code!==3000) || (Array.isArray(d) && !d.length)) throw new Error('updateRecords « '+report+' » : '+(creatorErrorText(r) || 'aucun enregistrement modifié (absent de ce rapport ?)'));
      return String(id);
    });
  }

  /* ---------------- Navigation ----------------
     navigateParentUrl : casse « Url », argument chaîne (confirmé en prod). */
  function recordUrl(scope, app, report, id){ return 'https://creatorapp.zoho.com/'+scope+'/'+app+'/#Report:'+report+'/'+id; }
  function navigateParent(url){
    try{ if(creatorAvailable() && ZOHO.CREATOR.UTIL.navigateParentUrl){ ZOHO.CREATOR.UTIL.navigateParentUrl(url); return; } }catch(e){ console.warn(CFG.tag, 'navigateParentUrl →', e); }
    window.open(url, '_blank');
  }

  /* ---------------- Interface ---------------- */
  let toastTimer;
  function toast(msg, kind, ms){
    const t=$('toast'); if(!t){ console.log(CFG.tag, msg); return; }
    t.textContent=msg; t.className='toast show'+(kind ? ' '+kind : '');
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'), ms || (kind==='err' ? 10000 : 3200));
  }
  function showLoading(){ const el=$('loadingOverlay'); if(el) el.classList.remove('hidden'); }
  function hideLoading(){ const el=$('loadingOverlay'); if(el) el.classList.add('hidden'); }
  // Filet de sécurité : ne jamais laisser l'utilisateur bloqué derrière l'overlay
  function loadingSafety(ms){ return setTimeout(hideLoading, ms || 15000); }
  // Champs numériques : cliquer sélectionne tout → taper REMPLACE (comme un tableur). type=number uniquement.
  function bindNumericFocusSelect(root){
    (root || document).addEventListener('focusin', e=>{ const t=e.target; if(t && t.tagName==='INPUT' && t.type==='number'){ try{ t.select(); }catch(_){} } });
  }
  // Valeur d'un champ numérique : '' si 0, avec placeholder="0" dans le HTML
  function numValue(v){ return num(v) ? String(num(v)) : ''; }
  // Bouton occupé pendant un appel (évite le double clic)
  function setBusy(btn, busy, label){
    if(!btn) return;
    if(busy){ btn.dataset.label=btn.textContent; btn.disabled=true; btn.textContent=label || 'En cours…'; }
    else { btn.disabled=false; if(btn.dataset.label) btn.textContent=btn.dataset.label; }
  }
  // Modale de confirmation (remplace confirm()). Nécessite #confirmModal dans le HTML.
  // → Promise<boolean>. html = contenu déjà échappé.
  function confirmModal(o){
    const m=$('confirmModal');
    if(!m) return Promise.resolve(window.confirm((o && o.title) || 'Confirmer ?'));
    $('confirmTitle').textContent=(o && o.title) || 'Confirmer';
    $('confirmBody').innerHTML=(o && o.html) || '';
    $('confirmOk').textContent=(o && o.okLabel) || 'Confirmer';
    m.classList.add('open');
    return new Promise(res=>{
      const close=v=>{ m.classList.remove('open'); $('confirmOk').onclick=null; $('confirmCancel').onclick=null; m.onclick=null; document.removeEventListener('keydown', onKey); res(v); };
      const onKey=e=>{ if(e.key==='Escape') close(false); };
      $('confirmOk').onclick=()=>close(true);
      $('confirmCancel').onclick=()=>close(false);
      m.onclick=e=>{ if(e.target===m) close(false); };
      document.addEventListener('keydown', onKey);
    });
  }
  // Traduction des codes d'erreur stables renvoyés par les Custom API
  function errMsg(r, labels){ if(!r) return 'Erreur inconnue'; return (r.code && labels && labels[r.code]) || r.message || 'Erreur serveur : voir la console'; }

  window.Core={
    configure, inCreatorFrame, creatorAvailable, isDemo,
    $, esc, num, round2, isTrue, lookupId, lookupText, sameId, safeArr,
    isoDate, parseCreatorDate, toCreatorDate, fmtMoney,
    resolveParams, initParams, callApi,
    REPORT_STATUS, getAll, getById, warnMissing,
    extractId, creatorErrorText, addRecord, updateRecord,
    recordUrl, navigateParent,
    toast, showLoading, hideLoading, loadingSafety, bindNumericFocusSelect, numValue, setBusy, confirmModal, errMsg
  };
})();
