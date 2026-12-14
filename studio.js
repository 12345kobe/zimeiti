(function(){
  'use strict';
  /* ================= 视频字幕工作台（浏览器端语音识别） ================= */
  const $=function(s,r){return (r||document).querySelector(s);};
  const $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};

  const studio=$('#studio');
  if(!studio)return; // 主结构不存在则不初始化

  const videoFileInput=$('#videoFileInput');
  const stVideo=$('#stVideo'), stStage=$('#stStage');
  const stSublayer=$('#stSublayer'), stEmpty=$('#stEmpty');
  const stLoading=$('#stLoading'), stLoadText=$('#stLoadText'), stLoadSub=$('#stLoadSub');
  const stRecog=$('#stRecog'), stSeek=$('#stSeek'), stTime=$('#stTime');
  const stPlay=$('#stPlay'), stCopy=$('#stCopy'), stFill=$('#stFill'), stBack=$('#stBack');
  const stStyle=$('#stStyle');

  function fmtTime(sec){sec=Math.floor(sec||0);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}
  function showToast(msg,ms){
    const el=$('#toast');if(!el)return;
    el.textContent=msg;el.classList.add('show');
    clearTimeout(window.__stToastTimer);
    window.__stToastTimer=setTimeout(()=>el.classList.remove('show'),ms||2600);
  }

  /* ---------- 状态 ---------- */
  let videoURL=null, currentFile=null;
  let subs=[]; // [{id,text,start,end,x,y}]
  const style={fontSize:34,font:'hei',color:'#ffffff',bg:'bar',align:'bottom'};
  const FONT_MAP={
    hei:'"PingFang SC","Heiti SC","Microsoft YaHei",sans-serif',
    kai:'"Kaiti SC","STKaiti",KaiTi,"楷体",serif',
    song:'"Songti SC",STSong,SimSun,"宋体",serif'
  };
  let transcriber=null, recognizing=false;
  function baseY(){return style.align==='top'?8:style.align==='center'?48:84;}

  /* ---------- 选视频 ---------- */
  $('#btnPickVideo').addEventListener('click',()=>videoFileInput.click());
  videoFileInput.addEventListener('change',()=>{
    const f=videoFileInput.files&&videoFileInput.files[0];
    if(!f)return;
    currentFile=f;
    if(videoURL)URL.revokeObjectURL(videoURL);
    videoURL=URL.createObjectURL(f);
    stVideo.src=videoURL;
    subs=[];stSublayer.innerHTML='';stEmpty.style.display='flex';
    studio.classList.remove('hidden');
    stVideo.load();
    videoFileInput.value='';
  });
  stBack.onclick=function(){
    stVideo.pause();
    if(videoURL){URL.revokeObjectURL(videoURL);videoURL=null;}
    stVideo.removeAttribute('src');stVideo.load();
    stSublayer.innerHTML='';stStyle.classList.add('hidden');
    studio.classList.add('hidden');
  };

  /* ---------- 播放控制 ---------- */
  function updatePlayBtn(){stPlay.textContent=stVideo.paused?'▶ 播放':'❚❚ 暂停';}
  stPlay.addEventListener('click',function(){
    if(stVideo.paused){stVideo.play().then(updatePlayBtn).catch(()=>{});}else stVideo.pause();
  });
  ['play','pause','ended'].forEach(ev=>stVideo.addEventListener(ev,updatePlayBtn));
  stVideo.addEventListener('timeupdate',function(){
    const d=stVideo.duration||0;
    stSeek.value=d?Math.round(stVideo.currentTime/d*1000):0;
    stTime.textContent=fmtTime(stVideo.currentTime)+' / '+fmtTime(d);
    highlightSubs(stVideo.currentTime);
  });
  stSeek.addEventListener('input',function(){
    const d=stVideo.duration||0;
    if(d)stVideo.currentTime=stSeek.value/1000*d;
  });

  /* ---------- 字幕贴纸渲染 ---------- */
  function positionSticker(el,s){
    el.style.fontSize=style.fontSize+'px';
    el.style.fontFamily=FONT_MAP[style.font]||FONT_MAP.hei;
    el.style.color=style.color;
    el.className='sub-sticker bg-'+style.bg;
    el.style.left=(s.x!=null?s.x:50)+'%';
    el.style.top=(s.y!=null?s.y:baseY())+'%';
    el.style.transform='translate(-50%,-50%)';
  }
  function renderSubtitles(){
    stSublayer.innerHTML='';
    subs.forEach(function(s){
      const el=document.createElement('div');
      el.textContent=s.text;el.dataset.id=s.id;
      positionSticker(el,s);
      bindStickerDrag(el,s);
      stSublayer.appendChild(el);
    });
    stEmpty.style.display=subs.length?'none':'flex';
  }
  function refreshAllStickers(){
    $$('.sub-sticker',stSublayer).forEach(function(el){
      const s=subs.find(x=>x.id===el.dataset.id);
      if(s)positionSticker(el,s);
    });
  }
  function highlightSubs(t){
    $$('.sub-sticker',stSublayer).forEach(function(el){
      const s=subs.find(x=>x.id===el.dataset.id);
      if(!s)return;
      const on=t>=s.start-0.05&&t<=s.end+0.25;
      el.style.opacity=on?'1':'0.3';
    });
  }

  /* ---------- 拖动 / 长按 ---------- */
  function bindStickerDrag(el,s){
    let drag=null,hold=null,moved=false;
    el.addEventListener('pointerdown',function(e){
      if(e.pointerType==='mouse'&&e.button!==0)return;
      moved=false;
      drag={sx:e.clientX,sy:e.clientY,ox:s.x!=null?s.x:50,oy:s.y!=null?s.y:baseY()};
      try{el.setPointerCapture(e.pointerId);}catch(_){}
      el.classList.add('dragging');
      hold=setTimeout(function(){if(!moved)openStylePanel();},550);
    });
    el.addEventListener('pointermove',function(e){
      if(!drag)return;
      const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
      if(Math.abs(dx)>5||Math.abs(dy)>5){moved=true;clearTimeout(hold);}
      if(moved){
        const rect=stStage.getBoundingClientRect();
        s.x=Math.max(10,Math.min(90,drag.ox+dx/rect.width*100));
        s.y=Math.max(4,Math.min(96,drag.oy+dy/rect.height*100));
        el.style.left=s.x+'%';el.style.top=s.y+'%';
      }
    });
    const up=function(){clearTimeout(hold);drag=null;el.classList.remove('dragging');};
    el.addEventListener('pointerup',up);
    el.addEventListener('pointercancel',up);
  }

  /* ---------- 全局样式面板 ---------- */
  function openStylePanel(){stStyle.classList.remove('hidden');}
  $('#stStyleClose').onclick=function(){stStyle.classList.add('hidden');};
  $('#stFontSize').addEventListener('input',function(e){
    style.fontSize=+e.target.value;$('#stFontSizeVal').textContent=e.target.value;refreshAllStickers();
  });
  [['#stFontFamily','font'],['#stTextColor','color']].forEach(function(pair){
    $$(pair[0]+' button').forEach(function(b){
      b.onclick=function(){
        $$(pair[0]+' button').forEach(function(x){x.classList.remove('on');});
        b.classList.add('on');
        style[pair[1]]=b.dataset.font||b.dataset.color;
        refreshAllStickers();
      };
    });
  });
  [['#stBgMode','bg'],['#stAlign','align']].forEach(function(pair){
    $$(pair[0]+' button').forEach(function(b){
      b.onclick=function(){
        $$(pair[0]+' button').forEach(function(x){x.classList.remove('on');});
        b.classList.add('on');
        style[pair[1]]=b.dataset.bg||b.dataset.align;
        if(pair[1]==='align')subs.forEach(function(s){s.y=null;});
        refreshAllStickers();
      };
    });
  });

  /* ---------- 音轨抽取：decodeAudioData → 16kHz mono ---------- */
  async function extractAudio16k(file,onProgress){
    onProgress&&onProgress('正在读取视频声音…');
    const buf=await file.arrayBuffer();
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw new Error('当前浏览器不支持音频解码');
    const ctx=new AC();
    let audio;
    try{
      audio=await ctx.decodeAudioData(buf);
    }catch(e){
      try{ctx.close();}catch(_){}
      throw new Error('无法提取该视频的声音（格式不受支持），请换 MP4 / M4A 视频重试');
    }
    onProgress&&onProgress('正在统一采样率…');
    const target=16000,ratio=audio.sampleRate/target;
    const ch=audio.getChannelData(0);
    const out=new Float32Array(Math.floor(ch.length/ratio));
    for(let i=0;i<out.length;i++)out[i]=ch[Math.min(Math.floor(i*ratio),ch.length-1)];
    try{ctx.close();}catch(_){}
    return out;
  }

  /* ---------- 语音识别：动态加载 transformers.js + Whisper tiny ---------- */
  const HF_MODEL='Xenova/whisper-tiny'; // 多语言，中英文都支持
  const VER='3.7.5';
  const CDN='https://cdn.jsdelivr.net/npm/@huggingface/transformers@'+VER;
  async function getTranscriber(onProgress){
    if(transcriber)return transcriber;
    onProgress&&onProgress('正在加载语音模型（首次约 40MB）…');
    const mod=await import(/* webpackIgnore: true */ CDN);
    try{
      mod.env.allowLocalModels=false;
      mod.env.backends.onnx.wasm.wasmPaths=CDN+'/dist/';
    }catch(_){}
    transcriber=await mod.pipeline('automatic-speech-recognition',HF_MODEL,{
      dtype:'q8',
      progress_callback:function(p){
        if(p&&p.status==='progress'&&typeof p.progress==='number'){
          onProgress&&onProgress('下载模型 '+Math.round(p.progress)+'%');
        }else if(p&&p.status==='done'){
          onProgress&&onProgress('模型就绪，开始识别…');
        }
      }
    });
    return transcriber;
  }

  /* ---------- 智能断句：词级时间戳 → 短句 ---------- */
  function splitSentences(words){
    if(!words||!words.length)return [];
    const MAX_CHARS=18,MAX_GAP=0.9;
    const END_RE=/[，。！？、；：,.!?;:]$/;
    const out=[];
    let cur='',cs=words[0].timestamp[0],ce=cs,prevEnd=cs;
    for(let i=0;i<words.length;i++){
      const w=words[i];
      let t=(w.text||'').trim();
      // 清洗 Whisper 语言标记（如 <|zh|> <|en|> <|no_speech|>）
      t=t.replace(/<\|[^|]*\|>/g,'').trim();
      if(!t)continue;
      const ts=w.timestamp||[prevEnd,prevEnd],s=ts[0],e=ts[1];
      const gap=s-prevEnd;
      const exceed=(cur+t).length>MAX_CHARS;
      if(cur&&(gap>MAX_GAP||exceed||END_RE.test(cur.trim()))){
        out.push({text:cur.trim(),start:cs,end:ce});
        cur='';cs=s;
      }
      // 词间空格：当前词以字母/数字开头，且已有内容以字母/数字结尾时补空格
      if(cur&&/^[a-zA-Z0-9]/.test(t)&&/[a-zA-Z0-9]$/.test(cur))cur+=' ';
      else if(cur&&/[\u4e00-\u9fa5]$/.test(cur)&&/^[a-zA-Z0-9]/.test(t))cur+=' ';
      cur+=t;ce=e;prevEnd=e;
    }
    if(cur.trim())out.push({text:cur.trim(),start:cs,end:ce});
    return out;
  }

  /* ---------- 执行识别 ---------- */
  stRecog.onclick=async function(){
    if(recognizing)return;
    if(!currentFile){showToast('请先从相册选一段视频');return;}
    recognizing=true;stRecog.disabled=true;
    stLoading.classList.remove('hidden');
    stLoadSub.textContent='语音在本机识别，不上传视频';
    try{
      const audio=await extractAudio16k(currentFile,function(m){stLoadText.textContent=m;});
      const trans=await getTranscriber(function(m){stLoadText.textContent=m;});
      stLoadText.textContent='正在识别语音并断句…';
      const result=await trans(audio,{return_timestamps:'word',chunk_length_s:30,stride_length_s:5});
      const words=(result.chunks||[]).filter(c=>c.timestamp&&c.text&&c.text.trim());
      let sentences;
      if(words.length)sentences=splitSentences(words);
      else if(result.text&&result.text.trim()){
        sentences=result.text.split(/(?<=[。！？.!?，,])/).map(t=>t.trim()).filter(Boolean)
          .map(function(t,i){return {text:t,start:i*3,end:(i+1)*3};});
      }
      if(!sentences||!sentences.length)throw new Error('没有识别到语音内容');
      subs=sentences.map(function(s,i){return {id:'s'+Date.now()+'_'+i,text:s.text,start:s.start,end:s.end,x:null,y:null};});
      renderSubtitles();
      stLoading.classList.add('hidden');
      showToast('识别完成，共 '+subs.length+' 条字幕');
    }catch(e){
      stLoading.classList.add('hidden');
      console.warn('识别失败',e);
      showToast('识别失败：'+(e&&e.message?e.message:'请检查网络后重试'),4500);
    }finally{
      recognizing=false;stRecog.disabled=false;
    }
  };

  /* ---------- 复制 / 填入提词器 ---------- */
  function allText(){return subs.map(s=>s.text).join('\n');}
  async function copyText(text){
    try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true;}}catch(e){}
    try{
      const ta=document.createElement('textarea');ta.value=text;
      ta.style.cssText='position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);ta.select();
      const ok=document.execCommand('copy');ta.remove();return ok;
    }catch(e){return false;}
  }
  stCopy.onclick=async function(){
    if(!subs.length){showToast('还没有字幕');return;}
    showToast((await copyText(allText()))?'已复制全部字幕到剪贴板':'复制失败，请手动选择');
  };
  stFill.onclick=async function(){
    if(!subs.length){showToast('还没有字幕');return;}
    const ta=$('#scriptInput');
    if(ta){ta.value=allText();ta.dispatchEvent(new Event('input'));}
    await copyText(allText());
    studio.classList.add('hidden');
    const tabEdit=$('#tabEdit');
    if(tabEdit)tabEdit.click();
    showToast('字幕已填入提词器，并已复制');
  };

})();
