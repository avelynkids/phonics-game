'use strict';
const APP_VERSION='V3.5.4';
const PLAYER_IDS=['grade1','grade3','player3','player4'];
const PLAYER_ICONS={grade1:'🌱',grade3:'⭐',player3:'🚀',player4:'🎯'};
const WORDS = window.WORDS || [];
const SERIES = window.SERIES || [];
const SERIES_TEMPLATES = window.SERIES_TEMPLATES || [];
const WORD_SERIES = window.WORD_SERIES || {};
const byId = new Map(WORDS.map(w => [w.id, w]));
const seriesById = new Map(SERIES.map(x => [x.id, x]));
const templateById = new Map(SERIES_TEMPLATES.map(x => [x.id, x]));
const SERIES_ORDER = SERIES.flatMap(x => x.wordIds);
const INTERVALS = [1, 3, 7, 14, 30, 60, 120, 240];
const STAGE_NAMES = ['短母音基礎','子音組合','Magic e','母音組合','R 母音','雙母音','特殊發音','字尾家族'];
const SPECIAL = new Set(['one','once','two','who','whole','eye','friend','people','Wednesday','island','listen','answer','busy','pretty','woman','women','sugar','sure','ocean','special','heart','should','would','could','through','thought','though','enough','cough','laugh','daughter','said','says','great','break','steak','blood','flood','move','prove','love','above','come','some','done','none','give','have','live','school','character','chemistry','chef','machine','know','knife','write','wrong','climb','comb','hour','honest','heir','debt','doubt','autumn','column','listen','castle','often','soften','sword','island','aisle','receipt','cupboard','Wednesday',"o'clock",'Mr.']);
let db = null;
let settings = loadSettings();
let progress = new Map(); // key child:id
let session = null;
let currentView = 'home';

function loadSettings(){
  // Internal profile keys are kept for progress compatibility; the UI no longer distinguishes by grade.
  const defaults={child:'grade1',players:['grade1'],names:{grade1:'挑戰者 1',grade3:'挑戰者 2',player3:'挑戰者 3',player4:'挑戰者 4'},lastBackup:null};
  try {
    const saved=JSON.parse(localStorage.getItem('pa-settings')||'{}');
    const settings=Object.assign({},defaults,saved);
    settings.names=Object.assign({},defaults.names,saved.names||{});
    if(['小一孩子','孩子 1'].includes(settings.names.grade1))settings.names.grade1='挑戰者 1';
    if(['小三孩子','孩子 2'].includes(settings.names.grade3))settings.names.grade3='挑戰者 2';
    settings.players=Array.isArray(saved.players)?[...new Set(saved.players.filter(id=>PLAYER_IDS.includes(id)))].slice(0,4):['grade1'];
    if(!settings.players.includes(settings.child))settings.child=settings.players[0]||null;
    return settings;
  } catch { return defaults; }
}
function saveSettings(){ localStorage.setItem('pa-settings', JSON.stringify(settings)); }
function addPlayer(){
  const next=PLAYER_IDS.find(id=>!settings.players.includes(id));
  if(!next){ toast('最多 4 位挑戰者'); return false; }
  settings.players.push(next); settings.child=next; saveSettings();
  toast('已新增'+settings.names[next]); return true;
}
async function deletePlayer(id){
  const name=settings.names[id];
  try{
    for(const r of [...progress.values()]){ if(r.child===id){ progress.delete(r.key); try{ await idb('progress','readwrite',st=>st.delete(r.key)); }catch{} } }
    try{ const recs=await idb('recordings','readonly',st=>st.getAll());
      for(const r of recs){ if(r.child===id){ try{ await idb('recordings','readwrite',st=>st.delete(r.key)); }catch{} } }
    }catch{}
  }catch{}
  settings.players=settings.players.filter(x=>x!==id);
  const idx=PLAYER_IDS.indexOf(id); settings.names[id]='挑戰者 '+(idx+1);
  if(settings.child===id||!settings.players.includes(settings.child))settings.child=settings.players[0]||null;
  saveSettings(); toast('已刪除'+name); return true;
}
function today(offset=0){ const d=new Date(); d.setDate(d.getDate()+offset); return d.toISOString().slice(0,10); }
function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2600); }
function shuffle(a){ a=[...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
let warnedNoChineseVoice=false;
function pickVoice(lang){
  const voices=speechSynthesis.getVoices();
  if(/^zh/i.test(lang)){
    return voices.find(v=>/^zh[-_]TW/i.test(v.lang))
      ||voices.find(v=>/^zh[-_]Hant/i.test(v.lang))
      ||voices.find(v=>/^zh/i.test(v.lang))
      ||null;
  }
  return voices.find(v=>/^en[-_]US/i.test(v.lang))||voices.find(v=>/^en/i.test(v.lang))||null;
}
function speak(text, rate=0.85, lang='en-US'){
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text); u.lang=lang; u.rate=rate;
    const v=pickVoice(lang);
    if(v)u.voice=v;
    else if(/^zh/i.test(lang)&&speechSynthesis.getVoices().length&&!warnedNoChineseVoice){
      warnedNoChineseVoice=true;
      toast('這台裝置沒有中文語音，請在系統設定下載台灣中文語音');
    }
    speechSynthesis.speak(u);
  }catch{ toast('這台裝置目前無法播放發音'); }
}
function speakZh(text){ speak(text,0.9,'zh-TW'); }
if('speechSynthesis' in window){
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices();
}

// IndexedDB
function openDb(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('phonics-adventure',1);
    req.onupgradeneeded=()=>{ const d=req.result; d.createObjectStore('progress',{keyPath:'key'}); d.createObjectStore('recordings',{keyPath:'key'}); };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
function idb(store,mode,fn){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,mode); const req=fn(tx.objectStore(store));
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
    tx.onerror=()=>reject(tx.error);
  });
}
async function loadProgress(){
  const all=await idb('progress','readonly',s=>s.getAll());
  progress=new Map(all.map(r=>[r.key,r]));
}
function key(child,id){ return child+':'+id; }
function rec(child,id){ return progress.get(key(child,id))||null; }
async function saveRec(r){ progress.set(r.key,r); await idb('progress','readwrite',s=>s.put(r)); }
function blankRec(child,id){ return {key:key(child,id),child,id,status:'unseen',seen:0,correct:0,wrong:0,interval:0,due:null,last:null,correctDays:[],errors:{}}; }
async function ensureRec(child,id){ let r=rec(child,id); if(!r){r=blankRec(child,id); await saveRec(r);} return r; }

