(function(){
  'use strict';

  /* ---------- DOM ---------- */
  const $ = (s)=>document.querySelector(s);
  const tabEdit=$('#tabEdit'), tabRun=$('#tabRun');
  const pageEdit=$('#pageEdit'), pageRun=$('#pageRun');
  const scriptInput=$('#scriptInput');
  const view=$('#view'), scrollInner=$('#scrollInner'), emptyTip=$('#emptyTip');
  const speedEl=$('#speed'), speedVal=$('#speedVal');
  const fontSizeEl=$('#fontSize'), fontSizeVal=$('#fontSizeVal');
  const swTraditional=$('#swTraditional'), swEnglish=$('#swEnglish'), swMirror=$('#swMirror');
  const btnPlay=$('#btnPlay'), btnReset=$('#btnReset'), btnRecord=$('#btnRecord');
  const sheetMask=$('#sheetMask'), sheet=$('#sheet');
  const videoInput=$('#videoInput'), toastEl=$('#toast');

  /* ---------- 字体 ---------- */
  const CN_FONTS={
    hei:'"PingFang SC","Heiti SC","Microsoft YaHei",sans-serif',
    kai:'"Kaiti SC","STKaiti",KaiTi,"楷体",serif',
    song:'"Songti SC",STSong,SimSun,"宋体",serif'
  };
  const state={
    tab:'edit', cnFont:'hei', enFont:'Arial',
    speed:20, fontSize:25, traditional:false, english:false, mirror:false,
    running:false, finished:false, offset:0, lastTime:0, contentH:0, raf:0,
    // 导出设置
    preset:'universal', format:'mp4', resolution:'720p',
    // 拍摄设置
    beauty:45, beautyOn:true, beautyPreset:'natural', facing:'user'
  };

  /* 美颜预设：系数与强度 v 相乘得到最终滤镜；off 为关闭 */
  const BEAUTY_PRESETS={
    natural:{name:'自然',bright:0.12,contrast:-0.06,sat:0.10,blur:0.4},
    fair:{name:'白皙',bright:0.24,contrast:-0.04,sat:0.06,blur:0.5},
    soft:{name:'柔雾',bright:0.10,contrast:-0.15,sat:0.08,blur:0.9},
    vivid:{name:'红润',bright:0.13,contrast:-0.03,sat:0.30,blur:0.35},
    off:{name:'关闭',off:true}
  };

  /* ---------- 设置持久化 ---------- */
  try{
    const saved=JSON.parse(localStorage.getItem('zimeiti_settings')||'{}');
    ['preset','format','resolution','beauty','beautyOn','beautyPreset','facing'].forEach(k=>{
      if(saved[k]!==undefined)state[k]=saved[k];
    });
    if(!BEAUTY_PRESETS[state.beautyPreset])state.beautyPreset='natural';
  }catch(e){}
  function persistSettings(){
    try{
      localStorage.setItem('zimeiti_settings',JSON.stringify({
        preset:state.preset,format:state.format,resolution:state.resolution,
        beauty:state.beauty,beautyOn:state.beautyOn,beautyPreset:state.beautyPreset,facing:state.facing
      }));
    }catch(e){}
  }

  /* ---------- 繁简转换 ---------- */
  let toTraditional=null;
  try{
    if(window.OpenCC && OpenCC.Converter){ toTraditional=OpenCC.Converter({from:'cn',to:'tw'}); }
  }catch(e){ console.warn('OpenCC 初始化失败',e); }

  function displayText(){
    let raw=scriptInput.value||'';
    if(!state.english && state.traditional && toTraditional){
      try{ raw=toTraditional(raw); }catch(e){}
    }
    return raw;
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg,ms=2200){
    toastEl.textContent=msg;toastEl.classList.add('show');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),ms);
  }

  /* ---------- Tab ---------- */
  function switchTab(tab){
    state.tab=tab;
    tabEdit.classList.toggle('active',tab==='edit');
    tabRun.classList.toggle('active',tab==='run');
    pageEdit.classList.toggle('hidden',tab!=='edit');
    pageRun.classList.toggle('hidden',tab!=='run');
    if(tab==='run'){ refreshDisplay(); }
    else{ stop(); }
  }
  tabEdit.addEventListener('click',()=>switchTab('edit'));
  tabRun.addEventListener('click',()=>switchTab('run'));

  /* ---------- 显示 / 测量 ---------- */
  function applyFont(){
    let family;
    if(state.english){ family=`"${state.enFont}",Arial,sans-serif`; }
    else{ family=CN_FONTS[state.cnFont]; }
    scrollInner.style.fontFamily=family;
    scrollInner.style.fontSize=state.fontSize+'px';
    const hasText=(scriptInput.value||'').trim().length>0;
    emptyTip.style.display=hasText?'none':'block';
    view.classList.toggle('idle',!hasText && !state.running);
  }
  function refreshDisplay(reset){
    scrollInner.textContent=displayText();
    applyFont();
    measure();
    if(reset){ state.offset=0; applyTransform(); }
    else{ state.offset=Math.min(state.offset,Math.max(0,state.contentH)); applyTransform(); }
  }
  function measure(){ state.contentH=scrollInner.scrollHeight; }
  function applyTransform(){
    const mirror=state.mirror?' scaleX(-1)':'';
    scrollInner.style.transform=`translateY(${-state.offset}px)${mirror}`;
  }

  /* ---------- 滚动引擎 ---------- */
  function tick(t){
    if(!state.running)return;
    const dt=t-state.lastTime;state.lastTime=t;
    state.offset+=state.speed*dt/1000;
    if(state.offset>=state.contentH){
      state.offset=state.contentH;applyTransform();stop(true);return;
    }
    applyTransform();
    state.raf=requestAnimationFrame(tick);
  }
  function start(){
    if(!(scriptInput.value||'').trim()){ toast('请先到「编辑台词」输入内容');switchTab('edit');return; }
    if(state.tab!=='run')switchTab('run');
    if(state.finished||state.offset>=state.contentH){state.offset=0;applyTransform();}
    measure();
    state.running=true;state.finished=false;state.lastTime=performance.now();
    view.classList.remove('idle');view.classList.add('running');
    btnPlay.textContent='暂停';
    state.raf=requestAnimationFrame(tick);
  }
  function stop(finished){
    state.running=false;
    if(state.raf)cancelAnimationFrame(state.raf);
    view.classList.remove('running');
    if(!(scriptInput.value||'').trim())view.classList.add('idle');
    btnPlay.textContent=finished?'重新播放':'开始';
    if(finished)state.finished=true;
  }
  function reset(){
    stop();state.offset=0;state.finished=false;applyTransform();
    btnPlay.textContent='开始';refreshDisplay(true);
  }
  btnPlay.addEventListener('click',()=>state.running?stop():start());
  btnReset.addEventListener('click',reset);

  /* ---------- 控件联动 ---------- */
  speedEl.addEventListener('input',()=>{state.speed=+speedEl.value;speedVal.textContent=speedEl.value;});
  fontSizeEl.addEventListener('input',()=>{
    state.fontSize=+fontSizeEl.value;fontSizeVal.textContent=fontSizeEl.value;
    scrollInner.style.fontSize=state.fontSize+'px';measure();
  });
  scriptInput.addEventListener('input',()=>{ refreshDisplay(true); });

  document.querySelectorAll('#cnFonts button').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('#cnFonts button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on');state.cnFont=b.dataset.font;applyFont();measure();
  }));
  document.querySelectorAll('#enFonts button').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('#enFonts button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on');state.enFont=b.dataset.font;applyFont();measure();
  }));
  function bindSwitch(el,key,after){
    el.addEventListener('click',()=>{state[key]=!state[key];el.classList.toggle('on',state[key]);if(after)after();});
  }
  bindSwitch(swTraditional,'traditional',()=>refreshDisplay(false));
  bindSwitch(swEnglish,'english',()=>refreshDisplay(false));
  bindSwitch(swMirror,'mirror',applyTransform);

  /* ---------- 导出设置联动 ---------- */
  const PRESETS={
    universal:{format:'mp4',resolution:'720p'},
    hq:{format:'mp4',resolution:'1080p'},
    lite:{format:'webm',resolution:'480p'}
  };
  function syncExportUI(){
    document.querySelectorAll('#presetGrid .preset').forEach(b=>b.classList.toggle('on',b.dataset.preset===state.preset));
    document.querySelectorAll('#formatSeg button').forEach(b=>b.classList.toggle('on',b.dataset.format===state.format));
    document.querySelectorAll('#resSeg button').forEach(b=>b.classList.toggle('on',b.dataset.res===state.resolution));
  }
  function clearPreset(){ state.preset='custom'; }
  document.querySelectorAll('#presetGrid .preset').forEach(b=>b.addEventListener('click',()=>{
    const p=PRESETS[b.dataset.preset];if(!p)return;
    state.preset=b.dataset.preset;state.format=p.format;state.resolution=p.resolution;
    syncExportUI();persistSettings();toast('已选成品方案：'+b.querySelector('b').textContent);
  }));
  document.querySelectorAll('#formatSeg button').forEach(b=>b.addEventListener('click',()=>{
    state.format=b.dataset.format;clearPreset();syncExportUI();persistSettings();
  }));
  document.querySelectorAll('#resSeg button').forEach(b=>b.addEventListener('click',()=>{
    state.resolution=b.dataset.res;clearPreset();syncExportUI();persistSettings();
  }));

  /* 空格键开始/暂停 */
  document.addEventListener('keydown',(e)=>{
    if(e.code==='Space' && e.target!==scriptInput && state.tab==='run' && !isSheetOpen()){
      e.preventDefault();state.running?stop():start();
    }
  });

  /* ================= 录制模块 ================= */
  const isIOS=()=>/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const isSheetOpen=()=>sheetMask.classList.contains('show');
  function openSheet(html){sheet.innerHTML=html;sheetMask.classList.add('show');}
  function closeSheet(){sheetMask.classList.remove('show');}
  sheetMask.addEventListener('click',(e)=>{if(e.target===sheetMask)closeSheet();});

  function choosePanel(){
    openSheet(`
      <h3>选择录制方式</h3>
      <div class="opt" id="optCapture">
        <div class="ic">${iconTele()}</div>
        <div class="tx"><b>提词拍摄</b><span>右上角小窗看自己，左边大字提词，右下录制</span></div>
      </div>
      <div class="opt" id="optAudio">
        <div class="ic">${iconMic()}</div>
        <div class="tx"><b>录音</b><span>录制声音，可保存到文件</span></div>
      </div>
      <div class="opt" id="optVideo">
        <div class="ic">${iconCam()}</div>
        <div class="tx"><b>系统相机录像</b><span>调用系统自带相机，高清画质</span></div>
      </div>
      <button class="close" id="sheetClose">取消</button>
    `);
    sheet.querySelector('#optCapture').onclick=openCapture;
    sheet.querySelector('#optAudio').onclick=startAudio;
    sheet.querySelector('#optVideo').onclick=startVideo;
    sheet.querySelector('#sheetClose').onclick=closeSheet;
  }
  btnRecord.addEventListener('click',choosePanel);

  function iconMic(){return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>';}
  function iconCam(){return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/></svg>';}
  function iconTele(){return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M6 7h9M6 11h12M6 15h7"/><circle cx="19" cy="19" r="3" fill="#FF3B46" stroke="none"/></svg>';}

  /* ---- 录像：系统相机 ---- */
  function startVideo(){
    closeSheet();
    videoInput.value='';
    videoInput.click();
    toast('正在打开系统相机，请录制视频');
  }
  videoInput.addEventListener('change',()=>{
    const file=videoInput.files&&videoInput.files[0];
    if(!file)return;
    showResult(file,'video');
  });

  /* ---- 提词拍摄：右上小窗 + 左侧大字提词 + 居中录制 ---- */
  const captureUI=$('#captureUI'), capVideo=$('#capVideo'), capScroll=$('#capScroll'), capPrompt=$('#capPrompt');
  const capRec=$('#capRec'), capTimer=$('#capTimer'), capResult=$('#capResult'), capPreview=$('#capPreview');
  let camStream=null, capRecordStream=null, capRecorder=null, capChunks=[], capTimerId=null, capSeconds=0;
  let capRaf=0, capOffset=0, capLastTime=0, capScrolling=false, capFile=null, capPreviewUrl=null;
  let beautyRaf=0, drawVideo=null;

  /* 分辨率映射：short 边用于约束，长边按比例 */
  const RES_MAP={
    '480p':{w:640,h:480},
    '720p':{w:1280,h:720},
    '1080p':{w:1920,h:1080}
  };
  function videoConstraints(){
    const r=RES_MAP[state.resolution]||RES_MAP['720p'];
    return {
      facingMode:state.facing,
      width:{ideal:r.w},height:{ideal:r.h}
    };
  }
  /* 美颜滤镜：预设(系数) × 强度(v) → CSS filter 字符串（会画进画布，录制成片带效果） */
  function beautyFilter(){
    const p=BEAUTY_PRESETS[state.beautyPreset]||BEAUTY_PRESETS.natural;
    if(!state.beautyOn || p.off || state.beauty<=0)return 'none';
    const v=state.beauty/100;
    const bright=1+p.bright*v;
    const contrast=1+p.contrast*v;
    const sat=1+p.sat*v;
    const blur=(p.blur*v).toFixed(2);
    return `brightness(${bright.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${sat.toFixed(2)}) blur(${blur}px)`;
  }

  function applyCapTransform(){ capScroll.style.transform=`translateY(${-capOffset}px)`; }
  function renderCapScroll(reset){
    capScroll.textContent=displayText();
    capScroll.style.fontFamily=state.english?(`"${state.enFont}",Arial,sans-serif`):CN_FONTS[state.cnFont];
    capScroll.style.fontSize=state.fontSize+'px';
    if(reset!==false){capOffset=0;}
    capOffset=Math.min(capOffset,Math.max(0,capScroll.scrollHeight));
    applyCapTransform();
  }
  function capTick(t){
    if(!capScrolling)return;
    const dt=t-capLastTime;capLastTime=t;
    capOffset+=state.speed*dt/1000;
    const h=capScroll.scrollHeight;
    if(capOffset>=h){capOffset=h;applyCapTransform();capScrolling=false;return;}
    applyCapTransform();capRaf=requestAnimationFrame(capTick);
  }
  function startCapScroll(){
    cancelAnimationFrame(capRaf);
    capScrolling=true;capLastTime=performance.now();capRaf=requestAnimationFrame(capTick);
  }
  function pauseCapScroll(){ capScrolling=false;cancelAnimationFrame(capRaf); }
  function toggleCapScroll(){
    if(capScrolling){pauseCapScroll();toast('提词已暂停');}
    else{
      // 若之前已滚到底，则从头开始
      if(capOffset>=capScroll.scrollHeight-1){capOffset=0;applyCapTransform();}
      startCapScroll();toast('提词继续');
    }
  }
  function updateCapTime(){
    capTimer.textContent=String(Math.floor(capSeconds/60)).padStart(2,'0')+':'+String(capSeconds%60).padStart(2,'0');
  }
  /* 逐级降级获取拍摄媒体流：安卓机型差异大，高级音频约束/麦克风被占用/权限未授权
     都会让 getUserMedia 整体失败。这里从严格到宽松依次尝试，尽力拿到最好的流。 */
  function getCaptureStream(){
    const attempts=[
      ()=>navigator.mediaDevices.getUserMedia({video:videoConstraints(),audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}),
      ()=>navigator.mediaDevices.getUserMedia({video:videoConstraints(),audio:true}),
      ()=>navigator.mediaDevices.getUserMedia({video:true,audio:true}),
      ()=>navigator.mediaDevices.getUserMedia({video:true}),
      ()=>navigator.mediaDevices.getUserMedia({audio:true})
    ];
    let i=0;
    function next(){
      if(i>=attempts.length)return Promise.reject(new Error('all media attempts failed'));
      let p;
      try{ p=attempts[i++](); }catch(e){ return next(); }
      return p.catch(()=>next());
    }
    return next();
  }
  /* 只负责显示拍摄界面并初始化提词，与摄像头权限解耦 */
  function showCaptureUI(hint){
    captureUI.classList.remove('hidden');
    capResult.classList.add('hidden');
    capRec.classList.remove('recording');capRec.textContent='';
    capTimer.classList.add('hidden');
    $('#capHint').textContent=hint||'台词已就绪，点中间按钮开始录制';
    pauseCapScroll();renderCapScroll(true);   // 进入时台词静止在开头，不自动跑
    updateBeautyBtn();
    updateFacingUI();
  }
  function openCapture(){
    closeSheet();stop();
    // ★ 先显示界面：即使摄像头/麦克风申请失败，安卓用户也能进到拍摄页当提词器用
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){
      showCaptureUI('当前浏览器不支持拍摄，但仍可当提词器用；录像请用「系统相机录像」');
      return;
    }
    showCaptureUI('正在开启摄像头/麦克风…');
    getCaptureStream().then((stream)=>{
      camStream=stream;
      // ===== 音画同源直录：视频与音频共用同一个 getUserMedia 流，天然同步 =====
      capRecordStream=stream;
      capVideo.srcObject=stream;
      // 美颜以 CSS filter 实时作用于预览画面：拖动滑块/切预设立刻看到脸部变化，
      // 且不参与录制管线，不引入任何延迟。
      applyPreviewBeauty();
      $('#capHint').textContent='台词已就绪，点中间按钮开始录制';
      capVideo.play().catch(()=>{});
      updateBeautyBtn();
      updateFacingUI();
    }).catch(()=>{
      $('#capHint').textContent='未能开启摄像头/麦克风，可继续当提词器用；点录制键重试';
      toast('摄像头/麦克风未开启，点录制键可重试');
    });
  }
  function closeCapture(){
    cancelAnimationFrame(capRaf);capScrolling=false;
    cancelAnimationFrame(beautyRaf);
    if(drawVideo){drawVideo.srcObject=null;drawVideo=null;}
    if(capRecorder&&capRecorder.state!=='inactive'){try{capRecorder.stop();}catch(e){}}
    if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null;}
    capVideo.srcObject=null;
    if(capTimerId)clearInterval(capTimerId);
    if(capPreviewUrl){URL.revokeObjectURL(capPreviewUrl);capPreviewUrl=null;}
    captureUI.classList.add('hidden');
  }
  $('#capBack').onclick=closeCapture;
  $('#capExit').onclick=closeCapture;
  capRec.onclick=function(){
    if(capRecorder&&capRecorder.state==='recording'){capRecorder.stop();return;}
    if(!camStream){
      // 安卓上若此前未拿到权限/流，点录制时主动重试；成功后递归进入下面的录制流程
      showCaptureUI('正在重新开启摄像头/麦克风…');
      getCaptureStream().then((stream)=>{
        camStream=stream;capRecordStream=stream;capVideo.srcObject=stream;
        applyPreviewBeauty();capVideo.play().catch(()=>{});
        capRec.onclick();
      }).catch(()=>toast('仍无法开启摄像头/麦克风，请检查权限后重试'));
      return;
    }
    capChunks=[];
    const recStream=capRecordStream||camStream;
    let mime='';
    const MP4=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1,mp4a','video/mp4'];
    const WEBM=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
    // iOS 强制 MP4（H.264/AAC）——WebM 存不进照片 App，这是存相册失败的主因之一
    // 安卓尊重用户选择。auto 时 iOS=mp4 / 安卓=webm
    let cand;
    if(isIOS()) cand=[...MP4,...WEBM];
    else if(state.format==='mp4') cand=[...MP4,...WEBM];
    else if(state.format==='webm') cand=[...WEBM,...MP4];
    else cand=[...WEBM,...MP4];
    for(const m of cand){if(MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)){mime=m;break;}}
    const BITRATE={'480p':1200000,'720p':2500000,'1080p':4500000}[state.resolution]||2500000;
    try{
      capRecorder=mime
        ? new MediaRecorder(recStream,{mimeType:mime,videoBitsPerSecond:BITRATE,audioBitsPerSecond:128000})
        : new MediaRecorder(recStream,{videoBitsPerSecond:BITRATE,audioBitsPerSecond:128000});
    }catch(e){toast('录制启动失败');return;}
    capRecorder.ondataavailable=(e)=>{if(e.data&&e.data.size)capChunks.push(e.data);};
    capRecorder.onerror=(e)=>{toast('录制出错:'+(e.error&&e.error.name||'未知'));};
    capRecorder.onstop=()=>{
      if(capTimerId)clearInterval(capTimerId);
      pauseCapScroll();   // 结束录制时暂停提词滚动
      capTimer.classList.add('hidden');capRec.classList.remove('recording');
      $('#capHint').textContent='录制已结束，点中间按钮可再录';
      const rawType=capRecorder.mimeType||mime||'video/webm';
      // 关键：File/Blob 的 type 必须是不带 codecs 参数的干净主类型，
      // 否则 iOS 系统分享面板把它当未知文件，不显示「存储视频」→ 存不进相册
      const type=rawType.split(';')[0].trim()||'video/mp4';
      const ext=rawType.indexOf('mp4')>=0?'mp4':'webm';
      const blob=new Blob(capChunks,{type});
      capFile=new File([blob],`自媒体提词-${stamp()}.${ext}`,{type,lastModified:Date.now()});
      if(capPreviewUrl)URL.revokeObjectURL(capPreviewUrl);
      capPreviewUrl=URL.createObjectURL(capFile);capPreview.src=capPreviewUrl;
      capResult.classList.remove('hidden');
    };
    capRecorder.start(200);
    capRec.classList.add('recording');
    capTimer.classList.remove('hidden');capSeconds=0;updateCapTime();
    capTimerId=setInterval(()=>{capSeconds++;updateCapTime();},1000);
    renderCapScroll(true);startCapScroll();   // 开始录制时台词从头滚动
    $('#capHint').textContent='录制中 · 轻点提词区可暂停滚动';
  };
  // 提词区手势：按住拖动可把字幕定位到任意位置；轻点则暂停/继续滚动
  let capDrag=null;
  capPrompt.addEventListener('pointerdown',(e)=>{
    if(!$('#capSettings').classList.contains('hidden'))return;
    if(!$('#capResult').classList.contains('hidden'))return;
    capDrag={id:e.pointerId,startY:e.clientY,startOffset:capOffset,wasScrolling:capScrolling,moved:false};
    try{capPrompt.setPointerCapture(e.pointerId);}catch(err){}
  });
  capPrompt.addEventListener('pointermove',(e)=>{
    if(!capDrag||e.pointerId!==capDrag.id)return;
    const dy=e.clientY-capDrag.startY;
    if(Math.abs(dy)>4){
      if(!capDrag.moved)pauseCapScroll();   // 确认为拖动后暂停自动滚动
      capDrag.moved=true;
    }
    if(capDrag.moved){
      const max=Math.max(0,capScroll.scrollHeight);
      capOffset=Math.min(max,Math.max(0,capDrag.startOffset-dy)); // 手指上滑→内容上移
      applyCapTransform();
    }
  });
  capPrompt.addEventListener('pointerup',(e)=>{
    if(!capDrag||e.pointerId!==capDrag.id)return;
    const {moved,wasScrolling}=capDrag;capDrag=null;
    if(!moved){
      // 轻点：暂停/继续切换
      if(wasScrolling){pauseCapScroll();toast('提词已暂停');}
      else{
        if(capOffset>=capScroll.scrollHeight-1){capOffset=0;applyCapTransform();}
        startCapScroll();toast('提词继续');
      }
    }else{
      toast('已定位，轻点字幕继续');
    }
  });
  capPrompt.addEventListener('pointercancel',()=>{capDrag=null;});
  $('#capSave').onclick=function(){
    if(!capFile)return;
    currentFile=capFile;currentType='video';saveMedia();
  };
  $('#capAgain').onclick=function(){
    capPreview.pause();capResult.classList.add('hidden');
    capRec.classList.remove('recording');capTimer.classList.add('hidden');
    pauseCapScroll();renderCapScroll(true);
    $('#capHint').textContent='台词已就绪，点中间按钮开始录制';
  };

  /* ---- 拍摄内设置面板（与主界面共享 state） ---- */
  const capSettings=$('#capSettings'), capSpeed=$('#capSpeed'), capFontSize=$('#capFontSize');
  // 打开设置：把当前 state 同步到面板控件
  function syncCaptureSettingsToUI(){
    capSpeed.value=state.speed;$('#capSpeedVal').textContent=state.speed;
    capFontSize.value=state.fontSize;$('#capFontSizeVal').textContent=state.fontSize;
    document.querySelectorAll('#capCnFonts button').forEach(b=>b.classList.toggle('on',b.dataset.font===state.cnFont));
    document.querySelectorAll('#capEnFonts button').forEach(b=>b.classList.toggle('on',b.dataset.font===state.enFont));
    $('#capTrad').classList.toggle('on',state.traditional);
    $('#capEn').classList.toggle('on',state.english);
    $('#capMirror').classList.toggle('on',state.mirror);
    $('#capBeauty').value=state.beauty;$('#capBeautyVal').textContent=state.beauty;
    syncBeautyPresetUI();
    document.querySelectorAll('#capFacing button').forEach(b=>b.classList.toggle('on',b.dataset.facing===state.facing));
  }
  function syncMainUIFromState(){
    speedEl.value=state.speed;speedVal.textContent=state.speed;
    fontSizeEl.value=state.fontSize;fontSizeVal.textContent=state.fontSize;
    document.querySelectorAll('#cnFonts button').forEach(b=>b.classList.toggle('on',b.dataset.font===state.cnFont));
    document.querySelectorAll('#enFonts button').forEach(b=>b.classList.toggle('on',b.dataset.font===state.enFont));
    swTraditional.classList.toggle('on',state.traditional);
    swEnglish.classList.toggle('on',state.english);
    swMirror.classList.toggle('on',state.mirror);
  }
  $('#capSetBtn').onclick=()=>{syncCaptureSettingsToUI();capSettings.classList.remove('hidden');};
  $('#capSetClose').onclick=()=>capSettings.classList.add('hidden');
  capSpeed.addEventListener('input',()=>{
    state.speed=+capSpeed.value;$('#capSpeedVal').textContent=capSpeed.value;
    speedEl.value=capSpeed.value;speedVal.textContent=capSpeed.value;
  });
  capFontSize.addEventListener('input',()=>{
    state.fontSize=+capFontSize.value;$('#capFontSizeVal').textContent=capFontSize.value;
    fontSizeEl.value=capFontSize.value;fontSizeVal.textContent=capFontSize.value;
    capScroll.style.fontSize=state.fontSize+'px';
  });
  document.querySelectorAll('#capCnFonts button').forEach(b=>b.addEventListener('click',()=>{
    state.cnFont=b.dataset.font;
    document.querySelectorAll('#capCnFonts button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    document.querySelectorAll('#cnFonts button').forEach(x=>x.classList.toggle('on',x.dataset.font===state.cnFont));
    renderCapScroll(false);
  }));
  document.querySelectorAll('#capEnFonts button').forEach(b=>b.addEventListener('click',()=>{
    state.enFont=b.dataset.font;
    document.querySelectorAll('#capEnFonts button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    document.querySelectorAll('#enFonts button').forEach(x=>x.classList.toggle('on',x.dataset.font===state.enFont));
    renderCapScroll(false);
  }));
  [['#capTrad','traditional'],['#capEn','english'],['#capMirror','mirror']].forEach(([sel,key])=>{
    $(sel).addEventListener('click',()=>{
      state[key]=!state[key];$(sel).classList.toggle('on',state[key]);
      syncMainUIFromState();renderCapScroll(false);
    });
  });

  /* ---- 美颜强度 / 预设 / 前后摄 / 快捷按钮 ---- */
  // 美颜实时作用于预览画面（CSS filter，不进录制管线、零延迟）
  function applyPreviewBeauty(){
    capVideo.style.filter=beautyFilter();
  }
  function updateBeautyBtn(){
    const b=$('#capBeautyBtn');
    const p=BEAUTY_PRESETS[state.beautyPreset]||BEAUTY_PRESETS.natural;
    const active=state.beautyOn && state.beauty>0 && !p.off;
    b.classList.toggle('on',active);
    b.classList.toggle('off',!active);
    b.textContent=active?('✨ '+p.name):'✨ 美颜关';
    applyPreviewBeauty();
  }
  function syncBeautyPresetUI(){
    document.querySelectorAll('#capBeautyPreset button').forEach(b=>{
      b.classList.toggle('on',b.dataset.preset===state.beautyPreset);
    });
  }
  function updateFacingUI(){
    document.querySelectorAll('#capFacing button').forEach(b=>b.classList.toggle('on',b.dataset.facing===state.facing));
    // 前置自拍预览镜像（照镜子），后置景物不镜像
    capVideo.classList.toggle('mirror',state.facing==='user');
  }
  const beautyPanel=$('#beautyPanel');
  $('#capBeautyBtn').addEventListener('click',()=>{
    // 打开美颜面板：边拖滑块边看右上角摄像头小窗里的实时变化
    beautyPanel.classList.remove('hidden');
    applyPreviewBeauty();
  });
  $('#beautyPanelClose').addEventListener('click',()=>beautyPanel.classList.add('hidden'));
  $('#capBeauty').addEventListener('input',()=>{
    state.beauty=+$('#capBeauty').value;$('#capBeautyVal').textContent=state.beauty;
    if(state.beauty>0)state.beautyOn=true;
    persistSettings();updateBeautyBtn();
  });
  document.querySelectorAll('#capBeautyPreset button').forEach(b=>b.addEventListener('click',()=>{
    state.beautyPreset=b.dataset.preset;
    // 选具体风格=开启美颜；选"关闭"=停掉美颜（保留强度值方便下次恢复）
    if(state.beautyPreset==='off'){ state.beautyOn=false; }
    else{ state.beautyOn=true; if(state.beauty<=0){state.beauty=45;$('#capBeauty').value=45;$('#capBeautyVal').textContent=45;} }
    syncBeautyPresetUI();persistSettings();updateBeautyBtn();
    toast('已选美颜预设：'+(BEAUTY_PRESETS[state.beautyPreset].name));
  }));
  // 切换前后摄：停掉现有相机流，按新 facing 重新打开
  function switchFacing(facing){
    if(facing===state.facing)return;
    state.facing=facing;persistSettings();updateFacingUI();
    if(!captureUI.classList.contains('hidden')){
      // 拍摄中：若正在录制先停止
      if(capRecorder&&capRecorder.state==='recording'){try{capRecorder.stop();}catch(e){}}
      if(capTimerId)clearInterval(capTimerId);
      cancelAnimationFrame(beautyRaf);
      if(drawVideo){drawVideo.srcObject=null;drawVideo=null;}
      if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null;}
      capVideo.srcObject=null;capResult.classList.add('hidden');
      toast('正在切换摄像头…');
      openCapture();
    }
  }
  document.querySelectorAll('#capFacing button').forEach(b=>b.addEventListener('click',()=>switchFacing(b.dataset.facing)));
  $('#capFlip').addEventListener('click',()=>switchFacing(state.facing==='user'?'environment':'user'));

  /* ---- 录音：MediaRecorder ---- */
  let mediaRecorder=null, audioChunks=[], recTimer=null, recSeconds=0, audioStream=null;
  function startAudio(){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){
      toast('当前环境不支持录音，请用手机浏览器打开');return;
    }
    openSheet(`
      <div class="rec-panel">
        <div class="big-dot"></div>
        <div class="rec-time" id="recTime">00:00</div>
        <div class="rec-tip">正在录音…再次点击停止</div>
        <button class="btn primary" id="stopRec" style="flex:none;width:100%">停止录音</button>
      </div>
    `);
    navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}
    }).then(async (stream)=>{
      audioStream=stream;audioChunks=[];
      // 用 AudioContext 中转并放大音量，避免 iOS 静音会话导致录出来无声
      let recordStream=stream;
      try{
        const AC=window.AudioContext||window.webkitAudioContext;
        if(AC){
          if(!window._zctx)window._zctx=new AC();
          const ctx=window._zctx;
          if(ctx.state==='suspended')await ctx.resume();
          const src=ctx.createMediaStreamSource(stream);
          const gain=ctx.createGain();gain.gain.value=3.0;   // 放大 microphone 音量
          const dest=ctx.createMediaStreamDestination();
          src.connect(gain);gain.connect(dest);
          recordStream=dest.stream;
        }
      }catch(e){console.warn('音频增益处理失败，使用原始流',e);}

      let mime='';
      // iOS Safari 更稳妥：优先 webm/opus，其次 mp4；用 isTypeSupported 精确判断
      const cand=['audio/webm;codecs=opus','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm'];
      for(const m of cand){if(MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)){mime=m;break;}}
      try{
        mediaRecorder=mime?new MediaRecorder(recordStream,{mimeType:mime,audioBitsPerSecond:128000}):new MediaRecorder(recordStream);
      }catch(e){ mediaRecorder=new MediaRecorder(recordStream); }
      mediaRecorder.ondataavailable=(e)=>{if(e.data&&e.data.size)audioChunks.push(e.data);};
      mediaRecorder.onerror=(e)=>{toast('录音出错:'+(e.error&&e.error.name||'未知'));};
      mediaRecorder.onstop=()=>{
        if(audioStream){audioStream.getTracks().forEach(t=>t.stop());audioStream=null;}
        clearInterval(recTimer);
        const type=mediaRecorder.mimeType||mime||'audio/webm';
        const ext=type.indexOf('mp4')>=0?'m4a':'webm';
        const blob=new Blob(audioChunks,{type});
        const file=new File([blob],`自媒体录音-${stamp()}.${ext}`,{type});
        showResult(file,'audio');
      };
      mediaRecorder.start(200);   // 定时切片，避免部分浏览器只在停止时给一次数据导致丢音
      recSeconds=0;updateRecTime();
      recTimer=setInterval(()=>{recSeconds++;updateRecTime();},1000);
      sheet.querySelector('#stopRec').onclick=()=>{
        if(mediaRecorder&&mediaRecorder.state!=='inactive')mediaRecorder.stop();
      };
    }).catch(()=>{closeSheet();toast('未能获取麦克风权限，请在弹窗中允许');});
  }
  function updateRecTime(){
    const el=sheet.querySelector('#recTime');
    if(el)el.textContent=String(Math.floor(recSeconds/60)).padStart(2,'0')+':'+String(recSeconds%60).padStart(2,'0');
  }

  /* ---- 结果面板 ---- */
  let currentFile=null,currentType=null,objectUrl=null;
  function showResult(file,type){
    currentFile=file;currentType=type;
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl=URL.createObjectURL(file);
    const preview=type==='video'
      ? `<video class="media-preview" src="${objectUrl}" controls playsinline></video>`
      : `<audio style="width:100%;margin-bottom:14px" src="${objectUrl}" controls></audio>`;
    const note=isIOS()
      ? (type==='video'
          ? 'iPhone：点「存入相册」后在弹出的面板里点「存储视频」，即保存到照片 App。（苹果规定网页保存必须经过系统面板点一次，无法完全静默写入）'
          : 'iPhone：系统照片 App 不支持保存纯音频，录音会存入「文件」App；点「存入文件」后在面板里选「存储到文件」。')
      : '安卓：点「保存到相册 / 文件」后在分享面板选择图库/文件；或下载到「下载」目录后在相册中查看。';
    const spec=type==='video'?` · ${state.resolution.toUpperCase()} · ${state.format.toUpperCase()}`:'';
    openSheet(`
      <h3>${type==='video'?'录像':'录音'}完成${spec}</h3>
      ${preview}
      <div class="result-actions">
        <button class="btn primary" id="doSave">${isIOS()?(type==='video'?'存入相册':'存入文件'):'保存到相册 / 文件'}</button>
        <button class="btn ghost" id="doAgain">重录</button>
      </div>
      <p class="save-note">${note}</p>
      <button class="close" id="sheetClose">关闭</button>
    `);
    sheet.querySelector('#doSave').onclick=()=>saveMedia();
    sheet.querySelector('#doAgain').onclick=choosePanel;
    sheet.querySelector('#sheetClose').onclick=()=>{closeSheet();};
  }

  function stamp(){
    const d=new Date(),p=(n)=>String(n).padStart(2,'0');
    return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }
  function makeFile(){
    if(currentFile instanceof File && currentFile.name)return currentFile;
    return new File([currentFile],currentFile.name||`自媒体-${stamp()}`,{type:currentFile.type});
  }
  async function saveMedia(){
    if(!currentFile)return;
    const file=makeFile();
    const ios=isIOS();

    // ===== iOS：直接调系统分享面板，一步存入相册 =====
    // 关键：不依赖 canShare（iOS 误判率高，会误落到下载）；
    // 只传 files、不传 title（否则面板会变成纯文本分享，不显示「存储视频」按钮）
    if(ios && navigator.share){
      try{
        await navigator.share({files:[file]});
        toast('已在保存面板，点「存储视频」即存入相册');
        return;
      }catch(e){
        if(e && e.name==='AbortError')return;   // 用户主动取消
        // 其它异常才落到下载兜底
      }
    }

    // ===== 安卓：保持原有逻辑不变 =====
    try{
      if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:'自媒体录制'});
        toast('已调起分享，请选择保存位置');
        return;
      }
    }catch(e){ if(e && e.name==='AbortError'){return;} }
    try{
      const url=URL.createObjectURL(file);
      const a=document.createElement('a');a.href=url;a.download=file.name;
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      toast('已下载，请到「下载/文件」中查看');
    }catch(e){ toast('保存失败，请尝试长按视频另存'); }
  }

  /* 页面卸载清理 */
  window.addEventListener('beforeunload',()=>{
    stop();
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    if(audioStream)audioStream.getTracks().forEach(t=>t.stop());
    if(camStream)camStream.getTracks().forEach(t=>t.stop());
    if(capPreviewUrl)URL.revokeObjectURL(capPreviewUrl);
  });

  /* ---------- 初始化 ---------- */
  // 记住访问凭据：首次用带 sharecode 的链接打开时存本地，便于日后重建会话
  try{
    const sc=new URLSearchParams(location.search).get('sharecode');
    if(sc)localStorage.setItem('zimeiti_sharecode',sc);
  }catch(e){}

  speedEl.value=state.speed;speedVal.textContent=state.speed;
  fontSizeEl.value=state.fontSize;fontSizeVal.textContent=state.fontSize;
  syncExportUI();updateBeautyBtn();syncBeautyPresetUI();updateFacingUI();
  refreshDisplay(true);

  /* ---------- 本地单账号登录 ---------- */
  const USER_KEY='zimeiti_user';
  const loginMask=$('#loginMask'), loginName=$('#loginName'), loginBtn=$('#loginBtn');
  const userNameText=$('#userNameText'), userChip=$('#userChip');
  function readUser(){ try{ return (localStorage.getItem(USER_KEY)||'').trim(); }catch(e){ return ''; } }
  function writeUser(name){ try{ localStorage.setItem(USER_KEY,name); }catch(e){} }
  function applyUser(name){
    userNameText.textContent=name||'未登录';
  }
  function enterApp(name){
    writeUser(name);applyUser(name);loginMask.classList.add('hidden');
    toast('欢迎，'+name);
  }
  // 启动时：已有用户名直接进，不显示登录页
  const savedUser=readUser();
  if(savedUser){ applyUser(savedUser);loginMask.classList.add('hidden'); }
  else{ loginMask.classList.remove('hidden');setTimeout(()=>loginName.focus(),100); }
  function submitLogin(){
    const name=(loginName.value||'').trim();
    if(!name){ toast('请先设置用户名');loginName.focus();return; }
    enterApp(name);
  }
  loginBtn.addEventListener('click',submitLogin);
  loginName.addEventListener('keydown',(e)=>{ if(e.key==='Enter')submitLogin(); });
  // 点击顶栏用户名：修改账号（仍是同一个本地账号，改名字即可）
  userChip.addEventListener('click',()=>{
    const cur=readUser();
    openSheet(`
      <h3>本地账号</h3>
      <p class="save-note" style="margin:0 4px 12px">只在这台设备上记住一个用户名，无需密码。修改后下次打开自动用新名字登录。</p>
      <input class="login-input" id="userEditInput" type="text" maxlength="16" placeholder="输入用户名" value="${String(cur).replace(/[&<>"']/g,'')}">
      <div class="result-actions" style="margin-top:14px">
        <button class="btn primary" id="userSave">保存</button>
        <button class="btn ghost" id="userCancel">取消</button>
      </div>
    `);
    const inp=sheet.querySelector('#userEditInput');
    sheet.querySelector('#userSave').onclick=()=>{
      const name=(inp.value||'').trim();
      if(!name){toast('用户名不能为空');return;}
      writeUser(name);applyUser(name);closeSheet();toast('用户名已更新：'+name);
    };
    sheet.querySelector('#userCancel').onclick=closeSheet;
    setTimeout(()=>inp.focus(),100);
  });

  /* ---------- 版本号（与 sw.js 的 VERSION 保持一致） ---------- */
  const APP_VERSION='v2.9';
  const verEl=$('#appVer');
  if(verEl)verEl.textContent=APP_VERSION;

  /* ---------- 自动更新：发现新版本提示并一键刷新 ---------- */
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').then((reg)=>{
      // 每次打开主动检查更新
      reg.update().catch(()=>{});
      let refreshing=false;
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(refreshing)return;refreshing=true;
        location.reload();
      });
      // 检测已下载等待中的新版本
      function checkUpdate(){
        const w=reg.waiting||reg.installing;
        if(reg.waiting){ showUpdateBar(reg.waiting); }
      }
      checkUpdate();
      reg.addEventListener('updatefound',()=>{
        const nw=reg.installing;
        if(!nw)return;
        nw.addEventListener('statechange',()=>{
          if(nw.state==='installed' && navigator.serviceWorker.controller){ showUpdateBar(nw); }
        });
      });
    }).catch(()=>{});
  }
  function showUpdateBar(worker){
    if(document.getElementById('updateBar'))return;
    const bar=document.createElement('div');
    bar.id='updateBar';
    bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:999;background:#0F6FE8;color:#fff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;font-family:"PingFang SC","Heiti SC",sans-serif;font-size:14px;box-shadow:0 2px 10px rgba(0,0,0,.2)';
    bar.innerHTML='<span>新版本已就绪</span><button style="background:#fff;color:#0F6FE8;padding:6px 16px;border-radius:8px;font-weight:700;font-size:13px">立即更新</button>';
    bar.querySelector('button').onclick=()=>{
      worker.postMessage({type:'SKIP_WAITING'});
      bar.remove();
    };
    document.body.appendChild(bar);
  }
})();
