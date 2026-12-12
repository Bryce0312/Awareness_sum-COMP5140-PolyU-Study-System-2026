/* COMP5140 local study reader. Classic script; all material is bundled in data.js. */
(function () {
  'use strict';
  var D = window.STUDY_DATA;
  var app = document.getElementById('app');
  if (!D) { app.innerHTML = '<div class="boot"><h1>学习资料未能载入</h1><p>请先完整解压 ZIP，并保留 index.html、data.js 与 assets 文件夹的相对位置，然后重新打开 index.html。</p></div>'; return; }
  var cases = Array.isArray(D.cases) ? D.cases : [];
  var qaCases = window.CASE_QA && Array.isArray(window.CASE_QA.cases) ? window.CASE_QA.cases : [];
  var caseGroups = arr(window.CASE_GROUPS);
  var caseGroupConcepts = window.CASE_GROUP_EXPLANATIONS || {};
  var decks = Array.isArray(D.decks) ? D.decks : [];
  var slides = D.slides || {};
  var slideTutoring = window.SLIDE_TUTORING || {};
  var exams = Array.isArray(D.exams) ? D.exams : [];
  var lessons = window.LECTURE_NOTES && Array.isArray(window.LECTURE_NOTES.lessons) ? window.LECTURE_NOTES.lessons : [];
  var KEY = 'awareness-sum-comp5140-public-v1';
  var storageOK = true;
  var state = { version: 1, learned: {}, bookmarks: {}, notes: {}, checks: {}, drafts: {}, last: null, language: 'bi' };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) state = normalizeState(saved); } catch (e) { storageOK = false; }
  var baseline = JSON.parse(JSON.stringify(state));
  var route, menuOpen = false, zoom = 100, toastTimer, noteTimer;
  var caseReaderScroll=0, caseReaderReturnFocus=null;
  var lastRoute = '';
  var searchIndex;
  var icons = {
    book: '<path d="M12 5C8.5 2.5 4 2 1.8 3v16c3-1 6.5-.5 10.2 2 3.7-2.5 7.2-3 10.2-2V3C20 2 15.5 2.5 12 5Z"/><path d="M12 5v16"/>',
    home: '<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8"/>',
    file: '<path d="M5 2h9l5 5v15H5Z"/><path d="M14 2v6h5M8 12h8M8 16h8"/>',
    pen: '<path d="m4 16 12-12 4 4L8 20l-5 1Z"/><path d="m13 7 4 4M14 21h7"/>',
    user: '<circle cx="12" cy="7" r="4"/><path d="M3 22v-3c0-4 4-6 9-6s9 2 9 6v3"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    star: '<path d="m12 2 3 6.4 7 .9-5.2 4.9 1.3 7-6.1-3.4-6.1 3.4 1.3-7L2 9.3l7-.9Z"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    external: '<path d="M14 3h7v7m0-7L10 14M11 4H4v16h16v-7"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/>',
    play: '<path d="m7 3 13 9-13 9Z"/>',
    menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    download: '<path d="M12 2v13m-5-5 5 5 5-5M3 16v6h18v-6"/>'
  };
  function icon(n) { return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (icons[n] || icons.file) + '</svg>'; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (s) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]; }); }
  function fmt(v) { return esc(v).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>'); }
  function arr(v) { return Array.isArray(v) ? v : v == null ? [] : [v]; }
  function paragraphs(v, cls) { return arr(v).filter(Boolean).map(function (p) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + fmt(p) + '</p>'; }).join(''); }
  function normalizeState(s) { var n = {version:1}; ['learned','bookmarks','notes','checks','drafts'].forEach(function(k){ n[k] = s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) ? s[k] : {}; }); n.last=s.last && typeof s.last==='object'?s.last:null; n.language=['zh','en','bi'].indexOf(s.language)>-1?s.language:'bi'; return n; }
  function persist() {
    try {
      /* Source pages open in separate tabs. Merge only this tab's edits so a
         later save cannot erase notes created in another source tab. */
      var latest=normalizeState(JSON.parse(localStorage.getItem(KEY)||'null')||state);
      ['learned','bookmarks','notes','checks','drafts'].forEach(function(group){
        var keys=Object.keys(Object.assign({},baseline[group],state[group]));
        keys.forEach(function(k){if(JSON.stringify(state[group][k])!==JSON.stringify(baseline[group][k])){if(Object.prototype.hasOwnProperty.call(state[group],k))latest[group][k]=state[group][k];else delete latest[group][k];}});
      });
      ['last','language'].forEach(function(k){if(JSON.stringify(state[k])!==JSON.stringify(baseline[k]))latest[k]=state[k];});
      state=latest; localStorage.setItem(KEY,JSON.stringify(state));baseline=JSON.parse(JSON.stringify(state));return true;
    } catch(e){storageOK=false;return false;}
  }
  function toast(text) { var el=document.getElementById('toast'); el.textContent=text; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.classList.remove('visible');},2600); }
  function parseRoute() { var h=location.hash.slice(1)||'/home', q=h.indexOf('?'), path=q<0?h:h.slice(0,q), query=new URLSearchParams(q<0?'':h.slice(q+1)); return { path:path, parts:path.split('/').filter(Boolean), query:query }; }
  function caseBy(n) { return cases.find(function(c){return +c.case===+n;}); }
  function deckBy(id) { return decks.find(function(d){return d.id===id;}); }
  function topicBy(c,id) { return arr(c&&c.topics).find(function(t){return t.id===id;}); }
  function topicKey(c,t) { return 'topic:'+c.case+':'+t.id; }
  function caseTitle(c) { return c.title_zh || c.title || '案例 '+c.case; }
  function topicTitle(t) { return t.title_zh||t.title_en||t.id; }
  function supplementCase() { return {case:'supplement',title_zh:'补充概念',topics:arr(D.supplements)}; }
  function topicURL(c,t) { return c.case==='supplement'?'#/supplement/'+encodeURIComponent(t.id):'#/case/'+c.case+'?topic='+encodeURIComponent(t.id); }
  function allTopics() { var all=[]; cases.concat([supplementCase()]).forEach(function(c){arr(c.topics).forEach(function(t){all.push({c:c,t:t,key:topicKey(c,t)});});}); return all; }
  function sourceDeck(s) { if(s.deck)return s.deck; var f=s.file||''; var d=decks.find(function(x){return x.file===f;}); if(d)return d.id; var m=f.match(/W(\d+)/i); if(m)return 'w'+m[1]; if(/case/i.test(f))return 'cases'; if(/teacher|老师|教师|总结/i.test(f))return 'teacher'; return ''; }
  function slideURL(deck,page,c,t) { if(!c&&route&&route.parts[0]==='slide'&&route.query.get('lesson'))return '#/slide/'+encodeURIComponent(deck)+'/'+page+'?lesson='+encodeURIComponent(route.query.get('lesson'))+(route.query.get('section')?'&section='+encodeURIComponent(route.query.get('section')):''); return '#/slide/'+encodeURIComponent(deck)+'/'+page+(c==='supplement'?'?supplement='+encodeURIComponent(t):c?'?case='+c+(t?(/^Q\d+$/.test(t)?'&question=':'&topic=')+encodeURIComponent(t):''):''); }
  function sourceLink(deck,page,c,t,label) { return '<a class="source-link" href="'+esc(slideURL(deck,page,c,t))+'" target="_blank" rel="noopener" aria-label="'+esc((label||deck)+' 第'+page+'页，在新标签页打开')+'">'+esc(label||deck.toUpperCase())+' · 第'+page+'页 '+icon('external')+'</a>'; }
  function countLearned(c) { return arr(c.topics).filter(function(t){return state.learned[topicKey(c,t)];}).length; }
  function navLink(href,title,ic,active) { return '<a class="nav-link'+(active?' active':'')+'" href="'+href+'"'+(active?' aria-current="page"':'')+'>'+icon(ic)+'<span>'+title+'</span></a>'; }
  function shell(content) {
    var kind=route.parts[0]||'home', current=route.parts[1], library=kind==='library'||kind==='slide', lecture=kind==='lesson'||kind==='lessons'||kind==='exam-plan', grouped=kind==='case-groups';
    var nav = navLink('#/case-qa/1','核心问答','book',kind==='case-qa')+
      navLink(caseGroupURL(),'Case 五类复习','file',grouped)+
      navLink('#/home','课程复习','home',kind==='home'||kind==='case'||kind==='supplement')+
      navLink('#/exam-plan','考前路线','check',kind==='exam-plan')+
      navLink('#/lessons','连续讲义','book',kind==='lesson'||kind==='lessons')+
      navLink('#/library','课程资料','file',library)+
      navLink('#/practice','练习','pen',kind==='practice'||kind==='exam')+
      navLink('#/review','我的复习','user',kind==='review');
    var rail = lecture ? '<div class="rail-title">按课阅读</div><a class="case-link'+(current==='compare'?' active':'')+'" href="'+comparisonURL()+'">Case 对比汇总</a>'+lessons.map(function(l){return '<a class="case-link'+(kind==='lesson'&&current===l.id?' active':'')+'" href="'+lessonURL(l)+'">'+esc(l.title_zh)+'</a>';}).join('') : library ? '<div class="rail-title">课件目录</div>'+decks.map(function(d){return '<a class="case-link'+((kind==='slide'?current:route.query.get('deck'))===d.id?' active':'')+'" href="#/library?deck='+esc(d.id)+'"><span class="grow">'+esc(d.title_zh||d.id.toUpperCase())+'</span><span class="small muted">'+d.pages+'</span></a>';}).join('') : '<div class="rail-title">案例</div>'+cases.map(function(c){return '<a class="case-link'+((kind==='case'||kind==='case-qa')&&+current===+c.case?' active':'')+'" href="'+(kind==='case-qa'?qaURL(c):'#/case/'+c.case)+'"><span class="case-num">'+String(c.case).padStart(2,'0')+'</span><span>'+esc(caseTitle(c))+'</span></a>';}).join('');
    return '<header class="topbar"><button class="menu-toggle" data-action="menu" aria-label="打开导航" aria-expanded="'+menuOpen+'">'+icon('menu')+'</button><a href="#/home" class="brand">'+icon('book')+'<strong>Awareness_sum</strong><span>PolyU COMP5140</span></a><form class="global-search" id="global-search" role="search"><input name="q" type="search" aria-label="搜索概念、案例、课件页码" placeholder="搜索概念、案例、课件页码" value="'+(kind==='search'?esc(route.query.get('q')||''):'')+'" autocomplete="off"><button class="search-submit" type="submit" aria-label="搜索">'+icon('search')+'</button></form></header><aside class="sidebar'+(menuOpen?' open':'')+'" aria-label="课程导航"><nav class="main-nav">'+nav+'</nav>'+(grouped?'':rail)+'<div class="rail-footer">所有资料均可离线阅读<br>进度与笔记保存在当前浏览器<button data-action="export">导出我的复习</button></div></aside>'+(menuOpen?'<button class="sidebar-backdrop" data-action="menu" aria-label="关闭导航"></button>':'')+'<main id="main" class="main" tabindex="-1">'+(!storageOK?'<div class="storage-warning">当前浏览器未允许保存本地进度。你仍可正常学习；关闭页面前请“导出我的复习”，下次使用“导入”恢复。</div>':'')+content+'</main>';
  }
  function breadcrumb(items) { return '<div class="breadcrumbs">'+items.map(function(i){return i.href?'<a href="'+esc(i.href)+'">'+esc(i.text)+'</a>':'<span>'+esc(i.text)+'</span>';}).join('<span aria-hidden="true">/</span>')+'</div>'; }
  function footer() { return '<details class="footer-note"><summary>阅读说明</summary><p>本资料用于理解课程与自主练习。练习题与可能考点为复习设计，不代表真实考题或成绩保证。课件页码按原文件顺序，从封面第 1 页起计。</p></details>'; }
  function caseGroupURL(group,concept) {
    return '#/case-groups'+(group?'/'+group.id:'')+(concept?'?concept='+encodeURIComponent(concept.id):'');
  }
  function caseGroupConcept(group,concept) {
    var explanation=caseGroupConcepts[group.id]&&caseGroupConcepts[group.id][concept.id];
    if(!explanation)return '<p>这条讲解暂未载入。你可以继续查看下方的共用题和课件。</p>';

    var flow=explanation.flow?'<ol class="group-concept-flow" aria-label="工作流程">'+explanation.flow.map(function(stage){
      return '<li><strong>'+esc(stage[0])+'</strong><span>'+esc(stage[1])+'</span></li>';
    }).join('')+'</ol>':'';
    var blocks=explanation.blocks.map(function(block,i){
      return '<div class="group-explanation-block"><h5>'+ (i+1)+'. '+esc(block.title)+'</h5>'+paragraphs(block.text)+'</div>';
    }).join('');
    var table=explanation.comparison;
    var comparison=table?'<div class="table-scroll group-concept-table"><table><caption>'+esc(table.title||'概念对照')+'</caption><thead><tr>'+
      table.headers.map(function(cell){return '<th scope="col">'+esc(cell)+'</th>';}).join('')+
      '</tr></thead><tbody>'+table.rows.map(function(row){
        return '<tr>'+row.map(function(cell,i){return i===0?'<th scope="row">'+fmt(cell)+'</th>':'<td>'+fmt(cell)+'</td>';}).join('')+'</tr>';
      }).join('')+'</tbody></table></div>':'';
    var english=explanation.answer.map(function(line){return '<p lang="en">'+fmt(line)+'</p>';}).join('');
    var vocabulary=explanation.terms.map(function(term){return '<div><dt lang="en">'+esc(term[0])+'</dt><dd>'+esc(term[1])+'</dd></div>';}).join('');
    var sources=explanation.sources.map(function(ref){return sourceLink(ref[0],ref[1],null,null,ref[2]);}).join('');

    return '<article class="group-definition" aria-labelledby="group-concept-heading">'+
      '<h4 id="group-concept-heading" tabindex="-1">'+esc(concept.label)+'</h4><p class="group-concept-english" lang="en">'+esc(concept.name)+'</p>'+
      flow+blocks+comparison+
      '<section class="group-concept-answer"><h5>考场可以这样用英文说</h5>'+english+'</section>'+
      '<div class="group-concept-words"><h5>先记这些关键词</h5><dl>'+vocabulary+'</dl></div>'+
      '<div class="group-links">'+sources+'</div></article>';
  }
  function caseGroupPage(id) {
    var group=id?caseGroups.find(function(item){return item.id===id;}):caseGroups[0];
    if(!group)return notFound('找不到这组案例');
    var conceptId=route.query.get('concept');
    var selected=group.concepts.find(function(concept){return concept.id===conceptId;})||group.concepts[0];

    var tabs=caseGroups.map(function(item){
      return '<a href="'+caseGroupURL(item)+'"'+(item===group?' aria-current="page"':'')+'>'+
        '<strong>'+esc(item.title)+'</strong><span>Case '+item.cases.map(function(entry){return entry.number;}).join(' / ')+'</span></a>';
    }).join('');
    var branches=group.cases.map(function(entry){
      var c=caseBy(entry.number);
      return '<article class="group-case"><h4>Case '+c.case+' <span>'+esc(caseTitle(c))+'</span></h4>'+
        '<p>'+esc(entry.note)+'</p><p class="group-case-sentence" lang="en">'+fmt(entry.sentence)+'</p>'+
        '<div class="group-links"><a href="'+qaURL(c)+'">看本案原文与问答</a>'+
        sourceLink(entry.source[0],entry.source[1],null,null,entry.source[2])+'</div></article>';
    }).join('');
    var conceptNav=group.concepts.map(function(concept){
      return '<a href="'+caseGroupURL(group,concept)+'"'+(concept===selected?' aria-current="page"':'')+'>'+esc(concept.label)+'</a>';
    }).join('');
    var questions=group.questions.map(function(question){
      return '<details class="group-question"><summary><strong lang="en">'+esc(question.en)+'</strong>'+
        '<span lang="zh-CN">'+esc(question.zh)+'</span></summary><div class="group-answer">'+
        question.answer.map(function(pair){
          return '<div class="group-answer-pair"><p lang="en">'+fmt(pair[0])+'</p><p class="group-translation" lang="zh-CN">'+fmt(pair[1])+'</p></div>';
        }).join('')+
        '<p class="group-example"><strong>套回 Case</strong> '+esc(question.example)+'</p>'+
        (question.id?comparisonReferences(group.id+':'+question.id,'groupQuestions',true):'')+
        '<div class="group-links">'+question.sources.map(function(ref){return sourceLink(ref[0],ref[1],null,null,ref[2]);}).join('')+'</div></div></details>';
    }).join('');
    var terms=group.terms.map(function(term){
      return '<div><dt lang="en">'+esc(term[0])+'</dt><dd lang="zh-CN">'+esc(term[1])+'</dd></div>';
    }).join('');
    var teacherLink=group.evidencePage?sourceLink('teacher',group.evidencePage,null,null,'老师复习提示'):'';

    return '<div class="page case-groups-page"><header class="group-page-head"><h1>Case 五类复习</h1>'+
      '<p>每组先把共用概念说清楚，再把答案套进两个 Case。</p></header>'+
      '<nav class="group-tabs" aria-label="五类案例">'+tabs+'</nav>'+
      '<header class="group-topic"><h2>'+esc(group.title)+'</h2><p lang="en">'+esc(group.english)+'</p><p>'+esc(group.summary)+'</p></header>'+
      '<section class="group-section" id="group-concepts"><h3>名词怎么解释</h3><nav class="group-concept-nav" aria-label="选择要讲解的名词">'+conceptNav+'</nav>'+
      caseGroupConcept(group,selected)+'</section>'+
      '<section class="group-section"><h3>这两个 Case 都可能怎么问</h3>'+questions+'</section>'+
      '<section class="group-section"><h3>换成各自的 Case 怎么写</h3><div class="group-cases">'+branches+'</div></section>'+
      '<details class="group-extra"><summary>更多英文词汇与答题短语</summary><dl class="group-glossary">'+terms+'</dl></details>'+
      '<details class="group-extra"><summary>复习优先级与依据</summary><p>'+esc(group.evidence)+'</p>'+
      '<p>这五类用于把共用知识点放在一起复习。分组和练习用于自测。</p>'+
      (teacherLink?'<div class="group-links">'+teacherLink+'</div>':'')+'</details></div>';
  }
  function homePage() {
    var topics=allTopics(), learned=topics.filter(function(x){return state.learned[x.key];}).length;
    var last=state.last, resume=last&&caseBy(last.case), href=resume?'#/case/'+last.case+(last.topic?'?topic='+last.topic:''):'#/case/'+(cases[0]?cases[0].case:1);
    return '<div class="page">'+breadcrumb([{text:'课程复习'}])+'<div class="home-intro"><h1>2026 期末复习系统</h1><p>PolyU COMP5140 · Metaverse Fundamentals。读双语原创练习案例，用短题检查理解，再用综合题练完整作答。</p></div><div class="cq-home-entry"><a class="button primary" href="#/case-qa/1">核心问题复习</a><p>读双语练习案例，再用简单英文回答核心问题。</p></div><div class="lesson-home-entry"><div><strong>想先把 PPT 读明白？</strong><p>新增按课中文讲义：解释原理、图示和易混术语，再回到 Case 练习。</p></div><a class="button primary" href="#/lessons">按课读讲义</a><a class="button" href="#/exam-plan">集中备考路线</a></div><div class="home-toolbar"><a class="button primary" href="'+href+'">'+icon('play')+(resume?'继续复习 · 案例 '+last.case:'开始复习 · 案例 1')+'</a><a class="button" href="#/practice">进入练习</a><div class="overview-progress">已学 '+learned+' / '+topics.length+' 个知识点与补充概念<div class="progress-track"><div class="progress-fill" style="width:'+(topics.length?learned/topics.length*100:0)+'%"></div></div></div></div><div class="section-heading"><h2>全部案例</h2><span class="small muted">'+cases.length+' 个案例，按场景理解与应用</span></div><div class="case-list">'+cases.map(function(c){var n=countLearned(c), total=arr(c.topics).length;return '<article class="case-card"><span class="number">'+String(c.case).padStart(2,'0')+'</span><div><h2><a href="#/case/'+c.case+'">'+esc(caseTitle(c))+'</a></h2><div class="english" lang="en">'+esc(c.title_en||'')+'</div><p>'+fmt(c.summary_zh||'')+'</p><div class="meta"><span>'+total+' 个知识点</span><span>双语案例与原页讲解</span><span>20 分综合练习</span></div></div><div class="case-side"><span>已学 '+n+' / '+total+'</span><a class="button" href="#/case/'+c.case+'">进入案例 '+icon('right')+'</a></div></article>';}).join('')+'</div>'+supplementsHome()+'<div class="home-bottom"><p>先完整解压后打开 index.html。书签、已学状态、答案草稿与笔记会保存在当前浏览器中；建议定期导出，换浏览器或电脑时可导入恢复。</p><div class="row wrap"><button data-action="export">'+icon('download')+'导出进度与笔记</button><button data-action="import">导入</button>'+(D.pdfPath?'<a class="button" href="'+esc(D.pdfPath)+'" target="_blank" rel="noopener">PDF 复习资料 '+icon('external')+'</a>':'')+'</div></div>'+footer()+'</div>';
  }
  function supplementsHome() {
    if(!arr(D.supplements).length)return '';
    return '<section class="section-line supplement-list"><div class="section-heading"><h2>补充概念</h2><a class="small" href="#/practice?case=supplement">补充概念短题</a></div><div class="topic-index">'+arr(D.supplements).map(function(t){return '<a class="topic-row" href="#/supplement/'+esc(t.id)+'">'+icon('right')+'<span class="topic-id">'+esc(t.id)+'</span><span class="title"><strong>'+esc(topicTitle(t))+'</strong><span class="english" lang="en">'+esc(t.title_en||'')+'</span></span>'+(state.learned[topicKey(supplementCase(),t)]?'<span class="status">已学</span>':'')+'</a>';}).join('')+'</div></section>';
  }
  function bilingualRows(c,from,to) { var en=arr(c.original_en),zh=arr(c.translation_zh); return en.slice(from,to).map(function(p,i){return '<div class="bilingual-row"><div class="en" lang="en"><span class="paragraph-number">'+(from+i+1)+'</span>'+fmt(p)+'</div><div lang="zh-CN">'+fmt(zh[from+i]||'')+'</div></div>';}).join(''); }
  function supplementPage(id) {
    var c=supplementCase(),t=topicBy(c,id);if(!t)return notFound('找不到这个补充概念');
    return '<div class="page focused-reader">'+breadcrumb([{text:'课程复习',href:'#/home'},{text:'补充概念'}])+topicSwitcher(c,t)+topicDetail(c,t)+footer()+'</div>';
  }
  function teacherBlock(c) {
    var t=c.teacher||{}, text=t.focus_zh||t.apply_zh||D.teacher&&D.teacher.apply_zh;
    if(!text)return '';
    return '<div class="teacher-reminder"><div class="label">'+icon('info')+'老师提醒</div><div class="grow">'+paragraphs(text)+((t.apply_zh&&t.focus_zh)||t.w10_guide_zh||arr(t.evidence).length?'<details class="teacher-evidence"><summary>展开老师复习提示与依据</summary><div class="stack" style="margin-top:12px">'+(t.apply_zh&&t.focus_zh?paragraphs(t.apply_zh):'')+(t.w10_guide_zh?paragraphs(t.w10_guide_zh):'')+arr(t.evidence).map(function(e){return '<p>'+fmt(e.text)+(e.time?' <span class="small">'+esc(e.time)+'</span>':'')+(e.page?' '+sourceLink('teacher',e.page,c.case,'','老师提示'):'')+'</p>';}).join('')+'</div></details>':'')+'</div></div>';
  }
  function casePage(n) {
    var c=caseBy(n); if(!c)return notFound('找不到这个案例');
    var tid=route.query.get('topic'), t=topicBy(c,tid)||arr(c.topics)[0], tab=route.query.get('tab')||'case', total=arr(c.original_en).length, key='case:'+c.case;
    var reading=!!tid||tab==='topics';
    state.last={case:c.case,topic:reading&&t?t.id:null}; persist();
    if(reading&&t){
      return '<div class="page focused-reader">'+breadcrumb([{text:'课程复习',href:'#/home'},{text:'案例 '+c.case+' · '+caseTitle(c),href:'#/case/'+c.case}])+topicSwitcher(c,t)+topicDetail(c,t)+'<details class="reader-disclosure case-context"><summary>案例原文、完整翻译与老师提醒</summary><div class="bilingual-head"><div lang="en">English original</div><div>中文翻译</div></div>'+bilingualRows(c,0,total)+teacherBlock(c)+'</details>'+footer()+'</div>';
    }
    var header=breadcrumb([{text:'课程复习',href:'#/home'},{text:'案例 '+c.case}])+'<div class="page-heading"><div><h1>'+esc(caseTitle(c))+'</h1><p class="subheading" lang="en">'+esc(c.title_en||'')+'</p></div><div class="heading-actions"><button data-action="bookmark" data-key="'+key+'" class="'+(state.bookmarks[key]?'selected':'')+'" aria-pressed="'+!!state.bookmarks[key]+'">'+icon('star')+(state.bookmarks[key]?'已收藏':'收藏案例')+'</button><a class="button primary" href="#/practice?case='+c.case+'">'+icon('play')+'开始练习</a></div></div><div class="tabs" aria-label="案例内容"><a class="tab '+(tab==='case'&&!tid?'active':'')+'" href="#/case/'+c.case+'">案例原文与翻译</a><a class="tab '+(tid||tab==='topics'?'active':'')+'" href="#/case/'+c.case+'?topic='+(t?t.id:'K1')+'">知识点讲解</a><a class="tab" href="#/exam/'+c.case+'">20 分综合练习</a></div>';
    var body='';
    body='<section aria-label="双语案例"><div class="bilingual-head"><div lang="en">English original</div><div>中文翻译</div></div>'+bilingualRows(c,0,Math.min(total,2))+(total>2?'<details class="case-more"><summary>展开完整案例（共 '+total+' 段）</summary>'+bilingualRows(c,2,total)+'</details>':'')+'</section><details class="reader-disclosure"><summary>老师提醒与复习依据</summary>'+teacherBlock(c)+'</details>';
    body+='<section class="section-line"><div class="section-heading"><h2>选择知识点</h2><span class="small muted">已学 '+countLearned(c)+' / '+arr(c.topics).length+'</span></div><div class="topic-index">'+arr(c.topics).map(function(x){return '<a class="topic-row" href="#/case/'+c.case+'?topic='+esc(x.id)+'">'+icon('right')+'<span class="topic-id">'+esc(x.id)+'</span><span class="title"><strong>'+esc(topicTitle(x))+'</strong><span class="english" lang="en">'+esc(x.title_en||'')+'</span></span>'+(state.learned[topicKey(c,x)]?'<span class="status">已学</span>':'')+'</a>';}).join('')+'</div></section>';
    return '<div class="page">'+header+body+footer()+'</div>';
  }
  function qaFor(c) { return c && qaCases.find(function(x){return +x.case===+c.case;}); }
  function qaBy(c,id) { return arr(qaFor(c)&&qaFor(c).questions).find(function(q){return q.id===id;}); }
  function qaURL(c,q) { return '#/case-qa/'+c.case+(q?'?question='+encodeURIComponent(q.id):''); }
  function qaPairs(pairs) { return arr(pairs).map(function(p){return '<div class="cq-answer-pair"><p lang="en">'+fmt(p.en)+'</p><p lang="zh-CN">'+fmt(p.zh)+'</p></div>';}).join(''); }
  function qaSources(c,q) { return readingSources(arr(q.sources).map(function(s){var d=deckBy(s.deck);return {deck:s.deck,file:d?d.file:s.deck,pages:s.pages};}),'question',c.case,q.id); }
  function qaCaseText(c,text,paragraph) {
    var ranges=[];
    arr(qaFor(c)&&qaFor(c).questions).forEach(function(q){arr(q.anchors).forEach(function(a){if(+a.paragraph!==paragraph)return;var pos=text.indexOf(a.quote_en);if(pos>=0)ranges.push({start:pos,end:pos+a.quote_en.length,q:q});});});
    ranges.sort(function(a,b){return a.start-b.start||a.end-b.end;});
    var cursor=0,out='';ranges.forEach(function(r){if(r.start<cursor)return;out+=fmt(text.slice(cursor,r.start))+'<a class="cq-clue" href="'+qaURL(c,r.q)+'" aria-label="'+esc('查看问题：'+r.q.q_zh)+'" title="'+esc(r.q.q_zh)+'">'+fmt(text.slice(r.start,r.end))+'</a>';cursor=r.end;});return out+fmt(text.slice(cursor));
  }
  function conciseCasePage(n) {
    var c=caseBy(n)||cases[0],data=qaFor(c);if(!data)return notFound('核心问答资料未能载入');
    var qs=arr(data.questions),current=qaBy(c,route.query.get('question')),selected=current||qs[0],idx=cases.indexOf(c);
    return '<div class="page concise-study"><nav class="cq-toolbar" aria-label="选择案例"><label for="cq-case">Case</label><select id="cq-case" data-topic-switch aria-label="选择案例">'+cases.map(function(x){return '<option value="'+qaURL(x)+'"'+(x===c?' selected':'')+'>'+x.case+' '+esc(caseTitle(x))+'</option>';}).join('')+'</select><button data-action="cq-scroll-case">看 Case</button><button data-action="cq-scroll-questions">看问题</button></nav><header class="cq-heading" id="cq-case-start"><h1>Case '+c.case+' · '+esc(caseTitle(c))+'</h1><p lang="en">'+esc(c.title_en||'')+'</p><p class="cq-help">先读双语练习案例，再看下方的核心问题与参考答案。<a class="comparison-case-link" href="'+comparisonURL(c.case)+'">看本案对比表</a></p></header><section class="cq-case" aria-label="英文案例与中文翻译"><div class="cq-case-labels"><span>Practice scenario</span><span>中文对照</span></div>'+arr(c.original_en).map(function(p,i){return '<div class="cq-case-row" id="cq-paragraph-'+(i+1)+'"><p class="cq-case-en" lang="en">'+qaCaseText(c,p,i+1)+'</p><p class="cq-case-zh" lang="zh-CN">'+fmt(arr(c.translation_zh)[i]||'')+'</p></div>';}).join('')+'</section><section class="cq-questions" id="cq-questions"><h2>这个 Case，先弄懂这 '+qs.length+' 个问题</h2><nav class="cq-question-links" aria-label="本案核心问题">'+qs.map(function(q){return '<a href="'+qaURL(c,q)+'">'+esc(q.q_zh)+'</a>';}).join('')+'</nav>'+qs.map(function(q){return '<article class="cq-question" id="cq-question-'+esc(q.id)+'" data-question-key="qa:'+c.case+':'+esc(q.id)+'"><header><h3 tabindex="-1">'+esc(q.q_zh)+'</h3><p class="cq-question-en" lang="en">'+esc(q.q_en)+'</p></header><div class="cq-answer">'+qaPairs(q.answer)+'</div>'+comparisonReferences(c.case+':'+q.id,'questions',c.case===10)+'<div class="cq-question-footer"><button data-action="cq-back-clue" data-paragraph="'+esc(arr(q.anchors)[0]&&q.anchors[0].paragraph||1)+'" data-question="'+esc(q.id)+'">回看 Case 线索</button><details class="cq-sources"><summary>对应 PPT 与出题依据</summary>'+qaSources(c,q)+arr(q.sources).map(function(s){return '<p>'+fmt(s.supports_zh)+'</p>';}).join('')+arr(q.evidence).map(function(e){return '<p><strong>'+esc(e.label)+'</strong> '+fmt(e.explanation_zh)+'</p>';}).join('')+'</details></div></article>';}).join('')+'</section><nav class="cq-case-pagination" aria-label="切换案例">'+(idx?'<a href="'+qaURL(cases[idx-1])+'">'+icon('left')+'上一个 Case</a>':'<span></span>')+(idx<cases.length-1?'<a href="'+qaURL(cases[idx+1])+'">下一个 Case'+icon('right')+'</a>':'<a href="#/home">返回课程复习</a>')+'</nav></div>';
  }
  function cqScroll(selector,focus) { var el=document.querySelector(selector);if(el){el.scrollIntoView({block:'start'});if(focus){var target=el.querySelector('h3,a.cq-clue');if(target)target.focus({preventScroll:true});}} }

  function topicSwitcher(c,t) {
    var ts=arr(c.topics),idx=ts.indexOf(t),practice=c.case==='supplement'?'#/practice?case=supplement':'#/practice?case='+c.case;
    return '<nav class="topic-switcher" aria-label="切换知识点"><label for="topic-switch">知识点</label><select id="topic-switch" data-topic-switch aria-label="选择知识点">'+ts.map(function(x){return '<option value="'+esc(topicURL(c,x))+'"'+(x===t?' selected':'')+'>'+esc(x.id)+' · '+esc(topicTitle(x))+(state.learned[topicKey(c,x)]?' ✓':'')+'</option>';}).join('')+'</select><span class="topic-position">'+(idx+1)+' / '+ts.length+'</span><div class="reader-context-actions">'+(c.case!=='supplement'?'<button class="text-button" data-action="case-reader" data-case="'+esc(c.case)+'" data-topic="'+esc(t.id)+'">看 Case 原文 '+icon('book')+'</button>':'')+'<a class="reader-practice-link" href="'+practice+'">练习 '+icon('right')+'</a></div></nav>';
  }
  function languageToggle(where) { return '<div class="language-toggle" role="group" aria-label="讲解语言">'+[['bi','中英逐句'],['zh','中文'],['en','English']].map(function(x){return '<button data-action="language" data-value="'+x[0]+'" data-where="'+where+'" class="'+(state.language===x[0]?'selected':'')+'" aria-pressed="'+(state.language===x[0])+'">'+x[1]+'</button>';}).join('')+'</div>'; }
  function sentenceEntity(key) {
    var data=window.SENTENCE_DATA||{},entityKey=key;
    if(key&&key.indexOf('slide:')===0)entityKey=(data.slideKeys||{})[key.slice(6)];
    return (data.entities||{})[entityKey]||null;
  }
  function readingSources(list,scope,c,t) {
    list=arr(list);if(!list.length)return '';
    function source(s){
      var d=sourceDeck(s),deck=deckBy(d),file=s.file||deck&&deck.file||s.title||d,pages=arr(s.pages);
      function page(p){return d?'<a href="'+esc(slideURL(d,p,c,t))+'" target="_blank" rel="noopener" aria-label="'+esc(file+' 第'+p+'页，在新标签页打开')+'">第 '+esc(p)+' 页 '+icon('external')+'</a>':'<span>第 '+esc(p)+' 页</span>';}
      return '<div class="reading-source"><span class="source-file">'+esc(file)+'</span><span class="reading-source-pages">'+pages.slice(0,4).map(page).join('')+(pages.length>4?'<details class="reading-pages-more"><summary>其余 '+(pages.length-4)+' 页</summary>'+pages.slice(4).map(page).join('')+'</details>':'')+'</span></div>';
    }
    var labels={synthesis:'综合依据','lecture-section':'本小节',page:'本页依据'};
    return '<div class="reading-sources" aria-label="对应PPT"><span class="reading-source-label">'+(labels[scope]||'对应 PPT')+'</span><div class="reading-source-list">'+list.slice(0,2).map(source).join('')+(list.length>2?'<details class="reading-sources-more"><summary>更多来源（'+(list.length-2)+'）</summary>'+list.slice(2).map(source).join('')+'</details>':'')+'</div></div>';
  }
  function teachingContent(zh,en,key,c,t) {
    zh=arr(zh);en=arr(en);var entity=sentenceEntity(key);
    if(entity&&arr(entity.original_zh).length)zh=arr(entity.original_zh);
    if(state.language==='en'&&entity&&arr(entity.blocks).length){
      return '<div class="teaching sentence-reader english-reader" data-entity-key="'+esc(entity.key||key)+'" lang="en">'+arr(entity.blocks).map(function(block){return '<section class="sentence-block">'+(block.label_en?'<h3 class="sentence-block-title">'+esc(block.label_en)+'</h3>':'')+readingSources(arr(block.sources).length?block.sources:entity.sources,block.source_scope,c,t)+arr(block.pairs).map(function(pair){return '<p>'+fmt(pair.en)+'</p>';}).join('')+'</section>';}).join('')+'</div>';
    }
    if(state.language==='bi'&&entity&&arr(entity.blocks).length){
      return '<div class="teaching sentence-reader" data-entity-key="'+esc(entity.key||key)+'">'+arr(entity.blocks).map(function(block){
        return '<section class="sentence-block" data-source-scope="'+esc(block.source_scope||'synthesis')+'">'+(block.label_zh||block.label_en?'<h3 class="sentence-block-title">'+esc(block.label_zh||block.label_en)+'</h3>':'')+readingSources(arr(block.sources).length?block.sources:entity.sources,block.source_scope,c,t)+arr(block.pairs).map(function(pair){return '<div class="sentence-pair" data-pair-id="'+esc(pair.id)+'"><p class="sentence-en" lang="en">'+fmt(pair.en)+'</p><p class="sentence-zh" lang="zh-CN">'+fmt(pair.zh)+'</p></div>';}).join('')+'</section>';
      }).join('')+'</div>';
    }
    var sources=entity?readingSources(entity.sources,'synthesis',c,t):'';
    if(state.language==='en'&&en.length)return sources+'<div class="teaching" lang="en">'+paragraphs(en)+'</div>';
    if(state.language==='bi'&&en.length)return sources+'<div class="teaching bilingual-fallback"><div lang="en">'+paragraphs(en)+'</div><div lang="zh-CN">'+paragraphs(zh)+'</div></div>';
    return sources+(state.language==='en'&&!en.length?'<p class="small muted">此处附中文讲解；英文核心表达见下方。</p>':'')+'<div class="teaching" lang="zh-CN">'+paragraphs(zh)+'</div>';
  }
  function topicApplication(c,t) {
    var k=topicKey(c,t), application=(window.SENTENCE_DATA&&window.SENTENCE_DATA.applications||{})[k];
    if(c.case==='supplement')return t.application_zh?'<section class="case-application"><h3>应用理解</h3><p>'+fmt(t.application_zh)+'</p></section>':'';
    var open='<button class="text-button" data-action="case-reader" data-case="'+esc(c.case)+'" data-topic="'+esc(t.id)+'">看 Case 原文 '+icon('book')+'</button>';
    if(application&&arr(application.pairs).length){
      return '<section class="case-application"><div class="reading-section-heading"><h3>放回本案</h3>'+open+'</div>'+arr(application.pairs).map(function(pair){return '<div class="sentence-pair"><p class="sentence-en" lang="en">'+fmt(pair.en)+'</p><p class="sentence-zh" lang="zh-CN">'+fmt(pair.zh)+'</p></div>';}).join('')+(application.concept_note_zh?'<p class="application-note">'+fmt(application.concept_note_zh)+'</p>':'')+(application.case_quote_en?'<details class="case-quote"><summary>对应 Case 原句'+(arr(application.paragraphs).length?' · 第 '+arr(application.paragraphs).join('、')+' 段':'')+'</summary><blockquote lang="en">'+fmt(application.case_quote_en)+'</blockquote></details>':'')+'</section>';
    }
    return t.application_zh?'<section class="case-application"><div class="reading-section-heading"><h3>放回本案</h3>'+open+'</div><p>'+fmt(t.application_zh)+'</p></section>':'';
  }
  function coreRecall(c,t) {
    var k=topicKey(c,t),core=(window.SENTENCE_DATA&&window.SENTENCE_DATA.cores||{})[k];
    var content=core&&arr(core.pairs).length?readingSources(core.sources,'synthesis',c.case,t.id)+arr(core.pairs).map(function(pair){return '<div class="sentence-pair"><p class="sentence-en" lang="en">'+fmt(pair.en)+'</p><p class="sentence-zh" lang="zh-CN">'+fmt(pair.zh)+'</p></div>';}).join(''):'<div class="core-expression"><p lang="en">'+fmt(t.core_en||'')+'</p><p lang="zh-CN">'+fmt(t.core_zh||'')+'</p></div>';
    return '<details class="reader-disclosure core-recall"><summary>背诵核心表达 · 中英逐句</summary>'+content+'</details>';
  }
  function topicDetail(c,t) {
    var k=topicKey(c,t), ts=arr(c.topics), idx=ts.indexOf(t), tables=arr(t.comparison_tables),entity=sentenceEntity(k);
    var comparison=tables.map(function(tb){return '<div class="table-scroll"><table><caption>'+esc(tb.title_zh||'概念对照')+'</caption><thead><tr>'+arr(tb.headers).map(function(x){return '<th scope="col">'+fmt(x)+'</th>';}).join('')+'</tr></thead><tbody>'+arr(tb.rows).map(function(row){return '<tr>'+arr(row).map(function(x){return '<td>'+fmt(x)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';}).join('');
    var extra=(t.analogy_zh?'<section class="learning-aside"><h4>换个角度理解</h4><p>'+fmt(t.analogy_zh)+'</p></section>':'')+comparison+(t.clue_zh?'<p class="clue"><strong>案例线索</strong> '+fmt(t.clue_zh)+'</p>':'')+'<div class="keyword-list">'+arr(t.keywords).map(function(x){return '<span lang="en">'+esc(x)+'</span>';}).join('')+'</div>';
    return '<article class="topic-detail" id="topic-detail" aria-labelledby="topic-title">'+
      '<div class="topic-heading"><div><h1 id="topic-title"><span class="topic-id">'+esc(t.id)+'</span> '+esc(topicTitle(t))+'</h1><p class="subheading" lang="en">'+esc(t.title_en||'')+'</p></div><div class="topic-actions"><button data-action="learn" data-key="'+k+'" class="'+(state.learned[k]?'selected':'')+'" aria-pressed="'+!!state.learned[k]+'">'+icon('check')+(state.learned[k]?'已学会':'标记已学')+'</button><button data-action="bookmark" data-key="'+k+'" class="'+(state.bookmarks[k]?'selected':'')+'" aria-label="收藏这个知识点" aria-pressed="'+!!state.bookmarks[k]+'">'+icon('star')+'</button></div></div>'+
      '<div id="topic-teaching">'+languageToggle('topic')+(t.definition_zh?'<p class="concept-lead" lang="zh-CN">'+fmt(t.definition_zh)+'</p>':'')+(!entity?readingSources(t.sources,'synthesis',c.case,t.id):'')+teachingContent(t.teach_zh,t.teach_en,k,c.case,t.id)+'</div>'+
      (t.distinction_zh?'<section class="key-distinction"><h3>关键区别</h3><p lang="zh-CN">'+fmt(t.distinction_zh)+'</p></section>':'')+
      (k==='topic:1:K6'?openUsdComparison():'')+
      comparisonReferences(k,'topics')+
      topicApplication(c,t)+
      '<section class="core-block"><h3>核心记忆</h3>'+(t.takeaway_zh?'<div class="memory-logic">'+paragraphs(t.takeaway_zh)+'</div>':'')+coreRecall(c,t)+'</section>'+
      (extra?'<details class="reader-disclosure"><summary>理解辅助与概念对照</summary>'+extra+'</details>':'')+
      '<details class="reader-disclosure"><summary>全部 PPT 出处与定位</summary>'+sourceList(t.sources,c.case,t.id)+(t.note_zh?'<p class="source-description">'+fmt(t.note_zh)+'</p>':'')+'</details>'+
      '<details class="reader-disclosure"><summary>可能考法与作答思路</summary>'+examPoints(t)+'</details>'+
      '<details class="reader-disclosure topic-quiz" id="topic-quiz"><summary>用一道短题检查理解</summary><p class="question-en" lang="en">'+fmt(t.question_en||'')+'</p><p class="question-zh" lang="zh-CN">'+fmt(t.question_zh||'')+'</p><details class="disclosure"><summary>查看双语参考答案</summary><div class="answer-content"><p lang="en">'+fmt(t.answer_en||'')+'</p><p lang="zh-CN">'+fmt(t.answer_zh||'')+'</p></div></details><div class="self-check"><span>我的理解</span>'+checkButtons(k)+'</div></details>'+
      '<details class="reader-disclosure note-disclosure"'+(state.notes[k]?' open':'')+'><summary>我的笔记'+(state.notes[k]?'<span class="saved-note-label">已保存</span>':'')+'</summary>'+noteField(k,'我的笔记')+'</details>'+
      '<div class="topic-pagination">'+(idx>0?'<a href="'+esc(topicURL(c,ts[idx-1]))+'">上一知识点<br>'+esc(ts[idx-1].id)+' '+esc(topicTitle(ts[idx-1]))+'</a>':'<span></span>')+(idx<ts.length-1?'<a href="'+esc(topicURL(c,ts[idx+1]))+'">下一知识点<br>'+esc(ts[idx+1].id)+' '+esc(topicTitle(ts[idx+1]))+'</a>':(c.case==='supplement'?'<a class="button primary" href="#/practice?case=supplement">进入补充概念练习</a>':'<a class="button primary" href="#/exam/'+c.case+'">进入 20 分综合练习</a>'))+'</div></article>';
  }
  function sourceList(list,c,t) {
    if(!arr(list).length)return '';
    var names={direct:'课件直接讲授',transfer:'原理迁移到案例',background:'背景补充',case:'案例原文'};
    return '<section class="source-list"><h3>回到课件页码</h3><p class="small muted" style="margin-top:5px">点击具体页码，在新标签页阅读原始图片与讲解。</p>'+arr(list).map(function(s){var d=sourceDeck(s);return '<div class="source-entry"><div class="source-heading"><strong>'+esc(s.file||d)+'</strong><span class="source-kind">'+esc(names[s.type]||s.type||'课件出处')+'</span></div><div class="source-pages">'+arr(s.pages).map(function(p){return d?sourceLink(d,p,c,t,d==='cases'?'案例原文':d==='teacher'?'老师提示':d.toUpperCase()):'<span class="small">第 '+p+' 页</span>';}).join('')+'</div>'+(s.relevance_zh?'<p class="source-description">'+fmt(s.relevance_zh)+'</p>':'')+(s.anchor?'<details class="small muted" style="margin-top:8px"><summary>课件定位词</summary><p lang="en">'+fmt(s.anchor)+'</p></details>':'')+'</div>';}).join('')+'</section>';
  }
  function examPoints(t) {
    var ps=arr(t.exam_points);
    return '<section class="source-list"><h3>可能如何考查</h3>'+(t.exam_angle_zh?'<p style="margin-top:10px">'+fmt(t.exam_angle_zh)+'</p>':'')+(t.exam_angle_en?'<p lang="en" class="muted" style="margin-top:8px">'+fmt(t.exam_angle_en)+'</p>':'')+ps.map(function(p,i){return '<details class="disclosure"><summary>'+esc(p.type_zh||'考查角度 '+(i+1))+(p.type_en?' / '+esc(p.type_en):'')+'</summary><div class="stack"><p lang="en">'+fmt(p.q_en||'')+'</p><p>'+fmt(p.q_zh||'')+'</p><div class="learning-aside"><h4>作答思路 / Answer outline</h4>'+paragraphs(p.outline_en)+paragraphs(p.outline_zh)+'</div><div class="keyword-list">'+arr(p.keywords).map(function(w){return '<span>'+esc(w)+'</span>';}).join('')+'</div></div></details>';}).join('')+'<p class="small muted" style="margin-top:13px">这些角度用于复习迁移与作答训练，并非真实考试预测。</p></section>';
  }
  function noteField(key,label) { return '<div class="note-area"><label for="note-'+esc(key.replace(/:/g,'-'))+'">'+label+'</label><textarea id="note-'+esc(key.replace(/:/g,'-'))+'" data-note="'+esc(key)+'" placeholder="写下你的理解、易错点或待核对的问题…">'+esc(state.notes[key]||'')+'</textarea><div class="note-caption">仅保存在当前浏览器，可随进度一起导出。</div></div>'; }
  function checkButtons(key) { return '<button data-action="check" data-key="'+esc(key)+'" data-value="understood" class="'+(state.checks[key]==='understood'?'selected':'')+'" aria-pressed="'+(state.checks[key]==='understood')+'">'+icon('check')+'已经理解</button><button data-action="check" data-key="'+esc(key)+'" data-value="review" class="'+(state.checks[key]==='review'?'selected':'')+'" aria-pressed="'+(state.checks[key]==='review')+'">还需复习</button>'; }
  function practicePage() {
    var cid=route.query.get('case')||'', filter=route.query.get('filter')||'all', text=route.query.get('q')||'', all=allTopics(), list=all.filter(function(x){return (!cid||String(x.c.case)===cid)&&(filter!=='review'||state.checks[x.key]==='review')&&(filter!=='unanswered'||!state.checks[x.key])&&(!text||JSON.stringify(x.t).toLowerCase().indexOf(text.toLowerCase())>-1);});
    return '<div class="page">'+breadcrumb([{text:'课程复习',href:'#/home'},{text:'练习'}])+'<div class="page-heading"><div><h1>先想一想，再看答案</h1><p class="subheading">知识点短题与 20 分案例综合题</p></div><a class="button primary" href="#/exam/'+(caseBy(cid)?cid:1)+'">20 分综合练习</a></div><form id="practice-filter" class="filterbar"><label>案例<select name="case"><option value="">全部案例</option>'+cases.map(function(c){return '<option value="'+c.case+'"'+(+cid===+c.case?' selected':'')+'>'+c.case+' '+esc(caseTitle(c))+'</option>';}).join('')+'<option value="supplement"'+(cid==='supplement'?' selected':'')+'>补充概念 S1–S3</option></select></label><label>状态<select name="filter"><option value="all"'+(filter==='all'?' selected':'')+'>全部题目</option><option value="unanswered"'+(filter==='unanswered'?' selected':'')+'>尚未自检</option><option value="review"'+(filter==='review'?' selected':'')+'>还需复习</option></select></label><label class="grow"><span class="visually-hidden">筛选题目</span><input name="q" type="search" value="'+esc(text)+'" placeholder="筛选知识点或关键词"></label><button type="submit">筛选</button></form><p class="result-count">共 '+list.length+' 道短题 · 先用英文关键词组织答案，再检查因果关系与案例细节。</p>'+list.map(function(x,i){var t=x.t,c=x.c,k=x.key;return '<article class="practice-card" id="practice-'+c.case+'-'+esc(t.id)+'"><div class="practice-meta"><a href="'+esc(topicURL(c,t))+'">'+(c.case==='supplement'?'补充概念':'案例 '+c.case)+' / '+esc(t.id)+' '+esc(topicTitle(t))+'</a><span>'+(i+1)+' / '+list.length+'</span></div><p class="question-en" lang="en">'+fmt(t.question_en||'')+'</p><p class="question-zh">'+fmt(t.question_zh||'')+'</p><textarea class="answer-draft" data-draft="practice:'+c.case+':'+esc(t.id)+'" aria-label="答案草稿" placeholder="先写下自己的答案或关键词（自动保存在本地）…">'+esc(state.drafts['practice:'+c.case+':'+t.id]||'')+'</textarea><details><summary>查看双语参考答案</summary><div class="answer-content"><p lang="en">'+fmt(t.answer_en||'')+'</p><p>'+fmt(t.answer_zh||'')+'</p><div class="keyword-list">'+arr(t.keywords).map(function(w){return '<span lang="en">'+esc(w)+'</span>';}).join('')+'</div></div></details><div class="self-check"><span>自检</span>'+checkButtons(k)+'</div></article>';}).join('')+(!list.length?'<div class="empty"><h2>没有符合条件的短题</h2><p>选择全部案例或清空筛选词，再试一次。</p><a href="#/practice">显示全部题目</a></div>':'')+footer()+'</div>';
  }
  function examPage(n) {
    var e=exams.find(function(x){return +x.case===+n;}),c=caseBy(n); if(!e)return notFound('此案例的综合练习尚未载入');
    return '<div class="page">'+breadcrumb([{text:'练习',href:'#/practice'},{text:'案例 '+n+' 综合练习'}])+'<div class="page-heading"><div><h1>'+esc(e.title_zh||'案例 '+n+' 综合练习')+'</h1><p class="subheading">'+(e.total_marks||20)+' 分 · 围绕同一场景组织完整答案</p></div>'+(c?'<a class="button" href="#/case/'+n+'">返回案例</a>':'')+'</div><div class="exam-nav" aria-label="选择综合练习">'+cases.map(function(x){return '<a href="#/exam/'+x.case+'" class="'+(+x.case===+n?'active':'')+'">案例 '+x.case+'</a>';}).join('')+'</div><div class="exam-note">'+fmt(e.note_zh||'建议先独立作答，再展开参考答案与分值要点。评分点用于自检答案覆盖度，不代表正式评分标准。')+'</div>'+arr(e.questions).map(function(q,i){var key='exam:'+n+':'+(q.id||i);return '<article class="exam-question"><div class="row between"><h2>'+(esc(q.id||String.fromCharCode(65+i)))+'. '+esc(q.title_zh||'案例分析')+'</h2><span class="marks">'+q.marks+' 分</span></div><p class="question-en" lang="en">'+fmt(q.q_en||q.question_en||'')+'</p><p class="question-zh">'+fmt(q.q_zh||q.question_zh||'')+'</p>'+(q.decode_zh?'<details class="disclosure"><summary>拆解题目要求</summary><p>'+fmt(q.decode_zh)+'</p></details>':'')+'<label class="visually-hidden" for="draft-'+n+'-'+i+'">我的答案</label><textarea class="answer-draft" id="draft-'+n+'-'+i+'" data-draft="'+key+'" placeholder="在这里组织你的答案。试着写清：概念 → 机制 → 案例应用 → 限制。">'+esc(state.drafts[key]||'')+'</textarea><div class="note-caption">答案草稿自动保存在本地。</div><details class="disclosure"><summary>查看作答框架、双语参考答案与评分要点</summary>'+ (arr(q.outline).length?'<h3>作答框架 / Answer outline</h3><ol class="outline">'+arr(q.outline).map(function(o){return '<li><span lang="en">'+fmt(o.en||'')+'</span><br>'+fmt(o.zh||'')+'</li>';}).join('')+'</ol>':'')+'<div class="answer-content"><h3>参考答案</h3><div class="stack" style="margin-top:12px"><p lang="en">'+fmt(q.answer_en||'')+'</p><p>'+fmt(q.answer_zh||'')+'</p></div></div>'+(+n===5&&q.id==='B'?openUsdComparison():+n===1&&q.id==='B'?'<a class="usd-comparison-link" href="#/case/1?topic=K6">查看 OpenUSD 与 Omniverse 对照</a>':'')+'<div class="scoring"><h3>按分值检查覆盖度</h3>'+arr(q.scoring).map(function(s){return '<div class="scoring-row"><span class="points">'+s.points+' 分</span><div><p lang="en">'+fmt(s.en||'')+'</p><p class="muted">'+fmt(s.zh||'')+'</p></div></div>';}).join('')+'</div>'+(q.weak_answer_zh?'<div class="learning-aside"><h4>常见的弱答案</h4><p>'+fmt(q.weak_answer_zh)+'</p></div>':'')+(q.upgrade_zh?'<div class="learning-aside"><h4>怎样补充得更完整</h4><p>'+fmt(q.upgrade_zh)+'</p></div>':'')+'</details><div class="self-check"><span>自检</span>'+checkButtons(key)+'</div></article>';}).join('')+'<div class="keyword-list">'+arr(e.keywords).map(function(w){return '<span>'+esc(w)+'</span>';}).join('')+'</div>'+footer()+'</div>';
  }
  function libraryPage() {
    return '<div class="page">'+breadcrumb([{text:'课程资料入口'}])+
      '<div class="page-heading"><div><h1>课程资料入口</h1><p class="subheading">通过 PolyU 官方入口查阅资料，或在这里阅读自己的复习讲义。</p></div></div>'+
      '<div class="row wrap"><a class="button primary" href="https://learn.polyu.edu.hk/" target="_blank" rel="noopener">LEARN@PolyU</a>'+
      '<a class="button" href="https://exam.lib.polyu.edu.hk/" target="_blank" rel="noopener">PolyU 历年试卷数据库</a></div>'+
      '<section class="section-line"><h2>按主题读复习讲义</h2><div class="topic-index">'+lessons.map(function(l) {
        return '<a class="topic-row" href="'+lessonURL(l)+'">'+icon('book')+'<span class="title">'+esc(l.title_zh)+'</span></a>';
      }).join('')+'</div></section></div>';
  }
  var openUsdComparisonRows = [
    [['Interoperability','互操作性'],['Development Platform','开发平台']],
    [['Layer-based Editing','分层编辑'],['Real-time Collaboration','实时协作']],
    [['Scene Composition','场景组合'],['Real-time Rendering','实时渲染']],
    [['Scene Description','场景描述'],['Physical Simulation','物理仿真']],
    [['Non-destructive Editing','非破坏性编辑'],['GPU Acceleration','GPU 加速']]
  ];

  function openUsdComparison() {
    var rows=openUsdComparisonRows.map(function(row){
      var cells=row.map(function(term){
        return '<td><strong lang="en">'+esc(term[0])+'</strong> <span lang="zh-CN">'+esc(term[1])+'</span></td>';
      });
      return '<tr>'+cells.join('')+'</tr>';
    }).join('');
    return '<div class="usd-comparison" lang="zh-CN">'+
      '<table><caption>OpenUSD 与 Omniverse 对照</caption><thead><tr>'+ 
      '<th scope="col" lang="en">OpenUSD</th><th scope="col" lang="en">Omniverse</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p><strong>OpenUSD</strong> 规定场景数据怎么描述、分层和合并。<strong>Omniverse</strong> 把这些数据用到具体的协作、渲染和仿真工作流里。</p>'+
      '<p>比如建筑师改布局、灯光师调灯，两人的修改可以通过 OpenUSD 分层保存。需要让其他工具看到改动时，再由平台和连接器负责同步所支持的数据。</p></div>';
  }

  function slideOpenUsdComparison(key) {
    if(key==='slide:intro:67'||key==='slide:graphics:80')return openUsdComparison();
    if(key==='slide:graphics:66'||key==='slide:graphics:72'){
      return '<a class="usd-comparison-link" href="'+slideURL('graphics',80,route.query.get('case'),route.query.get('question')||route.query.get('topic'))+'">到 PPT 第 80 页看 OpenUSD 与 Omniverse 对照</a>';
    }
    return '';
  }

  function lessonOpenUsdComparison(lesson, section) {
    if((lesson.id==='intro'&&section.id==='L14')||(lesson.id==='graphics'&&section.id==='L15'))return openUsdComparison();
    if(lesson.id==='graphics'&&section.id==='L13'){
      return '<a class="usd-comparison-link" href="'+lessonURL(lesson,'L15',route.query.get('focus')==='core'?'core':null)+'">跳到 OpenUSD 与 Omniverse 对照</a>';
    }
    return '';
  }

  var caseComparisons = arr(window.CASE_COMPARISONS);

  function comparisonURL(caseNumber, tableId) {
    var query = new URLSearchParams();
    if (caseNumber) query.set('case',caseNumber);
    if (tableId) query.set('table',tableId);
    return '#/lesson/compare'+(query.size?'?'+query.toString():'');
  }

  function comparisonFigure(table, heading, scope) {
    var label=heading?'compare-'+table.id+'-title'+(scope?'-'+scope.replace(':','-'):''):'';
    var header='<thead><tr>'+table.headers.map(function(cell){return '<th scope="col">'+fmt(cell)+'</th>';}).join('')+'</tr></thead>';
    var rows='<tbody>'+table.rows.map(function(row){
      var cells=row.slice(1).map(function(cell){return '<td>'+fmt(cell)+'</td>';}).join('');
      return '<tr><th scope="row">'+fmt(row[0])+'</th>'+cells+'</tr>';
    }).join('')+'</tbody>';
    var title=heading?'<'+heading+' id="'+label+'">'+esc(table.title)+'</'+heading+'>':'';
    var phrases=arr(table.phrases);
    var vocabulary=phrases.length?'<details class="study-comparison-phrases"><summary>英文答题短语</summary>'+
      '<table class="study-comparison-table"><thead><tr><th scope="col" lang="en">English</th><th scope="col">中文</th></tr></thead><tbody>'+
      phrases.map(function(pair){
        return '<tr><th scope="row" lang="en">'+esc(pair[0])+'</th><td>'+esc(pair[1])+'</td></tr>';
      }).join('')+'</tbody></table></details>':'';
    return '<div class="study-comparison" lang="zh-CN"'+(heading?' aria-labelledby="'+label+'"':'')+'>'+title+
      '<div class="study-comparison-scroll" tabindex="0" role="region" aria-label="'+esc(table.title)+'">'+
      '<table class="study-comparison-table'+(table.headers.length>3?' comparison-wide':'')+'">'+
      '<caption class="visually-hidden">'+esc(table.title)+'</caption>'+header+rows+'</table></div>'+
      '<p class="study-comparison-example"><strong>举个例子</strong> '+fmt(table.example)+'</p>'+
      (table.note?'<p class="study-comparison-note">'+fmt(table.note)+'</p>':'')+vocabulary+'</div>';
  }

  function comparisonReferences(key, type, collapsed) {
    var list=caseComparisons.filter(function(item){return arr(item[type]).indexOf(key)>-1;});
    if (!list.length) return '';
    return '<div class="study-comparison-embedded">'+list.map(function(item,index){
      var note='<a class="study-comparison-jump" href="'+comparisonURL(null,item.id)+'">在「Case 对比汇总」中查看</a>';
      var context=item.contextNotes&&item.contextNotes[key];
      if (context) note='<p class="study-comparison-note">'+fmt(context)+'</p>'+note;
      if (index === 0 && !collapsed) return comparisonFigure(item,type==='slides'?'h3':'h4',key)+note;
      return '<details class="study-comparison-more"><summary>'+esc(item.title)+'</summary>'+comparisonFigure(item)+note+'</details>';
    }).join('')+'</div>';
  }

  function comparisonSources(table) {
    var rootLinks=table.slides.map(function(key){
      var parts=key.split(':'),deck=deckBy(parts[0]);
      return sourceLink(parts[0],Number(parts[1]),null,null,deck.title_zh);
    });
    var lessonLinks=table.lessons.map(function(key){
      var parts=key.split(':'),l=lessonBy(parts[0]);
      var section=l.sections.find(function(s){return s.id===parts[1];});
      return '<a class="source-link" href="'+lessonURL(l,section.id)+'">讲义 · '+esc(section.title_zh)+'</a>';
    });
    return '<details class="comparison-sources"><summary>对应课件与讲义</summary>'+
      (table.evidence?'<p>'+fmt(table.evidence)+'</p>':'')+
      '<div class="source-pages">'+rootLinks.concat(lessonLinks).join('')+'</div></details>';
  }

  function comparisonChapter() {
    var active=caseBy(route.query.get('case'));
    var tableId=route.query.get('table');
    var list=caseComparisons.filter(function(table){return !active||table.cases.indexOf(active.case)>-1;});
    var options='<option value="'+comparisonURL()+'">全部 Case</option>'+cases.map(function(c){
      return '<option value="'+comparisonURL(c.case)+'"'+(active===c?' selected':'')+'>Case '+c.case+' · '+esc(caseTitle(c))+'</option>';
    }).join('');
    var cards=list.map(function(table){
      var labels=table.cases.map(function(n){return '<a href="'+comparisonURL(n,table.id)+'">Case '+n+'</a>';}).join('');
      return '<section class="comparison-card" id="compare-'+table.id+'" aria-labelledby="compare-'+table.id+'-title">'+comparisonFigure(table,'h2')+
        '<div class="comparison-card-links">'+labels+comparisonSources(table)+'</div></section>';
    }).join('');
    var index=list.map(function(table){
      return '<li><a href="'+comparisonURL(active&&active.case,table.id)+'"'+(tableId===table.id?' aria-current="location"':'')+'>'+esc(table.title)+'</a></li>';
    }).join('');
    return '<div class="page comparison-reader" lang="zh-CN">'+breadcrumb([{text:'连续讲义',href:'#/lessons'},{text:'Case 对比汇总'}])+
      '<div class="page-heading"><div><h1>Case 对比汇总</h1><p class="subheading">同一张表用相同的维度比较。看完表，再用下面的例子想一遍。</p></div></div>'+
      '<div class="comparison-filter"><label for="comparison-case">按 Case 看</label><select id="comparison-case" data-topic-switch>'+options+'</select>'+
      '<span class="small muted">'+list.length+' 张表</span>'+(active?'<a href="'+qaURL(active)+'">看本案原文与问答</a>':'')+'</div>'+
      '<div class="comparison-layout"><article class="comparison-cards">'+cards+'</article>'+ 
      '<aside class="comparison-index"><details'+(window.matchMedia('(min-width: 1101px)').matches?' open':'')+'><summary>本页对照表</summary><ol>'+index+'</ol></details></aside></div></div>';
  }

  function slideTutoringPanel(tutoring, lessonCompanion, key) {
    var note = '<details class="reader-disclosure note-disclosure"'+(state.notes[key]?' open':'')+'><summary>本页笔记</summary>'+noteField(key,'本页笔记')+'</details>';
    return '<aside class="slide-guide slide-tutoring" aria-label="本页讲解" lang="zh-CN">'+
      '<h2>这页怎么理解</h2>'+
      '<div class="slide-tutoring-prose">'+paragraphs(tutoring.paragraphs)+'</div>'+
      (tutoring.summary?'<p class="slide-tutoring-summary">'+fmt(tutoring.summary)+'</p>':'')+
      slideOpenUsdComparison(key)+comparisonReferences(key.slice('slide:'.length),'slides')+
      '<div class="slide-tutoring-tools">'+lessonCompanion+note+'</div></aside>';
  }
  function slidePage(id,p) {
    var deck=deckBy(id),number=Number(p);
    if(!deck||!Number.isInteger(number)||number<1||number>deck.pages)return libraryPage();
    var lesson=lessonBy(id),section=lesson&&lesson.sections.find(function(item){return item.pages.includes(number);});
    var companion=lesson?'<a class="button" href="'+lessonURL(lesson,section&&section.id)+'">读这节复习讲义</a>':'';
    return '<div class="page">'+breadcrumb([{text:'课程资料入口',href:'#/library'},{text:deck.title_zh}])+
      '<div class="page-heading"><div><h1>'+esc(deck.title_zh)+'</h1><p class="subheading">'+esc(deck.file)+' · 第 '+number+' 页</p></div></div>'+
      '<p>这是课程资料的页码索引。拥有课程访问权限的读者，可在 LEARN@PolyU 打开自己的课件页码。</p>'+
      '<div class="row wrap space"><a class="button primary" href="https://learn.polyu.edu.hk/" target="_blank" rel="noopener">打开 LEARN@PolyU</a>'+companion+'</div>'+
      comparisonReferences(id+':'+number,'slides')+'</div>';
  }
  function lessonBy(id) { return lessons.find(function(l){return l.id===id;}); }
  function lessonURL(l,section,focus) { return '#/lesson/'+encodeURIComponent(l.id)+(section||focus?'?'+(section?'section='+encodeURIComponent(section):'')+(section&&focus?'&':'')+(focus?'focus='+focus:''):''); }
  function lessonSource(l,p,section,label) { return '<a class="source-link lesson-source" href="#/slide/'+encodeURIComponent(l.deck)+'/'+p+'?lesson='+encodeURIComponent(l.id)+(section?'&section='+encodeURIComponent(section):'')+'" target="_blank" rel="noopener">'+esc(label||'第 '+p+' 页')+' '+icon('external')+'</a>'; }
  function pageRange(pages) { return pages.length?(pages[0]===pages[pages.length-1]?'第 '+pages[0]+' 页':'第 '+pages[0]+'–'+pages[pages.length-1]+' 页'):''; }
  function lessonRelated(l,s) {
    var out=[];cases.forEach(function(c){arr(c.topics).forEach(function(t){
      if(arr(t.sources).some(function(src){return sourceDeck(src)===l.deck&&arr(src.pages).some(function(p){return s.pages.indexOf(p)>-1;});}))out.push({c:c,t:t});
    });});return out;
  }
  function lessonLearned(l) { return l.sections.filter(function(s){return state.learned['lesson:'+l.id+':'+s.id];}).length; }

  function examPlanPage() {
    return '<div class="page exam-plan-page">'+breadcrumb([{text:'考前路线'}])+
      '<div class="page-heading"><div><h1>用案例练会怎么解释</h1><p class="subheading">先理解概念，再合上讲义，用自己的话答。</p></div></div>'+
      '<ol class="outline"><li>在「Case 五类复习」选择一组，先说清定义，再解释它怎样运作。</li>'+
      '<li>用一条具体的案例线索说明为什么该用这个方法，并写出一个限制。</li>'+
      '<li>需要比较时，把两种方案按相同标准逐项比较。完成后用参考答案核对自己的因果链。</li></ol>'+
      '<div class="row wrap space"><a class="button primary" href="'+caseGroupURL()+'">开始五类复习</a>'+
      '<a class="button" href="#/practice">练短题</a><a class="button" href="#/exam/1">练综合题</a></div></div>';
  }
  function lessonsPage() {
    return '<div class="page lessons-index">'+breadcrumb([{text:'按课讲义'}])+'<div class="page-heading"><div><h1>按课读连续讲义</h1><p class="subheading">按章节理解整套 PPT，沿编号梳理每节的概念与原理</p></div><a class="button primary" href="#/exam-plan">只想集中备考，从这里开始</a></div><div class="lesson-overview"><p>打开一套课件后，可从头读，也可以从目录跳到一节。每节末尾有知识总结和对应页码。</p></div><section class="comparison-entry"><div><h2>Case 对比汇总</h2><p>按案例查术语对照、白话例子和对应 PPT 页。</p></div><a class="button primary" href="'+comparisonURL()+'">查看对照表</a></section><div class="lesson-list">'+lessons.map(function(l,i){var d=deckBy(l.deck);return '<article class="lesson-list-row"><div class="lesson-order">'+String(i+1).padStart(2,'0')+'</div><div><h2><a href="'+lessonURL(l)+'">'+esc(l.title_zh)+'</a></h2><p>'+esc(l.subtitle_zh)+'</p><div class="small muted">'+esc(d?d.file:l.deck)+' · '+(d?d.pages:'')+' 页 · '+l.sections.length+' 节讲解 · 已读 '+lessonLearned(l)+' / '+l.sections.length+'</div></div><div class="row wrap"><a class="button primary" href="'+lessonURL(l)+'">完整讲义</a><a class="button" href="'+lessonURL(l,null,'core')+'">核心概念</a></div></article>';}).join('')+'</div>'+footer()+'</div>';
  }
  function lessonChapterURL(l,index,focus) {
    return '#/lesson/'+encodeURIComponent(l.id)+'?chapter='+encodeURIComponent(index)+(focus?'&focus='+focus:'');
  }

  function lessonChapters(l,layout,core) {
    var chapters = layout.chapters || [{title:'全课讲解',lead:'',sections:l.sections.map(function(s){return s.id;})}];
    return chapters.map(function(chapter,chapterIndex){
      var sections = chapter.sections.map(function(id,sectionIndex){
        return {data:l.sections.find(function(s){return s.id===id;}),number:(chapterIndex+1)+'.'+(sectionIndex+1)};
      });
      var shown = sections.filter(function(section){return !core||section.data.role==='core';});
      var pages = [].concat.apply([],shown.map(function(section){return section.data.pages;}));
      return {number:chapterIndex+1,title:chapter.title,lead:chapter.lead,sections:shown,pages:pages};
    }).filter(function(chapter){return chapter.sections.length;});
  }

  function lessonSectionSources(l,s) {
    return '<div class="manual-section-sources">'+lessonSource(l,s.pages[0],s.id,'打开 PPT 第 '+s.pages[0]+' 页')+
      (s.pages.length>1?'<details><summary>其余对应页</summary><div class="source-pages">'+s.pages.slice(1).map(function(page){return lessonSource(l,page,s.id);}).join('')+'</div></details>':'')+'</div>';
  }

  function lessonPracticeDetails(l,s) {
    var related=lessonRelated(l,s);
    if(!arr(s.terms).length&&!s.check&&!s.exam_focus_zh&&!related.length)return '';
    return '<details class="manual-reference"><summary>术语与复习</summary>'+
      (arr(s.terms).length?'<dl class="manual-terms">'+s.terms.map(function(term){
        return '<div><dt><strong><span lang="en">'+esc(term.en)+'</span>（'+esc(term.zh)+'）</strong></dt><dd>'+fmt(term.explain_zh)+'</dd></div>';
      }).join('')+'</dl>':'')+
      (s.exam_focus_zh?'<p class="manual-note"><strong>答题时怎么用</strong> '+fmt(s.exam_focus_zh)+'</p>':'')+
      (s.check?'<details class="lesson-check"><summary>自测　'+fmt(s.check.question_zh)+'</summary><p>'+fmt(s.check.answer_zh)+'</p></details>':'')+
      (related.length?'<details class="lesson-case-links"><summary>关联 Case（'+related.length+'）</summary><div class="source-pages">'+related.map(function(r){
        return '<a class="source-link" href="'+topicURL(r.c,r.t)+'">Case '+r.c.case+' · '+esc(topicTitle(r.t))+'</a>';
      }).join('')+'</div></details>':'')+'</details>';
  }

  function lessonSection(l,entry,pointTitles) {
    var s=entry.data,key='lesson:'+l.id+':'+s.id,learned=!!state.learned[key];
    var points=arr(s.paragraphs_zh).map(function(p,index){
      var title=pointTitles[index];
      return '<li class="manual-point"><div class="manual-point-body">'+
        (title?'<h4>'+esc(title)+'</h4>':'')+'<p>'+fmt(p)+'</p></div></li>';
    }).join('');
    return '<section class="lesson-section manual-section" id="lesson-'+esc(s.id)+'" aria-labelledby="title-'+esc(s.id)+'">'+
      '<header class="manual-section-header"><div><h3 id="title-'+esc(s.id)+'"><span>'+esc(entry.number)+'</span> '+esc(s.title_zh)+'</h3>'+
      '<p class="manual-section-pages">'+esc(pageRange(s.pages))+'</p></div>'+
      '<button class="lesson-learn'+(learned?' selected':'')+'" data-action="learn" data-key="'+key+'" aria-pressed="'+learned+'">'+icon('check')+(learned?'已读懂':'标记读懂')+'</button></header>'+
      (s.lead_zh?'<p class="manual-section-lead">'+fmt(s.lead_zh)+'</p>':'')+
      '<ol class="manual-points">'+points+'</ol>'+
      (arr(s.flow).length?'<ol class="lesson-flow manual-flow" aria-label="工作流程">'+s.flow.map(function(step){return '<li>'+fmt(step)+'</li>';}).join('')+'</ol>':'')+
      (s.example_zh?'<p class="manual-note"><strong>举个例子</strong> '+fmt(s.example_zh)+'</p>':'')+
      (s.distinction_zh?'<p class="manual-note"><strong>容易混淆的地方</strong> '+fmt(s.distinction_zh)+'</p>':'')+
      (s.recap_zh?'<div class="manual-recap"><h4>本节要点</h4><p>'+fmt(s.recap_zh)+'</p></div>':'')+
      lessonOpenUsdComparison(l,s)+comparisonReferences(l.id+':'+s.id,'lessons')+lessonSectionSources(l,s)+lessonPracticeDetails(l,s)+'</section>';
  }

  function lessonContents(l,chapters,focus,selectedSection,selectedChapter) {
    var isWide=window.matchMedia('(min-width: 1041px)').matches;
    return '<aside class="lesson-toc manual-toc"><details'+(isWide?' open':'')+'><summary>本课目录</summary><nav aria-label="本课目录">'+
      chapters.map(function(ch){
        var here=String(ch.number)===selectedChapter?' aria-current="location"':'';
        var link='<a class="manual-chapter-link" href="'+lessonChapterURL(l,ch.number,focus)+'"'+here+'><span>'+ch.number+'</span><strong>'+esc(ch.title)+'</strong></a>';
        return '<div class="manual-toc-group">'+link+'<ul>'+ch.sections.map(function(entry){
          var s=entry.data, active=s.id===selectedSection?' aria-current="location"':'';
          return '<li><a href="'+lessonURL(l,s.id,focus)+'"'+active+'><span>'+entry.number+'</span><strong>'+esc(s.title_zh)+'</strong></a></li>';
        }).join('')+'</ul></div>';
      }).join('')+'</nav></details></aside>';
  }

  function lessonPage(id) {
    if(id==='compare')return comparisonChapter();
    var l=lessonBy(id);
    if(!l)return notFound('找不到这份讲义');
    var d=deckBy(l.deck),core=route.query.get('focus')==='core',focus=core?'core':null;
    var layout=(window.LECTURE_NOTES.structure||{})[l.id]||{};
    var chapters=lessonChapters(l,layout,core),sectionId=route.query.get('section'),chapterId=route.query.get('chapter');
    var hasCoreChapter=lessonChapters(l,layout,true).some(function(c){return String(c.number)===chapterId;});
    var hasCoreSection=l.sections.some(function(s){return s.id===sectionId&&s.role==='core';});
    var fullLink=sectionId?lessonURL(l,sectionId):chapterId?lessonChapterURL(l,chapterId):lessonURL(l);
    var coreLink=hasCoreSection?lessonURL(l,sectionId,'core'):hasCoreChapter?lessonChapterURL(l,chapterId,'core'):lessonURL(l,null,'core');
    return '<div class="page lesson-reader manual-reader" lang="zh-CN">'+
      breadcrumb([{text:'连续讲义',href:'#/lessons'},{text:l.title_zh}])+
      '<div class="page-heading"><div><h1>'+esc(l.title_zh)+'</h1><p class="subheading">'+esc(l.subtitle_zh)+'</p></div>'+ 
      '<button data-action="print-lesson">打印 / 保存 PDF</button></div>'+
      '<div class="manual-view-switch" aria-label="讲义阅读范围">'+
      '<a class="button '+(!core?'selected':'')+'" href="'+esc(fullLink)+'"'+(!core?' aria-current="page"':'')+'>完整讲义</a>'+
      '<a class="button '+(core?'selected':'')+'" href="'+esc(coreLink)+'"'+(core?' aria-current="page"':'')+'>核心概念</a>'+
      '<span>'+esc(d?d.file:l.deck)+(d?' · '+d.pages+' 页':'')+'</span></div>'+
      '<div class="manual-layout">'+lessonContents(l,chapters,focus,sectionId,chapterId)+'<article class="manual-article">'+
      '<div class="manual-overview">'+paragraphs(l.overview_zh)+
      (arr(l.goals_zh).length?'<details class="manual-reference"><summary>这一课要掌握什么</summary><ul>'+l.goals_zh.map(function(goal){return '<li>'+fmt(goal)+'</li>';}).join('')+'</ul></details>':'')+'</div>'+
      chapters.map(function(chapter){
        return '<section class="manual-chapter" id="lesson-chapter-'+chapter.number+'" aria-labelledby="chapter-title-'+chapter.number+'">'+
          '<header class="manual-chapter-heading"><h2 id="chapter-title-'+chapter.number+'"><span>'+chapter.number+'</span> '+esc(chapter.title)+'</h2>'+
          (chapter.lead?'<p>'+fmt(chapter.lead)+'</p>':'')+'</header>'+
          chapter.sections.map(function(entry){return lessonSection(l,entry,arr(layout.points&&layout.points[entry.data.id]));}).join('')+'</section>';
      }).join('')+
      '<section class="manual-whole-recap"><h2>把整课连起来</h2><ol>'+arr(l.recap_zh).map(function(x){return '<li>'+fmt(x)+'</li>';}).join('')+'</ol><p>'+fmt(l.connections_zh)+'</p></section>'+
      noteField('lesson:'+l.id,'这课的疑问与笔记')+'<div class="row wrap space"><a class="button" href="#/lessons">返回全部讲义</a><a class="button" href="#/exam-plan">考前路线</a></div></article></div>'+footer()+'</div>';
  }

  function buildSearchIndex() {
    var out=[];qaCases.forEach(function(x){var c=caseBy(x.case);arr(x.questions).forEach(function(q){out.push({kind:'核心问答 · Case '+c.case,title:q.q_zh+' '+q.q_en,text:JSON.stringify(q.answer),href:qaURL(c,q)});});});cases.forEach(function(c){out.push({kind:'案例 '+c.case,title:caseTitle(c)+' '+(c.title_en||''),text:arr(c.original_en).join(' ')+' '+arr(c.translation_zh).join(' '),href:'#/case/'+c.case});arr(c.topics).forEach(function(t){out.push({kind:'知识点 · 案例 '+c.case+' / '+t.id,title:topicTitle(t)+' '+(t.title_en||''),text:[t.definition_zh,arr(t.teach_zh).join(' '),arr(t.teach_en).join(' '),t.core_en,t.core_zh,t.application_zh,t.exam_angle_zh,JSON.stringify(t.exam_points||[]),arr(t.keywords).join(' ')].join(' '),href:'#/case/'+c.case+'?topic='+t.id});});});
    Object.keys(slides).forEach(function(k){var s=slides[k],d=deckBy(s.deck),g=s.guide||{},tutor=slideTutoring[k];out.push({kind:'课件 · '+(d?d.title_zh:s.deck)+' · 第 '+s.page+' 页',title:(s.title_zh||'')+' '+(s.title_en||''),text:[d&&d.file,s.deck+' '+s.page,tutor&&arr(tutor.paragraphs).join(' '),arr(g.explain_zh).join(' '),arr(g.explain_en).join(' '),g.read_visual_zh,JSON.stringify(g.terms||[])].join(' '),href:slideURL(s.deck,s.page),blank:true});});
    arr(D.supplements).forEach(function(t,i){out.push({kind:'补充概念',title:t.title_zh||t.title_en||'',text:JSON.stringify(t),href:'#/supplement/'+t.id});});
    lessons.forEach(function(l){l.sections.forEach(function(s){out.push({kind:'按课讲义 · '+l.title_zh,title:s.title_zh,text:[s.lead_zh,arr(s.paragraphs_zh).join(' '),JSON.stringify(s.terms),s.example_zh,s.recap_zh,s.exam_focus_zh].join(' '),href:lessonURL(l,s.id)});});});
    exams.forEach(function(e){out.push({kind:'20 分综合练习 · 案例 '+e.case,title:e.title_zh||'案例 '+e.case+' 综合练习',text:JSON.stringify(e.questions||[]),href:'#/exam/'+e.case});});
    caseComparisons.forEach(function(table){out.push({kind:'Case 对比汇总',title:table.title,text:[JSON.stringify(table.headers),JSON.stringify(table.rows),table.example,table.note,JSON.stringify(table.phrases)].join(' '),href:comparisonURL(null,table.id)});});
    caseGroups.forEach(function(group){
      out.push({kind:'Case 五类复习',title:group.title+' '+group.english,text:[group.summary,JSON.stringify(group.terms),JSON.stringify(group.questions)].join(' '),href:caseGroupURL(group)});
      group.concepts.forEach(function(term){
        var explanation=caseGroupConcepts[group.id]&&caseGroupConcepts[group.id][term.id];
        if(explanation)out.push({kind:'Case 五类复习 · '+group.title,title:term.name+' '+term.label,text:JSON.stringify(explanation),href:caseGroupURL(group,term)});
      });
    });
    return out;
  }
  function highlight(s,q) { var a=String(s),pos=a.toLowerCase().indexOf(q.toLowerCase());if(pos<0)return esc(a);return esc(a.slice(0,pos))+'<mark>'+esc(a.slice(pos,pos+q.length))+'</mark>'+esc(a.slice(pos+q.length)); }
  function snippet(text,q) { var t=String(text).replace(/\*\*/g,''),p=t.toLowerCase().indexOf(q.toLowerCase()),start=Math.max(0,p-55);return (start?'…':'')+highlight(t.slice(start,start+200),q)+(t.length>start+200?'…':''); }
  function searchPage() {
    var q=(route.query.get('q')||'').trim();if(!searchIndex)searchIndex=buildSearchIndex();
    var words=q.toLowerCase().split(/\s+/).filter(Boolean),list=q?searchIndex.map(function(x){var txt=(x.title+' '+x.kind+' '+x.text).toLowerCase(),score=words.reduce(function(n,w){return n+(x.title.toLowerCase().indexOf(w)>-1?10:0)+(x.kind.toLowerCase().indexOf(w)>-1?3:0);},0);return {item:x,match:words.every(function(w){return txt.indexOf(w)>-1;}),score:score};}).filter(function(x){return x.match;}).sort(function(a,b){return b.score-a.score;}):[];
    var exactPage=q.match(/^(w\d{1,2}|intro|graphics|engine|xr|cases|teacher)\s*[:： /第-]\s*(\d{1,3})\s*页?$/i);
    if(exactPage){var exactHref=slideURL(exactPage[1].toLowerCase(),+exactPage[2]);list=searchIndex.filter(function(x){return x.href===exactHref;}).map(function(x){return {item:x,match:true,score:100};});}
    return '<div class="page">'+breadcrumb([{text:'课程复习',href:'#/home'},{text:'搜索'}])+'<div class="page-heading"><div><h1>搜索学习资料</h1><p class="subheading">'+(q?'“'+esc(q)+'” · '+list.length+' 个结果':'输入概念、英文术语、案例情节或课件页码')+'</p></div></div><form id="search-page" class="filterbar"><label class="grow"><span class="visually-hidden">搜索词</span><input name="q" type="search" value="'+esc(q)+'" placeholder="例如 digital twin、校准、W10 14" style="width:min(540px,100%)"></label><button class="primary" type="submit">'+icon('search')+'搜索</button></form><div class="search-results">'+list.map(function(x){var r=x.item;return '<a class="search-result" href="'+esc(r.href)+'"'+(r.blank?' target="_blank" rel="noopener"':'')+'><div class="kind">'+esc(r.kind)+(r.blank?' · 新标签页':'')+'</div><h2>'+highlight(r.title,q)+(r.blank?' '+icon('external'):'')+'</h2><p>'+snippet(r.text,q)+'</p></a>';}).join('')+'</div>'+(!list.length?'<div class="empty"><h2>'+(q?'没有找到对应内容':'从一个关键词开始')+'</h2><p>'+(q?'试试较短的中文词、英文术语，或使用空格组合课件编号与页码。':'可检索全部案例、讲解、核心表达、考查角度与原课件页。')+'</p></div>':'')+'</div>';
  }
  function resolveKey(k) {
    var p=k.split(':'),c,t,s,d;if(p[0]==='case'){c=caseBy(p[1]);return c?{title:'案例 '+c.case+' '+caseTitle(c),href:'#/case/'+c.case}:null;}
    if(p[0]==='topic'){c=p[1]==='supplement'?supplementCase():caseBy(p[1]);t=topicBy(c,p[2]);return t?{title:(c.case==='supplement'?'补充概念':'案例 '+c.case)+' / '+t.id+' '+topicTitle(t),href:topicURL(c,t)}:null;}
    if(p[0]==='slide'){s=slides[p[1]+':'+p[2]];d=deckBy(p[1]);return s?{title:(d?d.title_zh:p[1])+' 第'+p[2]+'页 · '+(s.title_zh||s.title_en||''),href:slideURL(p[1],p[2]),blank:true}:null;}
    if(p[0]==='lesson'){var l=lessonBy(p[1]),sec=l&&l.sections.find(function(x){return x.id===p[2];});return l?{title:l.title_zh+(sec?' / '+sec.title_zh:' · 本课笔记'),href:lessonURL(l,sec&&sec.id)}:null;}
    if(p[0]==='exam')return {title:'案例 '+p[1]+' 综合题 '+(p[2]||''),href:'#/exam/'+p[1]};return null;
  }
  function reviewPage() {
    var mode=route.query.get('view')||'bookmarks',source=mode==='notes'?state.notes:mode==='learned'?state.learned:mode==='review'?state.checks:state.bookmarks;
    var keys=Object.keys(source).filter(function(k){return source[k]&&(mode!=='review'||source[k]==='review')&&resolveKey(k);});
    return '<div class="page">'+breadcrumb([{text:'我的复习'}])+'<div class="page-heading"><div><h1>我的复习</h1><p class="subheading">把记住的内容和仍有疑问的地方留下来</p></div><div class="heading-actions"><button data-action="export">'+icon('download')+'导出进度与笔记</button><button data-action="import">导入</button></div></div><div class="review-summary"><div><strong>'+Object.keys(state.learned).filter(function(k){return state.learned[k];}).length+'</strong><span>已学内容与讲义章节</span></div><div><strong>'+Object.keys(state.bookmarks).filter(function(k){return state.bookmarks[k];}).length+'</strong><span>收藏内容</span></div><div><strong>'+Object.keys(state.notes).filter(function(k){return String(state.notes[k]).trim();}).length+'</strong><span>本地笔记</span></div><div><strong>'+Object.keys(state.checks).filter(function(k){return state.checks[k]==='review';}).length+'</strong><span>还需复习</span></div></div><div class="tabs">'+[['bookmarks','我的收藏'],['notes','我的笔记'],['learned','已学知识点'],['review','还需复习']].map(function(v){return '<a class="tab '+(mode===v[0]?'active':'')+'" href="#/review?view='+v[0]+'">'+v[1]+'</a>';}).join('')+'</div>'+keys.map(function(k){var r=resolveKey(k);return '<article class="review-row"><div class="grow"><h3><a href="'+esc(r.href)+'"'+(r.blank?' target="_blank" rel="noopener"':'')+'>'+esc(r.title)+'</a></h3>'+(mode==='notes'?'<p>'+esc(state.notes[k])+'</p>':'')+(mode==='review'?'<p class="small">回看定义、机制与案例应用，再试着独立回答。</p>':'')+'</div>'+(mode==='bookmarks'?'<button data-action="bookmark" data-key="'+esc(k)+'">取消收藏</button>':'')+'</article>';}).join('')+(!keys.length?'<div class="empty"><h2>'+({bookmarks:'还没有收藏',notes:'还没有笔记',learned:'还没有标记已学',review:'目前没有待复习标记'}[mode])+'</h2><p>阅读知识点时可以收藏、标记已学并记录笔记；练习后可标记“还需复习”。</p><a href="#/home">选择一个案例开始</a></div>':'')+'<div class="info-panel space"><p>资料和笔记都保留在你的设备上。不同浏览器的保存空间可能不同；更新、移动文件夹或清理浏览器前，请先导出 JSON 备份。</p><p>导入会合并收藏、已学状态、笔记与草稿；同一条记录以导入文件内容为准。</p></div>'+footer()+'</div>';
  }
  function notFound(message) { return '<div class="page"><div class="empty"><h1>'+esc(message)+'</h1><p>可从课程首页或课件目录重新选择资料。</p><div class="row space"><a class="button primary" href="#/home">回到课程首页</a><a class="button" href="#/library">课件目录</a></div></div></div>'; }
  function render() {
    route=parseRoute();menuOpen=false;var kind=route.parts[0]||'home',html;
    if(kind==='case-groups')html=caseGroupPage(route.parts[1]);
    else if(kind==='lessons')html=lessonsPage();else if(kind==='lesson')html=lessonPage(route.parts[1]);else if(kind==='exam-plan')html=examPlanPage();else if(kind==='case-qa')html=conciseCasePage(route.parts[1]);else if(kind==='case')html=casePage(route.parts[1]);else if(kind==='supplement')html=supplementPage(route.parts[1]);else if(kind==='practice')html=practicePage();else if(kind==='exam')html=examPage(route.parts[1]);else if(kind==='library')html=libraryPage();else if(kind==='slide')html=slidePage(route.parts[1],route.parts[2]);else if(kind==='search')html=searchPage();else if(kind==='review')html=reviewPage();else html=homePage();
    app.innerHTML=shell(html);
    document.title=(kind==='lesson'&&route.parts[1]==='compare'?'Case 对比汇总':(kind==='case'||kind==='case-qa')&&caseBy(route.parts[1])?caseTitle(caseBy(route.parts[1])):kind==='slide'?'课件第 '+route.parts[2]+' 页':(kind==='lesson'&&lessonBy(route.parts[1])?lessonBy(route.parts[1]).title_zh:({lessons:'按课讲义','exam-plan':'考前路线','case-groups':'Case 五类复习',practice:'练习',exam:'综合练习',library:'课件资料库',review:'我的复习',search:'搜索'}[kind]||'课程复习')))+' · COMP5140';
    if(lastRoute!==location.hash){window.scrollTo(0,0);lastRoute=location.hash;}
    if(kind==='case-groups'&&route.query.has('concept')){
      var conceptHeading=document.getElementById('group-concept-heading');
      if(conceptHeading){
        conceptHeading.focus({preventScroll:true});
        document.getElementById('group-concepts').scrollIntoView({block:'start'});
      }
    }
    if(kind==='case-qa'&&route.query.get('question'))requestAnimationFrame(function(){var q=qaBy(caseBy(route.parts[1]),route.query.get('question'));if(q)cqScroll('#cq-question-'+q.id,true);});
    var si=document.getElementById('slide-image');if(si)si.addEventListener('error',function(){si.parentNode.innerHTML='<div class="image-error"><strong>原页图片未能打开</strong><p>请确认已完整解压 ZIP，assets 文件夹与 index.html 在同一目录。可继续阅读右侧讲解，或从课件目录重新打开本页。</p></div>';});
    if(kind==='lesson'){
      var section=route.query.get('section'),chapter=route.query.get('chapter');
      var comparison=route.parts[1]==='compare'&&route.query.get('table');
      var targetId=comparison?'compare-'+comparison:section?'lesson-'+section:chapter?'lesson-chapter-'+chapter:'';
      var locationTarget=targetId&&document.getElementById(targetId);
      if(locationTarget)locationTarget.scrollIntoView({block:'start'});
    }
    if(kind==='home'&&route.query.has('supplement')){var su=document.getElementById('supplement-'+route.query.get('supplement'));if(su){su.open=true;su.scrollIntoView();}}
    /* Focused knowledge-point pages already begin with the selected topic. */
  }
  function refreshAction(el, map, key, onLabel, offLabel, ic) { el.classList.toggle('selected',!!map[key]);el.setAttribute('aria-pressed',!!map[key]);if(onLabel)el.innerHTML=icon(ic)+(map[key]?onLabel:offLabel); }
  function exportState() { var payload=Object.assign({},state,{exportedAt:new Date().toISOString(),course:'COMP5140',dataVersion:D.version||1}),blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='COMP5140-我的复习-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},3000);toast('已导出进度、收藏、笔记与答案草稿'); }
  function openLightbox() { var s=slides[route.parts[1]+':'+route.parts[2]];if(!s)return;var modal=document.createElement('div');modal.className='lightbox';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','放大阅读课件');modal.innerHTML='<div class="lightbox-bar"><span>课件原图 · 滚动查看细节</span><div class="row"><button data-action="lightbox-scale">切换原尺寸</button><button data-action="lightbox-close" aria-label="关闭大图">'+icon('close')+'关闭</button></div></div><div class="lightbox-scroll"><img src="'+esc(s.image)+'" alt="'+esc(s.title_en||s.title_zh||'课件页码')+'"></div>';document.body.appendChild(modal);document.body.classList.add('no-scroll');modal.querySelector('[data-action="lightbox-close"]').focus(); }
  function closeLightbox() { var m=document.querySelector('.lightbox');if(m){m.remove();document.body.classList.remove('no-scroll');var im=document.getElementById('slide-image');if(im)im.focus();} }
  function openCaseReader(caseId,topicId) {
    if(document.querySelector('.case-reader-dialog'))return;
    var c=caseBy(caseId),t=topicBy(c,topicId);if(!c)return;
    var application=t&&(window.SENTENCE_DATA&&window.SENTENCE_DATA.applications||{})[topicKey(c,t)],relevant=arr(application&&application.paragraphs).map(Number),zh=arr(c.translation_zh);
    caseReaderScroll=window.scrollY;caseReaderReturnFocus=document.activeElement;
    var modal=document.createElement('div');modal.className='case-reader-dialog';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','case-reader-title');
    modal.innerHTML='<button class="case-reader-backdrop" data-action="case-reader-close" aria-label="关闭 Case 原文" tabindex="-1"></button><section class="case-reader-panel"><header class="case-reader-header"><div><p class="small muted">Case '+esc(c.case)+(t?' · '+esc(t.id)+' '+esc(topicTitle(t)):'')+'</p><h2 id="case-reader-title">'+esc(caseTitle(c))+'</h2></div><button data-action="case-reader-close" aria-label="关闭原文并返回讲解">'+icon('close')+'关闭</button></header><div class="case-reader-body">'+(relevant.length?'<p class="case-reader-hint">已标出本知识点对应段落，可继续阅读完整 Case。</p>':'')+arr(c.original_en).map(function(p,i){var highlight=relevant.indexOf(i+1)>-1;return '<section class="case-reader-paragraph'+(highlight?' is-relevant':'')+'" data-paragraph="'+(i+1)+'"><div class="case-paragraph-label">第 '+(i+1)+' 段'+(highlight?' · 对应当前知识点':'')+'</div><p lang="en">'+fmt(p)+'</p><p lang="zh-CN">'+fmt(zh[i]||'')+'</p></section>';}).join('')+'</div></section>';
    document.body.appendChild(modal);document.body.classList.add('no-scroll');
    modal.querySelector('.case-reader-header button').focus({preventScroll:true});
    var selected=modal.querySelector('.is-relevant'),body=modal.querySelector('.case-reader-body');if(selected)body.scrollTop=Math.max(0,selected.offsetTop-16);
  }
  function closeCaseReader() {
    var modal=document.querySelector('.case-reader-dialog');if(!modal)return;
    modal.remove();document.body.classList.remove('no-scroll');window.scrollTo(0,caseReaderScroll);
    if(caseReaderReturnFocus&&caseReaderReturnFocus.isConnected)caseReaderReturnFocus.focus({preventScroll:true});
  }
  document.addEventListener('click',function(e){
    var el=e.target.closest('[data-action]');if(!el)return;var a=el.dataset.action,k=el.dataset.key;
    if(a==='cq-scroll-case')cqScroll('#cq-case-start');
    else if(a==='cq-scroll-questions')cqScroll('#cq-questions');
    else if(a==='cq-back-clue'){document.querySelectorAll('.cq-clue.is-returned').forEach(function(x){x.classList.remove('is-returned');});var para=document.getElementById('cq-paragraph-'+el.dataset.paragraph);if(para){para.scrollIntoView({block:'start'});var clue=arr(Array.from(para.querySelectorAll('.cq-clue'))).find(function(x){return x.getAttribute('href').endsWith('question='+el.dataset.question);});if(clue){clue.classList.add('is-returned');clue.focus({preventScroll:true});}}}
    else if(a==='menu'){menuOpen=!menuOpen;var rail=document.querySelector('.sidebar');rail.classList.toggle('open',menuOpen);document.querySelector('.menu-toggle').setAttribute('aria-expanded',menuOpen);var bg=document.querySelector('.sidebar-backdrop');if(menuOpen&&!bg){bg=document.createElement('button');bg.className='sidebar-backdrop';bg.dataset.action='menu';bg.setAttribute('aria-label','关闭导航');app.appendChild(bg);}else if(bg)bg.remove();}
    else if(a==='bookmark'){if(state.bookmarks[k])delete state.bookmarks[k];else state.bookmarks[k]=true;persist();if(route.parts[0]==='review')render();else refreshAction(el,state.bookmarks,k,k.indexOf('case:')===0?'已收藏':k.indexOf('slide:')===0?'已收藏本页':null,k.indexOf('case:')===0?'收藏案例':'收藏本页','star');toast(state.bookmarks[k]?'已加入收藏':'已取消收藏');}
    else if(a==='learn'){var learnPosition=window.scrollY;if(state.learned[k])delete state.learned[k];else state.learned[k]=true;persist();render();window.scrollTo(0,learnPosition);var learnButton=document.querySelector('[data-action="learn"][data-key="'+k+'"]');if(learnButton)learnButton.focus({preventScroll:true});toast(state.learned[k]?'已标记为学会':'已取消已学标记');}
    else if(a==='check'){state.checks[k]=state.checks[k]===el.dataset.value?null:el.dataset.value;persist();el.parentNode.querySelectorAll('[data-action="check"]').forEach(function(b){var yes=state.checks[k]===b.dataset.value;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',yes);});toast(state.checks[k]==='understood'?'已记录：已经理解':state.checks[k]==='review'?'已记录：还需复习':'已清除自检标记');}
    else if(a==='case-reader')openCaseReader(el.dataset.case,el.dataset.topic);
    else if(a==='case-reader-close')closeCaseReader();
    else if(a==='print-lesson')window.print();
    else if(a==='export')exportState();else if(a==='import')document.getElementById('import-file').click();
    else if(a==='language'){var pos=window.scrollY;state.language=el.dataset.value;persist();render();window.scrollTo(0,pos);}
    else if(a==='zoom-in'||a==='zoom-out'||a==='zoom-reset'){zoom=a==='zoom-reset'?100:Math.max(50,Math.min(300,zoom+(a==='zoom-in'?25:-25)));var im=document.getElementById('slide-image');if(im)im.style.width=zoom+'%';var zv=document.querySelector('.zoom-value');if(zv)zv.textContent=zoom+'%';}
    else if(a==='lightbox')openLightbox();else if(a==='lightbox-close')closeLightbox();else if(a==='lightbox-scale'){var im2=document.querySelector('.lightbox img');var natural=im2.dataset.natural!=='true';im2.dataset.natural=natural;im2.style.width=natural?'auto':'100%';im2.style.minWidth=natural?'0':'70%';el.textContent=natural?'适应屏幕':'切换原尺寸';}
  });
  document.addEventListener('click',function(e){var link=e.target.closest('a.cq-clue,.cq-question-links a');if(link&&link.getAttribute('href')===location.hash){e.preventDefault();var q=qaBy(caseBy(route.parts[1]),route.query.get('question'));if(q)cqScroll('#cq-question-'+q.id,true);}});
  document.addEventListener('submit',function(e){var f=e.target;if(!f.id)return;e.preventDefault();var fd=new FormData(f),params=new URLSearchParams();if(f.id==='global-search'||f.id==='search-page'){var q=String(fd.get('q')||'').trim();if(!q&&window.innerWidth<761){f.classList.add('search-open');f.querySelector('input').focus();return;}location.hash='/search?q='+encodeURIComponent(q);}else if(f.id==='practice-filter'){['case','filter','q'].forEach(function(k){if(fd.get(k))params.set(k,fd.get(k));});location.hash='/practice?'+params.toString();}else if(f.id==='library-filter'){['deck','q'].forEach(function(k){if(fd.get(k))params.set(k,fd.get(k));});location.hash='/library?'+params.toString();}else if(f.id==='page-jump'){var d=deckBy(route.parts[1]),p=Math.max(1,Math.min(d.pages,Math.round(+fd.get('page')||1)));location.hash=slideURL(d.id,p,route.query.has('supplement')?'supplement':route.query.get('case'),route.query.get('supplement')||route.query.get('question')||route.query.get('topic'));}});
  document.addEventListener('input',function(e){var el=e.target,key=el.dataset.note||el.dataset.draft;if(!key)return;var notes=!!el.dataset.note;state[notes?'notes':'drafts'][key]=el.value;clearTimeout(noteTimer);noteTimer=setTimeout(function(){var ok=persist(),caption=el.parentNode.querySelector('.note-caption');if(caption)caption.textContent=ok?'已自动保存到当前浏览器。':'浏览器无法保存，请在关闭前导出进度与笔记。';},350);});
  document.getElementById('import-file').addEventListener('change',function(e){var file=e.target.files[0];if(!file)return;var reader=new FileReader();reader.onload=function(){try{var raw=JSON.parse(reader.result);if(raw.course&&raw.course!=='COMP5140')throw Error('课程不匹配');if(!raw.version||!raw.notes||!raw.bookmarks)throw Error('文件不包含学习进度');var inc=normalizeState(raw);['learned','bookmarks','notes','checks','drafts'].forEach(function(k){Object.keys(inc[k]).forEach(function(key){if(key.length>150||['__proto__','prototype','constructor'].indexOf(key)>-1)return;var v=inc[k][key];if((k==='notes'||k==='drafts')&&typeof v!=='string')return;if((k==='notes'||k==='drafts')&&v.length>500000)return;state[k][key]=v;});});if(inc.last)state.last=inc.last;persist();render();toast('已导入并合并复习记录');}catch(err){toast('导入失败：请选择从本网站导出的进度 JSON 文件');}e.target.value='';};reader.readAsText(file);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeCaseReader();closeLightbox();if(menuOpen)document.querySelector('.menu-toggle').click();return;}var dialog=document.querySelector('.lightbox,.case-reader-dialog');if(dialog){if(e.key==='Tab'){var buttons=dialog.querySelectorAll('button:not([tabindex="-1"]),a[href],input,select,textarea,[tabindex="0"]'),first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();var f=document.getElementById('global-search');f.classList.add('search-open');f.querySelector('input').focus();return;}if((e.key==='Enter'||e.key===' ')&&e.target.id==='slide-image'){e.preventDefault();openLightbox();return;}if(!route||route.parts[0]!=='slide'||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){var d=deckBy(route.parts[1]),p=+route.parts[2]+(e.key==='ArrowLeft'?-1:1);if(p>=1&&p<=d.pages){e.preventDefault();location.hash=slideURL(d.id,p,route.query.has('supplement')?'supplement':route.query.get('case'),route.query.get('supplement')||route.query.get('question')||route.query.get('topic'));}}});
  document.addEventListener('change',function(e){if(e.target.matches('[data-topic-switch]'))location.hash=e.target.value;});
  window.addEventListener('hashchange',function(){closeCaseReader();closeLightbox();zoom=100;render();});
  var printDisclosures=[];
  window.addEventListener('beforeprint',function(){
    printDisclosures=[];
    if(route&&route.parts[0]==='lesson')document.querySelectorAll('.manual-section .manual-reference:not([open]),.lesson-check:not([open])').forEach(function(d){printDisclosures.push(d);d.open=true;});
  });
  window.addEventListener('afterprint',function(){printDisclosures.forEach(function(d){d.open=false;});printDisclosures=[];});
  window.addEventListener('beforeunload',persist);
  /* One-time layout preference migration; learning records keep their original key. */
  try { if(!localStorage.getItem('comp5140-sentence-layout-v1')){if(state.language==='zh'){state.language='bi';persist();}localStorage.setItem('comp5140-sentence-layout-v1','1');} } catch(e) { storageOK=false; }
  render();
})();