function childStats(child){
  let seen=0,mastered=0,due=0,known=0,weak=0,correct=0,wrong=0;
  for(const w of WORDS){ const r=rec(child,w.id); if(!r) continue;
    if(r.seen>0)seen++; if(r.status==='mastered')mastered++; if(r.status==='known')known++;
    if(r.due&&r.due<=today()&&r.seen>0)due++; if(r.wrong>r.correct&&r.seen>0)weak++;
    correct+=r.correct||0; wrong+=r.wrong||0;
  }
  const answered=correct+wrong;
  return {seen,mastered,due,known,weak,correct,wrong,accuracy:answered?correct/answered:null,total:WORDS.length};
}
function adaptiveNewCount(child,dueCount){
  const st=childStats(child);
  let n=5;
  if(st.seen<20)n=4; // Start by learning this child's own pace.
  else if(st.accuracy!==null&&st.accuracy>=0.85&&st.weak<=3)n=7;
  else if(st.accuracy!==null&&st.accuracy>=0.75)n=6;
  else if(st.accuracy!==null&&st.accuracy<0.6)n=3;
  else if(st.accuracy!==null&&st.accuracy<0.7)n=4;
  if(dueCount>=12)n=Math.min(n,3); else if(dueCount>=8)n=Math.min(n,4);
  if(st.weak>=8)n=Math.min(n,3); else if(st.weak>=5)n=Math.min(n,4);
  return Math.max(3,Math.min(7,n));
}
function nextUnseen(child,n){
  const out=[];
  for(const w of WORDS){ const r=rec(child,w.id); if(!r||r.seen===0){out.push(w); if(out.length>=n)break;} }
  return out;
}
function dueWords(child,n){
  return WORDS.filter(w=>{const r=rec(child,w.id); return r&&r.seen>0&&r.due&&r.due<=today();})
    .sort((a,b)=>rec(child,a.id).due.localeCompare(rec(child,b.id).due)).slice(0,n);
}
function meta(w){ return WORD_SERIES[String(w.id)] || {primary:'',primaryTemplate:'',secondaryTemplates:[],category:'語意應用',rule:'',splitType:'待確認',special:'',reviewStatus:'規則分類待抽查'}; }
function primarySeries(w){ return seriesById.get(meta(w).primary) || null; }
function seriesProgress(child,series){
  const ids=series?series.wordIds:[]; const seen=ids.filter(id=>{const r=rec(child,id);return r&&r.seen>0;}).length;
  const retained=ids.filter(id=>{const r=rec(child,id);return r&&(r.status==='mastered'||r.status==='known');}).length;
  return {seen,retained,total:ids.length};
}
function currentSeriesGroup(child){
  for(let i=0;i<SERIES.length;i++){
    const first=SERIES[i];
    const hasUnseen=first.wordIds.some(id=>{const r=rec(child,id);return !r||r.seen===0;});
    if(!hasUnseen) continue;
    const group=[first];
    const wordIds=group.flatMap(x=>x.wordIds);
    return {series:group,wordIds,title:group.map(x=>x.title).join('＋'),category:first.category,phase:first.phase,rule:first.rule,templateId:first.templateId};
  }
  return null;
}
function stateLabel(r){
  if(!r||!r.seen) return '還沒學';
  if(r.status==='mastered'&&r.correctDays&&r.correctDays.length>=3) return '延遲複習仍能想起';
  if(r.status==='known') return '會讀會拼懂意思';
  if((r.errors&&r.errors.spell||0)>(r.errors&&r.errors.listen||0)&&r.wrong>0) return '認意思不會拼';
  if((r.errors&&r.errors.listen||0)>0&&r.correct>0) return '會拼但聽辨不穩';
  if(r.status==='unstable') return '學過但不穩';
  if(r.status==='pending') return '待再次確認';
  return '看過不熟';
}

// Phonics frames
const PATTERNS=['eigh','ough','augh','tion','sion','cian','cial','tch','dge','igh','air','ear','eer','our','oar','oor','ch','sh','th','wh','ph','ck','ng','nk','qu','wr','kn','gn','mb','gh','ai','ay','ea','ee','oa','ow','ou','oi','oy','au','aw','ie','ei','ey','ar','er','ir','or','ur','oo','ui','ue','ew','oe'];
function segment(word){
  if(word.includes(' ')||word.includes('-')) return word.split(/([\s-])/).filter(Boolean).map(p=>({t:p,cls:/[\s-]/.test(p)?'':'rule'}));
  const lower=word.toLowerCase(); const out=[]; let i=0;
  const magicE=/[aeiou][^aeiou]e$/.test(lower)&&lower.length>3&&!['have','give','love','come','some','done','above','live'].includes(lower);
  while(i<word.length){
    if(magicE&&i===word.length-1){out.push({t:word[i],cls:'silent'});break;}
    let matched=null;
    for(const p of PATTERNS){ if(lower.startsWith(p,i)){matched=p;break;} }
    if(matched){ out.push({t:word.slice(i,i+matched.length),cls:SPECIAL.has(word)?'special':'rule'}); i+=matched.length; }
    else { out.push({t:word[i],cls:SPECIAL.has(word)&&/[aeiou]/i.test(word[i])?'special':''}); i++; }
  }
  return out;
}
function framesHtml(w){
  return `<div class="frames" aria-label="${esc(w.w)}">${segment(w.w).map(s=>`<span class="frame ${s.cls}">${esc(s.t)}</span>`).join('')}</div>`;
}
function displayRule(rule){
  if(!rule||rule==='用搭配與日常句理解意思，不只背中文。') return '';
  return rule
    .replace('，特殊字粉紅標示','')
    .replace('，特殊字特別標示','')
    .replace('刪除線字母不發音，','有些字母不發音，');
}
function ruleNote(w){
  const m=meta(w);
  if(m.special) return '⭐ '+m.special.replace(/^不可硬拆：/,'');
  const lower=w.w.toLowerCase();
  if(SPECIAL.has(w.w)) return '⭐ 特殊發音：不要只看字母猜，記住整個字的聲音。';
  if(lower.includes('th')) return 'th 有兩種聲音：think 是輕聲，mother 是震動聲，聽完整單字分辨。';
  if(lower.includes('ea')) return 'ea 有不同聲音：eat 和 bread 不一樣。';
  if(lower.includes('oo')) return 'oo 有長短兩種：moon 和 book 不一樣。';
  if(lower.includes('ow')) return 'ow 有兩種聲音：snow 和 cow 不一樣。';
  if(/[aeiou][^aeiou]e$/.test(lower)) return 'Magic e：最後的 e 不發音，卻讓前面的母音變長。';
  return displayRule(m.rule);
}

// Recording
let mediaRecorder=null, recChunks=[], recTimer=null, currentAudio=null, activeRecording=null;
async function getRecording(child,id){ try{return await idb('recordings','readonly',s=>s.get(key(child,id)));}catch{return null;} }
function isInAppBrowser(){
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter|TikTok/i.test(navigator.userAgent||'');
}
function recordingSupportNote(){
  if(isInAppBrowser())return '你現在可能在 App 內建瀏覽器，麥克風常被擋住。請複製連結，改用 Safari 或 Chrome 開啟。';
  if(!window.isSecureContext)return '目前不是安全連線，瀏覽器不會開放麥克風。請用 Safari 或 Chrome 開啟 https 連結。';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return '這個瀏覽器沒有開放麥克風。請改用 Safari 或 Chrome 開啟連結。';
  return '最長 5 秒，只保留最新一段，存在這台裝置，不會上傳。錄音中可再按一次停止。';
}
async function recordingHtml(child,w){
  const r=await getRecording(child,w.id);
  return `<div class="card" style="background:#fdf2f8">
    <h3>🎤 我的錄音</h3>
    <p class="muted small">${recordingSupportNote()}</p>
    <div class="row">
      <button class="pink" data-act="record" data-id="${w.id}">● 開始錄音</button>
      <button data-act="play-mine" data-id="${w.id}" ${r?'':'disabled'}>▶ 聽我的</button>
      <button data-act="play-std" data-id="${w.id}">🔊 英文標準發音</button>
      <button class="danger" data-act="del-rec" data-id="${w.id}" ${r?'':'disabled'}>刪除錄音</button>
    </div>
    <p class="small" id="rec-status">${r?'已保存一段錄音（'+esc(r.savedAt.slice(0,10))+'）':'還沒有錄音。'}</p>
    <details class="small"><summary><b>錄音沒反應怎麼辦？</b></summary>
      <p class="muted">請先用 Safari 或 Chrome 開啟這個 https 連結，不要在其他 App 內建瀏覽器裡錄。若跳出麥克風詢問請按允許；若曾按不允許，請到瀏覽器網站設定把麥克風改為允許，再重新整理。主畫面 App 每次重新開啟可能都會再問一次麥克風權限。</p>
      <p><button data-act="copy-link">複製連結到 Safari／Chrome 開啟</button></p>
    </details></div>`;
}
async function saveRecording(child,w,blob,btn,status){
  if(!blob||!blob.size)throw new Error('empty-recording');
  await idb('recordings','readwrite',s=>s.put({key:key(child,w.id),child,id:w.id,blob,savedAt:new Date().toISOString()}));
  if(status)status.textContent='錄音已保存，可以按「聽我的」重播，再和英文標準發音比較。';
  toast('錄音保存好了');
  document.querySelectorAll('[data-act="play-mine"],[data-act="del-rec"]').forEach(b=>b.disabled=false);
  if(btn){btn.disabled=false;btn.textContent='● 重新錄音';}
}
function recordingErrorMessage(err){
  const name=err&&err.name?err.name:'';
  if(name==='NotAllowedError'||name==='SecurityError')return '麥克風被擋住了。請用 Safari 開啟連結，按允許麥克風；若曾按不允許，請到 Safari 網站設定把麥克風改為允許後重新整理。';
  if(name==='NotFoundError'||name==='OverconstrainedError')return '找不到可用麥克風。請確認裝置麥克風正常後再試。';
  if(name==='NotReadableError')return '麥克風可能被其他 App 占用。請關閉其他錄音／通話 App 後再試。';
  if(err&&err.message==='empty-recording')return '沒有錄到聲音，請靠近麥克風再試一次。';
  return '這台裝置目前無法錄音'+(name?'（'+name+'）':'')+'。請改用 Safari 開啟連結再試，不影響學習。';
}
function downsampleAudio(buffer,inputRate,outputRate=16000){
  if(outputRate>=inputRate)return buffer;
  const ratio=inputRate/outputRate, length=Math.floor(buffer.length/ratio), out=new Float32Array(length);
  for(let i=0;i<length;i++){
    const start=Math.floor(i*ratio), end=Math.min(buffer.length,Math.floor((i+1)*ratio));
    let sum=0; for(let j=start;j<end;j++)sum+=buffer[j];
    out[i]=sum/Math.max(1,end-start);
  }
  return out;
}
function encodeWav(samples,sampleRate=16000){
  const buffer=new ArrayBuffer(44+samples.length*2), view=new DataView(buffer);
  const writeString=(offset,str)=>{for(let i=0;i<str.length;i++)view.setUint8(offset+i,str.charCodeAt(i));};
  writeString(0,'RIFF'); view.setUint32(4,36+samples.length*2,true); writeString(8,'WAVE');
  writeString(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true); view.setUint32(28,sampleRate*2,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
  writeString(36,'data'); view.setUint32(40,samples.length*2,true);
  let offset=44;
  for(let i=0;i<samples.length;i++,offset+=2){
    const sample=Math.max(-1,Math.min(1,samples[i]));
    view.setInt16(offset,sample<0?sample*0x8000:sample*0x7fff,true);
  }
  return new Blob([view],{type:'audio/wav'});
}
async function recordWavFallback(stream,child,w,btn,status){
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)throw new Error('no-audio-context');
  const ctx=new AudioCtx();
  await ctx.resume();
  const source=ctx.createMediaStreamSource(stream);
  const processor=ctx.createScriptProcessor(4096,1,1);
  const silent=ctx.createGain(); silent.gain.value=0;
  const chunks=[]; let stopped=false;
  const finish=async()=>{
    if(stopped)return; stopped=true; activeRecording=null; clearTimeout(recTimer);
    try{processor.disconnect();source.disconnect();silent.disconnect();}catch{}
    stream.getTracks().forEach(t=>t.stop());
    const total=chunks.reduce((n,c)=>n+c.length,0), merged=new Float32Array(total);
    let offset=0; for(const c of chunks){merged.set(c,offset);offset+=c.length;}
    const blob=encodeWav(downsampleAudio(merged,ctx.sampleRate,16000),16000);
    try{await ctx.close();}catch{}
    await saveRecording(child,w,blob,btn,status);
  };
  processor.onaudioprocess=e=>{chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));};
  source.connect(processor); processor.connect(silent); silent.connect(ctx.destination);
  activeRecording={stop:()=>{finish().catch(err=>{if(status)status.textContent=recordingErrorMessage(err);if(btn){btn.disabled=false;btn.textContent='● 開始錄音';}});}};
  if(status)status.textContent='錄音中…唸完再按一次停止（最長 5 秒）';
  if(btn){btn.disabled=false;btn.textContent='■ 停止錄音';}
  recTimer=setTimeout(()=>activeRecording&&activeRecording.stop(),5000);
}
async function startRecording(child,w,btn){
  const status=document.getElementById('rec-status');
  if(activeRecording){activeRecording.stop();return;}
  try{
    if(!window.isSecureContext)throw Object.assign(new Error('insecure'),{name:'SecurityError'});
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error('no-media-devices'),{name:'NotFoundError'});
    if(btn){btn.disabled=true;btn.textContent='等待麥克風允許…';}
    if(status)status.textContent='請按允許使用麥克風，允許後開始唸單字。';
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const mimeTypes=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];
    const mimeType=window.MediaRecorder?mimeTypes.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t)):null;
    if(!window.MediaRecorder||!mimeType){await recordWavFallback(stream,child,w,btn,status);return;}
    recChunks=[];
    try{mediaRecorder=new MediaRecorder(stream,{mimeType});}
    catch{await recordWavFallback(stream,child,w,btn,status);return;}
    mediaRecorder.ondataavailable=e=>{if(e.data.size)recChunks.push(e.data);};
    mediaRecorder.onerror=()=>{if(status)status.textContent='錄音中斷，請再試一次。';};
    mediaRecorder.onstop=async()=>{
      activeRecording=null; clearTimeout(recTimer); stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(recChunks,{type:mediaRecorder.mimeType||mimeType});
      try{await saveRecording(child,w,blob,btn,status);}
      catch(err){if(status)status.textContent=recordingErrorMessage(err);if(btn){btn.disabled=false;btn.textContent='● 開始錄音';}}
    };
    activeRecording={stop:()=>{if(mediaRecorder&&mediaRecorder.state==='recording')mediaRecorder.stop();}};
    mediaRecorder.start(250);
    if(status)status.textContent='錄音中…唸完再按一次停止（最長 5 秒）';
    if(btn){btn.disabled=false;btn.textContent='■ 停止錄音';}
    recTimer=setTimeout(()=>activeRecording&&activeRecording.stop(),5000);
  }catch(err){
    activeRecording=null;
    if(status)status.textContent=recordingErrorMessage(err);
    if(btn){btn.disabled=false;btn.textContent='● 開始錄音';}
  }
}
async function playMine(child,id){
  const r=await getRecording(child,id); if(!r){toast('還沒有錄音');return;}
  if(currentAudio)currentAudio.pause();
  const url=URL.createObjectURL(r.blob);
  currentAudio=new Audio(url);
  currentAudio.onended=()=>URL.revokeObjectURL(url);
  currentAudio.play().catch(()=>{URL.revokeObjectURL(url);toast('錄音播放失敗，請重新錄一次');});
}

// Views
const app=document.getElementById('app');
function renderHome(){
  currentView='home';
  if(!settings.players.length||!settings.child){
    app.innerHTML=`<section class="hero"><div style="font-size:64px">🌈</div><h1>背單字系列訓練器</h1>
    <p>一次學一個系列：先拆解、先聽先想，再拼字、懂意思、放進日常句。</p><p class="muted small">${APP_VERSION}</p></section>
    <div class="card center"><h2>目前沒有挑戰者</h2><p class="muted">請到家長區新增挑戰者，最多 4 位。</p>
    <button class="primary big" data-nav="parent">到家長區新增</button></div>`;
    bindNav(); return;
  }
  const child=settings.child, st=childStats(child);
  app.innerHTML=`
  <section class="hero"><div style="font-size:64px">🌈</div><h1>背單字系列訓練器</h1>
  <p>一次學一個系列：先拆解、先聽先想，再拼字、懂意思、放進日常句。</p><p class="muted small">${APP_VERSION}</p></section>
  <div class="card select-card">
    <label class="field-label" for="child-select">選擇挑戰者（${settings.players.length}／4 位）</label>
    <select id="child-select" class="clean-select" aria-label="選擇挑戰者">
      ${settings.players.map(c=>{const s=childStats(c);return `<option value="${c}" ${settings.child===c?'selected':''}>${PLAYER_ICONS[c]} ${esc(settings.names[c])}（已跑過 ${s.seen}／${s.total}・到期複習 ${s.due}）</option>`;}).join('')}
    </select>

  </div>
  ${(()=>{const g=currentSeriesGroup(child); if(!g)return '<div class="card center"><h2>全部系列已跑過</h2><p class="muted">之後以到期複習與混合回想鞏固。</p></div>';
    const seen=g.wordIds.filter(id=>{const r=rec(child,id);return r&&r.seen>0;}).length;
    return `<div class="card"><span class="tag">${esc(g.phase)}</span><span class="tag">${esc(g.category)}</span>
    <h2>目前系列：${esc(g.title)}</h2>${displayRule(g.rule)?`<p>${esc(displayRule(g.rule))}</p>`:''}
    <div class="progress-line"><span>系列進度</span><span>${seen}／${g.wordIds.length} 字</span></div>
    <div class="bar"><i style="width:${g.wordIds.length?seen/g.wordIds.length*100:0}%"></i></div>
    <p class="muted small">不分年級，依自己的進度學習。這一輪建議新增 ${adaptiveNewCount(child,st.due)} 字，系統會依答對狀況、到期複習與弱字自動調整。今日約 60–70% 目前系列、30–40% 舊系列混合；沒有舊字時先全做目前系列。</p>
    </div>`;})()}
  <div class="card">
    <div class="progress-line"><span>已跑過</span><span>${st.seen}／${st.total}</span></div>
    <div class="bar"><i style="width:${st.total?st.seen/st.total*100:0}%"></i></div>
    <div class="progress-line" style="margin-top:12px"><span>已真正記住</span><span>${st.mastered}</span></div>
    <div class="bar"><i style="width:${st.total?st.mastered/st.total*100:0}%"></i></div>
    <button class="primary big" id="start-today">▶ 開始今日系列訓練</button>
    <p class="muted center">漏練不補債。已經會的字不完整重教，會直接進應用與複習；還不穩的只補弱點。</p>
  </div>
  <details class="card stats-details"><summary>查看詳細進度</summary>
    <div class="stats">
      <div class="stat"><b>${st.due}</b>到期複習</div>
      <div class="stat"><b>${st.known}</b>已確認會了</div>
      <div class="stat"><b>${st.weak}</b>需要補強</div>
      <div class="stat"><b>${st.total-st.seen}</b>還沒跑到</div>
    </div>
  </details>`;
  document.getElementById('child-select').onchange=e=>{settings.child=e.target.value;saveSettings();renderHome();};
  document.getElementById('start-today').onclick=startSession; bindNav();
}

function buildSession(child){
  const group=currentSeriesGroup(child);
  const dueAll=dueWords(child,999);
  let newCount = adaptiveNewCount(child,dueAll.length);
  const freshIds=group ? group.wordIds.filter(id=>{const r=rec(child,id);return !r||r.seen===0;}) : [];
  const fresh=freshIds.slice(0,newCount).map(id=>byId.get(id)).filter(Boolean);
  newCount=fresh.length;
  // Flexible 60-70% current series / 30-40% old-series mixed review.
  let reviewTarget=newCount?Math.round(newCount*0.35/0.65):Math.min(12,dueAll.length);
  if(dueAll.length>=8&&newCount) reviewTarget=Math.min(reviewTarget+1,Math.floor(newCount*2/3)); // shift toward 60/40, never below 60% current series when new words exist
  const currentIds=new Set(group?group.wordIds:[]);
  const oldDue=dueAll.filter(w=>!currentIds.has(w.id));
  const oldSeen=WORDS.filter(w=>{const r=rec(child,w.id);return r&&r.seen>0&&!currentIds.has(w.id)&&!oldDue.includes(w);})
    .sort((a,b)=>String(rec(child,a.id).due||'9999').localeCompare(String(rec(child,b.id).due||'9999')));
  const reviews=[...oldDue,...oldSeen].slice(0,reviewTarget);
  const tasks=[];
  const newTasks=fresh.map(w=>({id:w.id,type:'learn',seriesId:meta(w).primary}));
  const reviewTasks=reviews.map(w=>({id:w.id,type:'review',seriesId:meta(w).primary}));
  // Interleave so old series are mixed in, not saved as a predictable block.
  let ni=0,ri=0;
  while(ni<newTasks.length||ri<reviewTasks.length){
    if(ni<newTasks.length)tasks.push(newTasks[ni++]);
    if(ni<newTasks.length)tasks.push(newTasks[ni++]);
    if(ri<reviewTasks.length)tasks.push(reviewTasks[ri++]);
  }
  return {child,tasks,index:0,correct:0,answered:0,startedAt:Date.now(),groupTitle:group?group.title:'混合複習',newCount,reviewCount:reviews.length};
}
function startSession(){
  if(!settings.child){ toast('請先到家長區新增挑戰者'); return; }
  session=buildSession(settings.child);
  if(!session.tasks.length){ app.innerHTML=`<div class="card center"><h2>🎉 今天的任務完成了</h2><p>沒有到期的複習，也已經跑完整張地圖。休息一下，明天再來。</p><button class="primary big" data-nav="map">查看系列地圖</button><button class="ghost big" data-nav="home">回首頁</button></div>`; bindNav(); return; }
  renderTask();
}
function optionsFor(w,field='zh'){
  const pool=WORDS.filter(x=>x.id!==w.id&&x.level===w.level);
  const picks=shuffle(pool).slice(0,3);
  return shuffle([w,...picks]).map(x=>({id:x.id,label:field==='zh'?x.zh:x.w}));
}
function sessionHeader(){
  return `<div class="progress-line"><span>${esc(settings.names[session.child])}・${esc(session.groupTitle||'今日系列')}</span><span>${session.index+1}／${session.tasks.length}</span></div>
  <div class="bar"><i style="width:${session.index/session.tasks.length*100}%"></i></div>`;
}
async function markAnswer(w,ok,kind){
  const r=await ensureRec(session.child,w.id);
  r.seen++; r.last=today(); session.answered++; if(ok)session.correct++;
  if(ok){
    r.correct++;
    if(!r.correctDays.includes(today()))r.correctDays.push(today());
    r.interval=Math.min(r.interval+1,INTERVALS.length-1);
    if(r.status==='unseen'||r.status==='pending')r.status='learning';
    if(r.correctDays.length>=3&&r.interval>=3)r.status='mastered';
  }else{
    r.wrong++; r.errors[kind]=(r.errors[kind]||0)+1; r.interval=0;
    if(r.status==='mastered'||r.status==='known')r.status='unstable';
  }
  r.due=today(INTERVALS[r.interval]);
  await saveRec(r); return r;
}
function nextTask(){ session.index++; if(session.index>=session.tasks.length)renderDone(); else renderTask(); }
function renderDone(){
  currentView='home';
  const mins=Math.max(1,Math.round((Date.now()-session.startedAt)/60000));
  app.innerHTML=`<div class="card center"><div style="font-size:72px">🏆</div><h2>這一輪完成！</h2>
  <p>答對 ${session.correct}／${session.answered} 題，約 ${mins} 分鐘。</p>
  <p class="muted">想繼續的話，可以直接學下一個單字，不用回首頁。答錯的字會在對的時間回來，不用今天硬背。</p>
  <button class="green big" id="continue-next">繼續學下一個單字 →</button>
  <button class="ghost big" data-nav="home">回首頁</button></div>`;
  document.getElementById('continue-next').onclick=startSession;
  bindNav(); window.scrollTo(0,0);
}
function renderWordComplete(w){
  currentView='home';
  const hasNext=!!session && session.index+1<session.tasks.length;
  app.innerHTML=`${sessionHeader()}<div class="card center word-complete">
    <div style="font-size:64px">✅</div><h2>這個單字學完了</h2>
    ${framesHtml(w)}
    <p style="font-size:22px"><b>${esc(w.w)}</b>・${esc(w.zh)}</p>
    <div class="row"><button data-say-complete-en="${esc(w.w)}">🔊 聽英文單字</button><button data-say-complete-zh="${esc(w.zh)}">🔊 聽中文意思</button></div>
    <p><b>搭配：</b>${esc(w.phrase)} <button data-say-complete-en="${esc(w.phrase)}">🔊 英文</button></p>
    <p><b>例句：</b>${esc(w.sentence)} <button data-say-complete-en="${esc(w.sentence)}">🔊 英文</button><br><span class="muted">${esc(w.sz)}</span> <button data-say-complete-zh="${esc(w.sz)}">🔊 中文</button></p>
    <p class="muted">${hasNext?'準備好就直接學下一個，不用回首頁。':'這一輪做完了，可以直接繼續下一個單字。'}</p>
    <button class="green big" id="next-word">${hasNext?'下一個單字 →':'繼續學下一個單字 →'}</button>
    <button class="ghost big" data-nav="home">回首頁</button>
  </div>`;
  document.getElementById('next-word').onclick=()=>{ if(hasNext)nextTask(); else startSession(); };
  app.querySelectorAll('[data-say-complete-en]').forEach(b=>b.onclick=()=>speak(b.dataset.sayCompleteEn));
  app.querySelectorAll('[data-say-complete-zh]').forEach(b=>b.onclick=()=>speakZh(b.dataset.sayCompleteZh));
  bindNav(); window.scrollTo(0,0);
}
function choiceTask(w,{title,prompt,field='zh',kind='meaning',onDone}){
  const opts=optionsFor(w,field);
  app.innerHTML=`${sessionHeader()}<div class="card center"><h2>${title}</h2><p class="muted">${prompt}</p>
  <button class="primary listen" id="listen">🔊 聽發音</button>
  <div class="options">${opts.map(o=>`<button data-opt="${o.id}">${esc(o.label)}</button>`).join('')}</div>
  <div class="feedback" id="fb"></div></div>`;
  document.getElementById('listen').onclick=()=>speak(w.w);
  setTimeout(()=>speak(w.w),350);
  let attempts=0;
  app.querySelectorAll('[data-opt]').forEach(b=>b.onclick=async()=>{
    const ok=Number(b.dataset.opt)===w.id;
    if(!ok&&attempts<2){
      attempts++; b.disabled=true; b.classList.add('wrong'); speak(w.w,attempts===1?0.85:0.55);
      document.getElementById('fb').innerHTML=attempts===1
        ? '<span class="bad">先聽聲音提示，再想一次。</span>'
        : '<span class="bad">再慢慢聽一次，想想剛才的聲音，再選一次。</span>';
      return;
    }
    app.querySelectorAll('[data-opt]').forEach(x=>{x.disabled=true; if(Number(x.dataset.opt)===w.id)x.classList.add('correct');});
    if(!ok)b.classList.add('wrong');
    document.getElementById('fb').innerHTML=ok?'<span class="good">答對了！⭐</span>':`<span class="bad">正確答案是 ${esc(field==='zh'?w.zh:w.w)}，這個字會再回來複習。</span>`;
    await markAnswer(w,ok&&attempts===0,kind);
    setTimeout(()=>onDone(ok,attempts),1100);
  });
}
async function revealCard(w,{nextLabel='下一步',onNext}){
  const recHtml=await recordingHtml(session.child,w);
  app.innerHTML=`${sessionHeader()}<div class="card center">
    <span class="tag">${esc(meta(w).category)}</span><span class="tag">${esc(primarySeries(w)?primarySeries(w).title:'系列')}</span><span class="tag">主題：${esc(w.theme)}</span><span class="tag">${['','核心字','挑戰字','認識字'][w.level]}</span><span class="tag">${esc(w.pos)}</span>
    ${framesHtml(w)}
    <h2 style="margin:4px">${esc(w.zh)}</h2>
    ${ruleNote(w)?`<p>${esc(ruleNote(w))}</p>`:''}
    ${w.assoc?`<p>🧩 ${esc(w.assoc)}</p>`:''}
    <p><b>搭配：</b>${esc(w.phrase)} <button data-say-en="${esc(w.phrase)}">🔊 英文</button></p>
    <p><b>日常句：</b>${esc(w.sentence)} <button data-say-en="${esc(w.sentence)}">🔊 英文</button><br><span class="muted">${esc(w.sz)}</span> <button data-say-zh="${esc(w.sz)}">🔊 中文</button></p>
    <div class="row"><button class="primary" id="say-word">🔊 聽英文單字</button><button id="say-slow">🐢 慢慢聽英文</button><button id="say-zh">🔊 聽中文意思</button></div>
  </div>${recHtml}
  <button class="green big" id="next">${nextLabel}</button>`;
  document.getElementById('say-word').onclick=()=>speak(w.w);
  document.getElementById('say-slow').onclick=()=>speak(w.w,0.55);
  document.getElementById('say-zh').onclick=()=>speakZh(w.zh);
  app.querySelectorAll('[data-say-en]').forEach(b=>b.onclick=()=>speak(b.dataset.sayEn));
  app.querySelectorAll('[data-say-zh]').forEach(b=>b.onclick=()=>speakZh(b.dataset.sayZh));
  bindRecording(w);
  document.getElementById('next').onclick=onNext;
  setTimeout(()=>speak(w.w),300);
}
function bindRecording(w){
  app.querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{
    const act=b.dataset.act, child=session?session.child:settings.child;
    if(act==='record')startRecording(child,w,b);
    if(act==='play-mine')playMine(child,w.id);
    if(act==='play-std')speak(w.w);
    if(act==='del-rec'){ await idb('recordings','readwrite',s=>s.delete(key(child,w.id))); toast('錄音已刪除'); renderTaskRefresh(w); }
    if(act==='copy-link'){
      const url=location.href.split('?')[0].split('#')[0];
      try{await navigator.clipboard.writeText(url);toast('連結已複製，請貼到 Safari 或 Chrome');}
      catch{prompt('請複製這個連結到 Safari 或 Chrome 開啟：',url);}
    }
  });
}
function renderTaskRefresh(w){ if(session)renderTask(); else showWord(w.id); }
function spellTask(w,onDone){
  app.innerHTML=`${sessionHeader()}<div class="card center"><h2>✏️ 拼拼看</h2>
  <p class="muted">聽發音，想一想「${esc(w.zh)}」怎麼拼。</p>
  <button class="primary listen" id="listen">🔊 聽發音</button>
  <p><input class="spell-input" id="spell" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="在這裡拼字"></p>
  <div class="feedback" id="fb"></div>
  <div class="row"><button id="hint">給我提示</button><button class="green" id="check">檢查</button></div></div>`;
  document.getElementById('listen').onclick=()=>speak(w.w); setTimeout(()=>speak(w.w),300);
  let hints=0;
  document.getElementById('hint').onclick=()=>{ hints++; const clean=w.w.replace(/[^A-Za-z]/g,'');
    document.getElementById('fb').textContent=hints===1?'先慢慢聽一次，想想每個聲音。':`只給一個小提示：第一個字母是 ${clean[0]}`; speak(w.w,0.55); };
  let attempts=0;
  document.getElementById('check').onclick=async()=>{
    const val=document.getElementById('spell').value.trim().toLowerCase();
    const ok=val===w.w.toLowerCase();
    if(!ok&&attempts<2){
      attempts++; speak(w.w,attempts===1?0.85:0.55);
      const clean=w.w.replace(/[^A-Za-z]/g,'');
      document.getElementById('fb').innerHTML=attempts===1
        ? '<span class="bad">先聽完整單字聲音，再拼一次。</span>'
        : '<span class="bad">再慢慢聽一次，想想聲音的順序，再拼一次。</span>';
      return;
    }
    document.getElementById('fb').innerHTML=ok?'<span class="good">拼對了！⭐</span>':`<span class="bad">正確拼法是 ${esc(w.w)}，會安排再複習。</span>`;
    await markAnswer(w,ok&&attempts===0,'spell');
    setTimeout(()=>onDone(ok),1200);
  };
}
function sentenceTask(w,onDone){
  const blankTarget=w.w.replace(/\(s\)$/,''); const blank=w.sentence.replace(new RegExp(blankTarget.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'____');
  const opts=optionsFor(w,'w');
  app.innerHTML=`${sessionHeader()}<div class="card center"><h2>💬 句子填空</h2>
  <p style="font-size:24px">${esc(blank===w.sentence?'____':blank)}</p>
  <p class="muted">${esc(w.sz)}</p>
  <div class="options">${opts.map(o=>`<button data-opt="${o.id}">${esc(o.label)}</button>`).join('')}</div>
  <div class="feedback" id="fb"></div></div>`;
  let attempts=0;
  app.querySelectorAll('[data-opt]').forEach(b=>b.onclick=async()=>{
    const ok=Number(b.dataset.opt)===w.id;
    if(!ok&&attempts<2){
      attempts++; b.disabled=true; b.classList.add('wrong'); speak(w.w,0.7);
      document.getElementById('fb').innerHTML=attempts===1?'<span class="bad">先聽目標單字聲音，再想一次。</span>':'<span class="bad">再慢慢聽一次，想想句子裡少了哪個字。</span>';
      return;
    }
    app.querySelectorAll('[data-opt]').forEach(x=>{x.disabled=true;if(Number(x.dataset.opt)===w.id)x.classList.add('correct');});
    if(!ok)b.classList.add('wrong');
    document.getElementById('fb').innerHTML=ok?'<span class="good">答對了！⭐</span>':`<span class="bad">正確答案是 ${esc(w.w)}，會安排再複習。</span>`;
    speak(w.sentence);
    await markAnswer(w,ok&&attempts===0,'sentence');
    setTimeout(()=>onDone(ok),1300);
  });
}
function renderTask(){
  const task=session.tasks[session.index]; const w=byId.get(task.id);
  if(task.type==='learn'){
    choiceTask(w,{title:'👂 先聽、先想',prompt:'聽完整發音，先想想看是什麼意思。已經會的字會快速確認，不完整重教。',kind:'meaning',onDone:async (ok,attempts)=>{
      if(ok&&attempts===0){
        spellTask(w,async spellOk=>{
          const r=await ensureRec(session.child,w.id);
          r.status=spellOk?'known':'pending'; r.due=today(spellOk?7:1); await saveRec(r);
          if(spellOk){ toast('已會，不完整重教，排入之後確認'); renderWordComplete(w); }
          else { toast('認得意思，只補拼字弱點'); revealCard(w,{nextLabel:'補好了，來用在句子裡',onNext:()=>sentenceTask(w,()=>renderWordComplete(w))}); }
        });
      }else{
        const r=await ensureRec(session.child,w.id); r.status='learning'; await saveRec(r);
        revealCard(w,{nextLabel:'來拼拼看',onNext:()=>spellTask(w,()=>sentenceTask(w,()=>renderWordComplete(w)))});
      }
    }});
  }else{
    const mode=(w.id+new Date().getDate())%4;
    if(mode===0)choiceTask(w,{title:'🔁 複習：聽音選意',prompt:'聽聲音，選出正確意思。',kind:'meaning',onDone:()=>renderWordComplete(w)});
    else if(mode===1)choiceTask(w,{title:'🔁 複習：聽音選字',prompt:'聽聲音，選出正確單字。',field:'w',kind:'listen',onDone:()=>renderWordComplete(w)});
    else if(mode===2)spellTask(w,()=>renderWordComplete(w));
    else sentenceTask(w,()=>renderWordComplete(w));
  }
}

// Map
function renderMap(){
  currentView='map';
  const child=settings.child, st=childStats(child), group=currentSeriesGroup(child);
  const cats=['拼讀規律','構詞結構','語意應用'];
  let selectedCategory=group?group.category:'拼讀規律';
  let selectedSeries=group&&group.series.length?group.series[0].id:'';
  let limit=60;
  const ordered=SERIES_ORDER.map(id=>byId.get(id)).filter(Boolean);
  app.innerHTML=`<h2>🗺️ 系列地圖（${esc(settings.names[child])}）</h2>
  <div class="card"><div class="progress-line"><span>已跑過 ${st.seen}／${st.total}</span><span>真正記住 ${st.mastered}</span></div>
  <div class="bar"><i style="width:${st.seen/st.total*100}%"></i></div>
  <p class="muted">用下拉選單選分類與系列，畫面保持整齊。</p>
  <p><b>目前系列：</b>${group?esc(group.title):'全部系列已跑過'}</p>
  <div class="row"><input id="search" placeholder="搜尋英文或中文" aria-label="搜尋英文或中文"><select id="filter" aria-label="篩選單字狀態">
    <option value="all">全部狀態</option><option value="seen">已跑過</option><option value="unseen">還沒跑到</option><option value="due">到期複習</option><option value="weak">需要補強</option>
  </select></div>
  <div class="map-selects">
    <div><label class="field-label" for="category-select">系列分類</label>
    <select id="category-select" class="clean-select" aria-label="選擇系列分類">${cats.map(cat=>`<option value="${cat}" ${cat===selectedCategory?'selected':''}>${cat}</option>`).join('')}</select></div>
    <div><label class="field-label" for="series-select">選擇系列</label>
    <select id="series-select" class="clean-select" aria-label="選擇系列"></select></div>
  </div>
  <p class="muted small" id="series-info"></p></div>
  <h3 id="word-heading">單字清單</h3><div class="word-list" id="word-list"></div>
  <p class="center"><button id="more">顯示更多</button></p>`;
  const draw=()=>{
    const q=document.getElementById('search').value.trim().toLowerCase();
    const f=document.getElementById('filter').value;
    const list=ordered.filter(w=>{
      const r=rec(child,w.id);
      if(selectedSeries&&meta(w).primary!==selectedSeries)return false;
      if(!selectedSeries&&meta(w).category!==selectedCategory)return false;
      if(q&&!w.w.toLowerCase().includes(q)&&!w.zh.includes(q))return false;
      if(f==='seen'&&!(r&&r.seen>0))return false;
      if(f==='unseen'&&r&&r.seen>0)return false;
      if(f==='due'&&!(r&&r.due&&r.due<=today()))return false;
      if(f==='weak'&&!(r&&r.wrong>r.correct))return false;
      return true;
    });
    const selected=selectedSeries?seriesById.get(selectedSeries):null;
    document.getElementById('word-heading').textContent=selected?('系列單字：'+selected.title):(selectedCategory+'：全部系列單字');
    document.getElementById('series-info').textContent=selected?`${selected.phase}・${seriesProgress(child,selected).seen}／${seriesProgress(child,selected).total} 已跑過${group&&group.series.some(g=>g.id===selected.id)?'・目前系列':''}`:'目前顯示這個分類的全部系列，可再用上方下拉選單縮小到單一系列。';
    document.getElementById('word-list').innerHTML=list.slice(0,limit).map(w=>{
      const r=rec(child,w.id); const cls=r&&r.due&&r.due<=today()?'due':(r&&r.seen>0?'done':'');
      return `<button class="${cls}" data-word="${w.id}"><b>${esc(w.w)}</b><br><span class="small muted">${esc(w.zh)}・${esc(stateLabel(r))}</span></button>`;
    }).join('')||'<p class="muted">找不到符合的單字。</p>';
    document.getElementById('more').style.display=list.length>limit?'':'none';
    app.querySelectorAll('[data-word]').forEach(b=>b.onclick=()=>showWord(Number(b.dataset.word)));
  };
  const fillSeriesOptions=()=>{
    const list=SERIES.filter(x=>x.category===selectedCategory);
    if(selectedSeries&&!list.some(x=>x.id===selectedSeries))selectedSeries='';
    document.getElementById('series-select').innerHTML=`<option value="">全部系列</option>`+list.map(x=>{
      const pr=seriesProgress(child,x); const cur=group&&group.series.some(g=>g.id===x.id);
      return `<option value="${x.id}" ${x.id===selectedSeries?'selected':''}>${esc(x.id)} ${esc(x.title)}（${pr.seen}／${pr.total}${cur?'・目前':''}）</option>`;
    }).join('');
  };
  fillSeriesOptions();
  document.getElementById('category-select').onchange=e=>{selectedCategory=e.target.value;selectedSeries='';limit=60;fillSeriesOptions();draw();};
  document.getElementById('series-select').onchange=e=>{selectedSeries=e.target.value;limit=60;draw();};
  document.getElementById('search').oninput=()=>{limit=60;draw();};
  document.getElementById('filter').onchange=()=>{limit=60;draw();};
  document.getElementById('more').onclick=()=>{limit+=120;draw();};
  bindNav();
  draw();
}
async function showWord(id){
  currentView='map';
  const w=byId.get(id); const child=settings.child; const r=rec(child,id);
  const recHtml=await recordingHtml(child,w);
  app.innerHTML=`<button class="ghost" data-nav="map">← 回地圖</button>
  <div class="card center"><span class="tag">${esc(meta(w).category)}</span><span class="tag">${esc(primarySeries(w)?primarySeries(w).title:'系列')}</span><span class="tag">主題：${esc(w.theme)}</span><span class="tag">${['','核心字','挑戰字','認識字'][w.level]}</span><span class="tag">${esc(w.pos)}</span>
  ${framesHtml(w)}<h2>${esc(w.zh)}</h2>${ruleNote(w)?`<p>${esc(ruleNote(w))}</p>`:''}
  ${w.assoc?`<p>🧩 ${esc(w.assoc)}</p>`:''}
  <p><b>搭配：</b>${esc(w.phrase)} <button data-detail-en="${esc(w.phrase)}">🔊 英文</button></p>
  <p><b>日常句：</b>${esc(w.sentence)} <button data-detail-en="${esc(w.sentence)}">🔊 英文</button><br><span class="muted">${esc(w.sz)}</span> <button data-detail-zh="${esc(w.sz)}">🔊 中文</button></p>
  <div class="row"><button class="primary" id="say">🔊 聽英文單字</button><button id="say-zh-detail">🔊 聽中文意思</button><button id="say-sent">🔊 聽英文句子</button><button id="say-sent-zh">🔊 聽中文翻譯</button></div>
  <p class="muted small">${r&&r.seen?`狀態：${esc(stateLabel(r))}・答對 ${r.correct}・答錯 ${r.wrong}・下次複習 ${esc(r.due||'-')}`:'還沒學到這個字'}</p></div>
  ${recHtml}
  ${(()=>{const pos=SERIES_ORDER.indexOf(id);const prevId=pos>0?SERIES_ORDER[pos-1]:null;const nextId=pos>=0&&pos<SERIES_ORDER.length-1?SERIES_ORDER[pos+1]:null;return `<div class="row"><button class="ghost" id="prev-word" ${prevId?'':'disabled'}>← 上一個單字</button><button class="green" id="next-word-detail" ${nextId?'':'disabled'}>${nextId?'下一個單字 →':'已經是最後一個字'}</button></div>`;})()}`;
  bindNav();
  document.getElementById('say').onclick=()=>speak(w.w);
  document.getElementById('say-zh-detail').onclick=()=>speakZh(w.zh);
  document.getElementById('say-sent').onclick=()=>speak(w.sentence);
  document.getElementById('say-sent-zh').onclick=()=>speakZh(w.sz);
  app.querySelectorAll('[data-detail-en]').forEach(b=>b.onclick=()=>speak(b.dataset.detailEn));
  app.querySelectorAll('[data-detail-zh]').forEach(b=>b.onclick=()=>speakZh(b.dataset.detailZh));
  const pos=SERIES_ORDER.indexOf(id);
  const prevBtn=document.getElementById('prev-word'); if(prevBtn&&pos>0)prevBtn.onclick=()=>showWord(SERIES_ORDER[pos-1]);
  const nextBtn=document.getElementById('next-word-detail'); if(nextBtn&&pos>=0&&pos<SERIES_ORDER.length-1)nextBtn.onclick=()=>showWord(SERIES_ORDER[pos+1]);
  bindRecording(w);
  window.scrollTo(0,0);
}

// Parent
function renderParent(){
  currentView='parent';
  const rows=settings.players.map(c=>{const s=childStats(c);return `<div class="card"><h3>${esc(settings.names[c])}</h3>
    <div class="stats"><div class="stat"><b>${s.seen}</b>已跑過</div><div class="stat"><b>${s.mastered}</b>真正記住</div>
    <div class="stat"><b>${s.due}</b>到期複習</div><div class="stat"><b>${s.weak}</b>需要補強</div></div></div>`;}).join('');
  app.innerHTML=`<h2>👨‍👩‍👧 家長區</h2>${rows}
  <div class="card"><h3>挑戰者名字（${settings.players.length}／4 位）</h3>
    ${settings.players.map((c,i)=>`<p><label class="field-label" for="name-${c}">挑戰者 ${i+1} 名字</label><input id="name-${c}" value="${esc(settings.names[c])}"> <button class="danger" data-del-player="${c}">刪除這位挑戰者</button></p>`).join('')}
    <p class="muted small">刪除挑戰者會一起刪除他的學習進度和錄音，無法復原。按「刪除這位挑戰者」後，再按一次「確定刪除」才會真的刪除；全部刪完也可以，之後在家長區重新新增。</p>
    <div class="row"><button class="primary" id="save-names">儲存名字</button>${settings.players.length<4?'<button class="ghost" id="add-player-parent">＋ 新增挑戰者</button>':''}</div></div>
  <div class="card"><h3>備份與週報</h3>
    <p class="muted">匯出檔包含所有挑戰者的進度與答題紀錄，不含錄音。把檔案傳給 Muse，就能整理每週學習報表。上次備份：${settings.lastBackup?esc(settings.lastBackup.slice(0,10)):'尚未備份'}</p>
    <div class="row"><button class="green" id="export">⬇ 匯出學習紀錄</button>
    <label class="ghost" style="border-radius:16px;padding:14px;text-align:center;font-weight:700;cursor:pointer">⬆ 匯入備份<input type="file" id="import" accept="application/json" hidden></label></div></div>
  <div class="card"><h3>資料管理</h3>
    <div class="row"><button class="danger" id="clear-rec">清除全部錄音</button>
    <button class="danger" id="reset">重置全部進度</button></div>
    <p class="muted small">重置前請先匯出備份。錄音與進度只存在這台裝置，清除瀏覽器資料或換裝置前務必備份進度；錄音預設不進備份檔。</p></div>
  <div class="card"><h3>字庫說明</h3>
    <p>${APP_VERSION}。來源清單共 2,027 項目，去重後為 ${WORDS.length} 個學習單位，分成 ${SERIES.length} 個系列。舊版遊戲保留在 <a href="legacy-v1.2.html">legacy-v1.2.html</a>。</p></div>`;
  document.getElementById('save-names').onclick=()=>{
    settings.players.forEach((c,i)=>{ settings.names[c]=document.getElementById('name-'+c).value.trim()||('挑戰者 '+(i+1)); });
    saveSettings(); toast('名字已儲存'); renderParent();
  };
  const addParentBtn=document.getElementById('add-player-parent'); if(addParentBtn)addParentBtn.onclick=()=>{ if(addPlayer())renderParent(); };
  app.querySelectorAll('[data-del-player]').forEach(b=>b.onclick=async()=>{
    if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='確定刪除？再按一次';
      setTimeout(()=>{ if(b.isConnected){ b.dataset.armed=''; b.textContent='刪除這位挑戰者'; } },5000); return; }
    b.disabled=true; b.textContent='刪除中…';
    if(await deletePlayer(b.dataset.delPlayer))renderParent();
  });
  document.getElementById('export').onclick=exportData;
  document.getElementById('import').onchange=importData;
  document.getElementById('clear-rec').onclick=async()=>{
    if(!confirm('確定清除這台裝置上的全部錄音嗎？進度不會受影響。'))return;
    await idb('recordings','readwrite',s=>s.clear()); toast('錄音已清除');
  };
  document.getElementById('reset').onclick=async()=>{
    const ans=prompt('重置會刪除全部挑戰者進度。確定請輸入「重置」：');
    if(ans!=='重置'){toast('已取消');return;}
    await idb('progress','readwrite',s=>s.clear()); progress.clear(); toast('進度已重置'); renderParent();
  };
}
async function exportData(){
  const all=await idb('progress','readonly',s=>s.getAll());
  const data={app:'phonics-adventure',version:3,seriesVersion:1,exportedAt:new Date().toISOString(),settings:{names:settings.names,players:settings.players},progress:all};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='phonics-progress-'+today()+'.json'; a.click(); URL.revokeObjectURL(a.href);
  settings.lastBackup=new Date().toISOString(); saveSettings(); toast('學習紀錄已匯出（不含錄音）'); renderParent();
}
async function importData(e){
  const file=e.target.files[0]; if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(data.app!=='phonics-adventure'||!Array.isArray(data.progress))throw new Error('format');
    if(!confirm('匯入會覆蓋目前進度，確定嗎？'))return;
    await idb('progress','readwrite',s=>s.clear());
    for(const raw of data.progress){
      const r=Object.assign(blankRec(raw.child,raw.id),raw);
      r.key=key(r.child,r.id); r.correctDays=Array.isArray(r.correctDays)?r.correctDays:[]; r.errors=r.errors||{};
      await idb('progress','readwrite',s=>s.put(r));
    }
    if(data.settings&&data.settings.names)settings.names=Object.assign({},settings.names,data.settings.names);
    if(data.settings&&Array.isArray(data.settings.players))settings.players=[...new Set(data.settings.players.filter(id=>PLAYER_IDS.includes(id)))].slice(0,4);
    for(const raw of data.progress){ if(PLAYER_IDS.includes(raw.child)&&!settings.players.includes(raw.child)&&settings.players.length<4)settings.players.push(raw.child); }
    if(!settings.players.length)settings.players=['grade1'];
    if(!settings.players.includes(settings.child))settings.child=settings.players[0];
    saveSettings(); await loadProgress(); toast('備份匯入完成'); renderParent();
  }catch{ toast('匯入失敗：檔案格式不正確'); }
}

function navigate(v){
  session=null; currentView=v;
  if(v==='home')renderHome(); else if(v==='map')renderMap(); else if(v==='parent')renderParent();
  const sel=document.getElementById('nav-select'); if(sel)sel.value=currentView;
  window.scrollTo(0,0);
}
function bindNav(){
  document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>navigate(b.dataset.nav));
  const sel=document.getElementById('nav-select');
  if(sel){ sel.value=currentView; sel.onchange=()=>navigate(sel.value); }
}
async function init(){
  bindNav();
  try{ db=await openDb(); await loadProgress();
    let migrated=false;
    for(const r of progress.values()){ if(PLAYER_IDS.includes(r.child)&&!settings.players.includes(r.child)&&settings.players.length<4){settings.players.push(r.child);migrated=true;} }
    if(migrated)saveSettings();
  }
  catch{ app.innerHTML='<div class="card"><h2>無法開啟本機儲存</h2><p>請確認瀏覽器沒有封鎖網站資料，再重新整理。</p></div>'; return; }
  renderHome();
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
}
init();
