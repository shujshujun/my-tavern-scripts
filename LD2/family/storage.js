/* LD2-family storage.js */
/* LD2.FAMILY.STORE */
// 家庭线的持久化格式。只接受游戏存档，不包含目录句柄、酒馆变量、模型或插件配置。
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LD2FamilyFiles = factory();
})(globalThis, function () {
  'use strict';
  const kind = 'LD2.family', version = 2, maxBytes = 128 * 1024 * 1024;
  const label = 'LD2-FAMILY-2\n';
  const owners = ['mother','sister','father'];
  const trouble = message => Object.assign(Error(message), {playerMessage:message});
  const invalid = () => trouble('存档缺失、损坏或版本不匹配。请换一份家庭存档。');
  function parse(text) {
    return JSON.parse(text, (key, value) => {
      if (['__proto__','prototype','constructor'].includes(key)) throw invalid();
      return value;
    });
  }
  // gzip 内含完整性检查。导入对解压后的体积同样设限。
  async function compress(value) {
    const source = new Blob([JSON.stringify(value)]);
    if (source.size > maxBytes) throw trouble('存档超过 128 MB。请先保留本机数据。');
    return new Response(source.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  }
  async function expand(blob) {
    if (!blob?.size || blob.size > maxBytes + 1024 * 1024) throw invalid();
    // 文件来自消息 iframe，解压器在角色脚本 iframe。WebKit 会拒绝另一个窗口的流分块。
    // 在本窗口包装同一份字节，保留流式解压、体积限制和 v2 原格式。
    const local = blob instanceof Blob ? blob : new Blob([blob]);
    const input = local.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const {value,done} = await input.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await input.cancel(); throw invalid(); }
      chunks.push(value);
    }
    return parse(await new Blob(chunks).text());
  }
  const validId=id=>typeof id==='string' && /^[0-9a-f]{32}$/.test(id);
  // 存档独立于账号、浏览器和酒馆聊天。存档编号标识整局，提交号和标记共同标识本次写入。
  async function pack(bundle, revision, time, id, undo=0,stamp=uid()) {
    const body = await compress({kind,version,id,stamp,revision,time,undo,bundle});
    return new Blob([label,body],{type:'application/octet-stream'});
  }
  async function unpack(file) {
    try {
      if (await file.slice(0,label.length).text() !== label) throw invalid();
      const data = await expand(file.slice(label.length));
      if (data?.kind!==kind || data.version!==version || !validId(data.id) || !validId(data.stamp) ||
          !Number.isSafeInteger(data.revision) || data.revision<1 || !Number.isSafeInteger(data.time) ||
          data.time<1 || data.time>8640000000000000 || !Number.isSafeInteger(data.undo) ||
          data.undo<0 || data.undo>=data.revision || !data.bundle?.state || !data.bundle.log) throw invalid();
      return data;
    } catch { throw invalid(); }
  }

  const main='主存档.ld2', info='存档信息.json', copies='自动备份';
  const backupName=n=>'家庭进度-'+((n-1)%3+1)+'.ld2';
  async function find(parent,key,folder=false) {
    try { return folder?await parent.getDirectoryHandle(key):await parent.getFileHandle(key); }
    catch(e) { if (e.name==='NotFoundError') return null;throw e; }
  }
  async function locate(root,create=false) {
    // 只检查固定文件名。既可选最初的父目录，也可直接选带走的“家庭存档”子目录。
    if (await find(root,info) || await find(root,main)) return {dir:root,path:''};
    const within=await find(root,'家庭存档',true);
    if (within && (await find(within,info) || await find(within,main))) return {dir:within,path:'家庭存档'};
    const base=create?await root.getDirectoryHandle('LD2',{create:true}):await find(root,'LD2',true);
    const dir=base && (create?await base.getDirectoryHandle('家庭存档',{create:true}):await find(base,'家庭存档',true));
    return {dir,path:'LD2/家庭存档'};
  }
  async function read(handle,limit=maxBytes+1024*1024) {
    const file=await handle.getFile();
    if (!file.size || file.size>limit) throw invalid();
    // 创建独立快照。系统 File 对象在其原文件被替换后可能无法再读取。
    return new Blob([await file.arrayBuffer()],{type:'application/octet-stream'});
  }
  async function metadata(dir) {
    const handle=await find(dir,info);
    if (!handle) return null;
    const value=parse(await (await read(handle,4096)).text());
    if (value?.kind!==kind || value.version!==version || !validId(value.id) || !validId(value.link)) throw invalid();
    return value;
  }
  function describe(id,link) {
    // 此文件只负责辨认目录和当前关联。权威进度、提交号及时间一律从主存档读取。
    return new Blob([JSON.stringify({kind,version,id,link,main,copies},null,2)+'\n'],{type:'application/json'});
  }
  async function equal(a,b) {
    if (a.size!==b.size) return false;
    const [left,right]=await Promise.all([a.arrayBuffer(),b.arrayBuffer()]);
    const bytes=new Uint8Array(right);
    return !new Uint8Array(left).some((v,i)=>v!==bytes[i]);
  }
  // 先申请浏览器的互斥写入，再核对旧文件。close 提交临时文件后逐字节复读。
  async function write(handle,blob,check,guard) {
    check();
    const stream=await handle.createWritable({mode:'exclusive'});
    try {
      if (guard) await guard();
      check();
      await stream.write(blob);
      check();
      await stream.close();
    } catch(e) { await stream.abort().catch(()=>{});throw e; }
    if (!await equal(await read(handle),blob)) throw trouble('文件写入后核对失败。请重新打开目录核对主存档。');
  }
  function uid() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  }
  return {pack,unpack,trouble,invalid,uid,validId,main,info,copies,backupName,find,locate,read,metadata,describe,equal,write};
});

// 随家庭角色脚本运行。只缓存按人、动作和时段分组的位置，不保存对白、摘要、心声或任务正文。
(function(root,factory){
  'use strict';
  if(typeof module==='object' && module.exports)module.exports=factory();
  else root.LD2MemoryCache=factory();
})(globalThis,function(){
  'use strict';
  const name='LD2.family.memoryIndex',schema=1,size=128;
  const ids=['mother','sister','father'];
  const sources=['turns',...ids];
  const body=(bundle,source)=>source==='turns'?bundle.log.rounds:bundle.state.familyArchive?.[source]||[];
  const block=n=>n-n%size;
  const flags=v=>(v.memory?.event?1:0)|(v.memory?.person?2:0)|(v.memory?.thread?4:0);
  function makePage(source,list,start) {
    const count=Math.min(size,list.length-start);
    const page={source,start,count};
    const groups=new Map();
    for(let p=0;p<count;p++){
      const row=list[start+p];
      if(source==='turns'){
        for(const id of row.participants){
          if(!groups.has(id))groups.set(id,[]);
          groups.get(id).push(p,row.choice,flags(row.versions[row.choice]));
        }
      }else{
        for(let k=2;k<row.length;k++){
          const code=row[k],slot=row[1],week=row[0]%7,key=code+'.'+slot+'.'+week;
          if(!groups.has(key))groups.set(key,[code,slot,week,[]]);
          groups.get(key)[3].push(p,k);
        }
      }
    }
    if(source==='turns')page.actors=[...groups];
    else page.groups=[...groups.values()];
    return page;
  }
  // 即便提交号相同，仍要排除被改写、删页、挪错知情人、重复和越界的位置。
  // 校验只在读档时运行。任何一处不一致，都由已验过的磁盘主档重新建表。
  function validPage(page,list) {
    const {start,count}=page;
    if(!Number.isSafeInteger(start)||start<0||start%size||count<1||
        count!==Math.min(size,list.length-start))return false;
    let expected=0,actual=0;
    const chat=page.source==='turns',seen=new Set();
    for(let p=0;p<count;p++)expected+=chat?list[start+p].participants.length:list[start+p].length-2;
    if(chat){
      if(!Array.isArray(page.actors)||page.actors.length>expected)return false;
      for(const [id,refs] of page.actors){
        if(seen.has(id)||!Array.isArray(refs)||!refs.length||refs.length>count*3||refs.length%3)return false;
        seen.add(id);
        let previous=-1;
        for(let i=0;i<refs.length;i+=3){
          const p=refs[i],turn=list[start+p];
          if(!Number.isInteger(p)||p<=previous||p>=count||!turn.participants.includes(id)||
             turn.choice!==refs[i+1]||flags(turn.versions[turn.choice])!==refs[i+2])return false;
          previous=p;actual++;
        }
      }
    }else{
      if(!Array.isArray(page.groups)||page.groups.length>expected)return false;
      for(const [code,slot,week,refs] of page.groups){
        const key=code+'.'+slot+'.'+week;
        if(seen.has(key)||!Array.isArray(refs)||!refs.length||refs.length>count*2||refs.length%2)return false;
        seen.add(key);
        let previous=-1;
        for(let i=0;i<refs.length;i+=2){
          const p=refs[i],k=refs[i+1],row=list[start+p];
          if(!Number.isInteger(p)||p<=previous||p>=count||!Number.isInteger(k)||k<2||k>=row.length||
             row[k]!==code||row[1]!==slot||row[0]%7!==week)return false;
          previous=p;actual++;
        }
      }
    }
    return expected===actual;
  }
  function assemble(bundle,pages) {
    const result={turns:[],events:{mother:[],father:[],sister:[]}};
    for(const page of pages){
      if(!sources.includes(page.source)||!validPage(page,body(bundle,page.source)))return;
      const part=page.source==='turns'?result.turns:result.events[page.source];
      if(page.start!==part.length*size)return;
      part.push(page);
    }
    for(const source of sources){
      const part=source==='turns'?result.turns:result.events[source];
      if(part.length!==Math.ceil(body(bundle,source).length/size))return;
    }
    return result;
  }
  // 每次工作完成即关闭连接。清理站点数据、禁用 IndexedDB 或空间不足均不阻断磁盘存档。
  function transact(run){
    return new Promise((resolve,reject)=>{
      let done=false,db,tx,result;
      function finish(error){
        if(done)return;
        done=true;
        clearTimeout(timer);
        db?.close();
        if(error)reject(error);
        else resolve(result);
      }
      function abort(error){
        try { tx?.abort(); }catch {}
        finish(error);
      }
      // 读请求的回调中也会排队写入。同步抛错时不可只提交删页操作。
      function receive(request,accept){
        request.onsuccess=()=>{
          if(done)return;
          try{accept(request.result);}catch(e){abort(e);}
        };
      }
      const timer=setTimeout(()=>abort(Error('索引超时')),2500);
      let req;
      try{req=indexedDB.open(name,1);}catch(e){finish(e);return;}
      req.onupgradeneeded=()=>{
        const d=req.result;
        d.createObjectStore('heads');
        // 主键 [存档范围, 角色或对话, 页首序号]。一次范围查询只读取本局的页。
        d.createObjectStore('postings');
      };
      req.onerror=()=>finish(req.error);
      req.onblocked=()=>finish(Error('索引正被占用'));
      req.onsuccess=()=>{
        db=req.result;
        if(done)return db.close();
        try{
          tx=db.transaction(['heads','postings'],'readwrite');
          tx.onabort=()=>finish(tx.error||Error('索引事务中止'));
          tx.oncomplete=()=>finish();
          run(tx.objectStore('heads'),tx.objectStore('postings'),value=>{result=value;},receive);
        }catch(e){abort(e);}
      };
    });
  }
  const range=(scope,source,start)=>source
    ?IDBKeyRange.bound([scope,source,start],[scope,source,Number.MAX_SAFE_INTEGER])
    :IDBKeyRange.bound([scope],[scope,[]]);
  function matches(meta,head){
    return meta?.schema===schema && meta.stamp===head.stamp && meta.revision===head.revision &&
      sources.every(source=>meta.lengths?.[source]===body(head.bundle,source).length);
  }
  function create(enabled,host) {
    let ready=null,stats={mode:'memory',writes:0};
    async function sync(head,prior,from,loading=false) {
      ready=null;
      stats={mode:'memory',writes:0};
      if(!enabled)return;
      const scope=JSON.stringify([host.account,host.card,head.id]);
      try{
        const data=await transact((heads,postings,complete,receive)=>{
          receive(heads.get(scope),old=>{
            const bundle=head.bundle;
            function update(incremental){
              let writes=0;
              const next=[],lengths={};
              if(!incremental)postings.delete(range(scope));
              for(const source of sources){
                const list=body(bundle,source),n=lengths[source]=list.length;
                let start=0;
                if(incremental){
                  const before=old.lengths[source];
                  const dirty=source==='turns'?from:Math.min(n,before);
                  if(n===before && dirty>=n)continue;
                  start=block(dirty);
                  postings.delete(range(scope,source,start));
                }
                for(let p=start;p<n;p+=size){
                  const page=makePage(source,list,p);
                  postings.put(page,[scope,source,p]);writes++;
                  if(loading)next.push(page);
                }
              }
              heads.put({schema,stamp:head.stamp,revision:head.revision,lengths},scope);
              complete({mode:incremental?'updated':'rebuilt',writes,cache:loading?assemble(bundle,next):null});
            }
            if(loading && matches(old,head)){
              receive(postings.getAll(range(scope)),pages=>{
                let cache;
                try { cache=assemble(bundle,pages); } catch { /* 缓存残缺 */ }
                if(cache)complete({mode:'hit',writes:0,cache});
                else update(false);
              });
            }else{
              const delta=prior && matches(old,prior) && Number.isSafeInteger(from) &&
                from>=0 && from<=Math.min(bundle.log.rounds.length,prior.bundle.log.rounds.length);
              update(delta);
            }
          });
        });
        ready=data.cache;
        stats={mode:data.mode,writes:data.writes,revision:head.revision};
      }catch{ /* 磁盘提交已完成。连接不可用时本局继续使用内存索引。 */ }
    }
    return {sync,status:()=>({...stats}),take(){const data=ready;ready=null;return data;}};
  }
  return {create};
});

// 浏览器主档。只在同一账号、同一张卡中列出存档。目录缓存和可丢弃的索引不在这个库。
(function(root,factory){
  'use strict';
  if(typeof module==='object' && module.exports) module.exports=factory(require('./family-files.js'));
  else root.LD2BrowserSaves=factory(root.LD2FamilyFiles);
})(globalThis,function(files){
  'use strict';
  const name='LD2.family.browserSaves';
  const {trouble,validId}=files;
  const changed=()=>trouble('浏览器存档已被其他窗口更新或重新关联。请先重新打开本局。');
  function unavailable(e){
    if(e?.playerMessage)return e;
    return trouble(e?.name==='QuotaExceededError'?'浏览器存储空间不足。原进度未覆盖，请先导出存档并腾出空间。':
      '浏览器存储不可用，未确认保存。请检查网站数据权限、隐私模式和可用空间，或使用存档目录。');
  }
  // 所有读写都等到事务完成。先在事务外压缩，事务内核对旧提交、备份、替换、回读。
  function transaction(mode,run){
    return new Promise((resolve,reject)=>{
      let db,tx,value,reason,ended=false;
      const timeout=setTimeout(()=>finish(unavailable()),4000);
      function finish(error){
        if(ended)return;
        ended=true;clearTimeout(timeout);db?.close();
        if(error)reject(unavailable(error));else resolve(value);
      }
      function fail(error){
        reason=error;
        try{tx.abort();}catch{finish(error);}
      }
      function receive(req,fn) {
        req.onsuccess=()=>{try{fn(req.result);}catch(e){fail(e);}};
      }
      let open;
      try {open=indexedDB.open(name,1);}catch(e){return finish(unavailable(e));}
      open.onupgradeneeded=()=>{
        const db=open.result;
        db.createObjectStore('slots').createIndex('byChat',['account','card','chat']);
        db.createObjectStore('files');
      };
      open.onblocked=()=>finish(unavailable());
      open.onerror=()=>finish(open.error);
      open.onsuccess=()=>{
        db=open.result;if(ended)return db.close();
        clearTimeout(timeout);
        try{
          tx=db.transaction(['slots','files'],mode);
          tx.onabort=()=>finish(reason||tx.error||unavailable());
          tx.oncomplete=()=>finish();
          run(tx.objectStore('slots'),tx.objectStore('files'),receive,v=>{value=v;});
        }catch(e){fail(e);}
      };
    });
  }
  const equal=(a,b)=>{
    if(!(a instanceof ArrayBuffer) || a.byteLength!==b.byteLength)return false;
    const other=new Uint8Array(b);
    return new Uint8Array(a).every((v,i)=>v===other[i]);
  };
  const slot=n=>1+(n-1)%3;
  function create(host,check){
    const {account,card,chat}=host;
    const key=id=>[account,card,id];
    const file=(id,n=0)=>[account,card,id,n];
    const asBlob=bytes=>bytes instanceof ArrayBuffer?new Blob([bytes],{type:'application/octet-stream'}):null;
    function list(){
      return transaction('readonly',(slots,_,read,done)=>{
        const range=IDBKeyRange.bound([account,card],[account,card,[]]);
        read(slots.getAll(range),rows=>done(rows.filter(row=>validId(row.id)).map(({id,time,day,period,turns})=>
          ({id,time,day,period,turns})).sort((a,b)=>b.time-a.time)));
      });
    }
    function get(id,n=0){
      if(!validId(id) || !Number.isInteger(n) || n<0 || n>3)throw files.invalid();
      return transaction('readonly',(slots,data,read,done)=>{
        const meta=slots.get(key(id));
        read(data.get(file(id,n)),bytes=>done({meta:meta.result,blob:asBlob(bytes)}));
      });
    }
    // previous 为空仅允许新建。正常写入还核对旧主档的完整字节，避免将坏档轮换到备份。
    async function write(head,link,previous,action){
      const id=head.id,bytes=await head.blob.arrayBuffer();
      const prior=action==='save'?await previous.blob.arrayBuffer():null;
      const meta={account,card,chat,id,link,revision:head.revision,stamp:head.stamp,time:head.time,
        day:head.bundle.state.day,period:head.bundle.state.periodIndex,turns:head.bundle.log.rounds.length};
      return transaction('readwrite',(slots,data,read,done)=>{
        function replace(old){
          check();
          if(previous ? !old || old.link!==previous.link || old.stamp!==previous.stamp ||
              old.revision!==previous.revision : old!==undefined)throw changed();
          const main=file(id);
          function put(current){
            check();
            if(prior && !equal(current,prior))throw changed();
            if(action==='save')data.put(current,file(id,slot(old.revision)));
            if(!previous || action==='backup')data.put(bytes,file(id,slot(head.revision)));
            if(action!=='backup'){
              data.put(bytes,main);
              slots.put(meta,key(id));
            }
            read(data.get(action==='backup'?file(id,slot(head.revision)):main),stored=>{
              check();
              if(!equal(stored,bytes))throw trouble('浏览器存档回读不一致，已取消写入。');
              done(meta);
            });
          }
          if(prior || action==='backup' || action==='link')read(data.get(main),current=>{
            if(!prior && !equal(current,bytes))throw changed();
            put(current);
          });
          else put();
        }
        if(action==='first')read(slots.index('byChat').get([account,card,chat]),found=>{
          if(found)throw trouble('此聊天已有浏览器进度。请从本机存档中选择，未新建空白档。');
          read(slots.get(key(id)),replace);
        });
        else read(slots.get(key(id)),replace);
      });
    }
    return {list,get,write};
  }
  return {name,slot,create};
});

// 随角色卡运行的酒馆助手脚本。只给已绑定的本局提供读写，不接管生成或其它卡。
(function (root,factory) {
  'use strict';
  if (typeof module==='object' && module.exports) module.exports=factory(require('./family-files.js'),require('./memory-cache.js'),require('./browser-saves.js'));
  else root.LD2FamilyStorage=factory(root.LD2FamilyFiles,root.LD2MemoryCache,root.LD2BrowserSaves);
})(globalThis,function (files,cacheService,browserService) {
  'use strict';
  const {trouble,invalid,uid,validId}=files;
  const name='LD2FamilyStorageAPI', refKey='ld2_family_slot', accountKey='ld2.family.account';
  const conflict=()=>trouble('聊天或存档进度已变化。为避免覆盖，请重新打开本局。');
  const copy=value=>value==null?value:JSON.parse(JSON.stringify(value));
  const mode={mode:'readwrite'};
  const cacheStore='directories';
  // 这个库只存系统目录句柄。另一个库的角色索引可以独立丢弃和重建。
  function openDatabase() {
    return new Promise(resolve=>{
      if (!globalThis.indexedDB) return resolve(null);
      const req=indexedDB.open('LD2.family.directoryCache',1);
      let expired=false;
      const timeout=setTimeout(()=>{expired=true;resolve(null);},1800);
      req.onupgradeneeded=()=>req.result.createObjectStore(cacheStore);
      req.onerror=()=>{clearTimeout(timeout);resolve(null);};
      req.onsuccess=()=>{
        clearTimeout(timeout);
        const db=req.result;
        if (expired) return db.close();
        db.onversionchange=()=>db.close();
        resolve(db);
      };
    });
  }
  function cache(db,key,handle) {
    return new Promise((resolve,reject)=>{
      if (!db) throw Error('目录缓存不可用');
      const tx=db.transaction(cacheStore,handle?'readwrite':'readonly');
      const records=tx.objectStore(cacheStore);
      const request=handle?records.put(handle,key):records.get(key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  function inspect(source,validate) {
    if (typeof validate!=='function') throw invalid();
    let result;
    try {result=validate(copy(source));} catch {throw invalid();}
    if (!result?.state || !result.log?.rounds) throw invalid();
    return result;
  }
  async function readSave(handle,validate) {
    const blob=await files.read(handle), record=await files.unpack(blob);
    return {...record,blob,bundle:inspect(record.bundle,validate)};
  }
  async function recent(dir,id,validate) {
    const sub=await files.find(dir,files.copies,true);
    let last=null;
    if (sub) for (let n=1;n<=3;n++) {
      const handle=await files.find(sub,files.backupName(n));
      if (!handle) continue;
      try {
        const save=await readSave(handle,validate);
        if (save.id===id && (!last || save.revision>last.revision)) last=save;
      } catch(e) { if(!e.playerMessage) throw e; }
    }
    return last;
  }
  async function scan(root,validate) {
    const {dir,path}=await files.locate(root);
    const item={root,dir,path};
    if (!dir) return item;
    const meta=await files.metadata(dir);
    const handle=await files.find(dir,files.main);
    if (!handle && !meta) {
      for await (const entry of dir.keys()) {
        if (entry) throw trouble('这个家庭存档文件夹已有其他内容。请选原存档目录或另选空目录。');
      }
      return item;
    }
    let head=null;
    if (handle) {
      try {head=await readSave(handle,validate);}
      catch(e) { if (!e.playerMessage) throw e; }
    }
    if (head && meta && head.id!==meta.id) throw trouble('主档和目录编号不一致，已停止写入。');
    if (head) return {...item,meta,head};
    const backup=meta && await recent(dir,meta.id,validate);
    if (!backup) throw trouble('没有可验证的主档或自动备份。已保留目录原文件，请检查所选位置。');
    return {...item,meta,head:backup,repair:true};
  }
  function create(db,host) {
    const index=cacheService.create(!!db,host);
    const listeners=new Set();
    let reference=host.ref(),active=null,selected=null,closed=false,pending=0,queue=Promise.resolve();
    let permission='',warning='',cacheWarning='',candidate=null,forkSource=null,latestBackup='';
    function check() {
      if (closed || !host.current() || !host.matches(reference)) throw conflict();
    }
    const browser=browserService.create(host,check);
    const browserRef=()=>reference?.storage==='browser';
    const cacheKey=()=>JSON.stringify([host.account,host.card,reference.id,reference.link]);
    const status=()=>({
      storage:active?.browser || !active && browserRef()?'browser':active || reference?'disk':'none',
      ready:!!active,canFork:!!forkSource,hasSave:!!active,bound:!!reference,
      revision:active?.head.revision||0,savedAt:active?.head.time||0,undo:!!active?.canUndo,
      memoryIndex:index.status(),
      day:active?.head.bundle.state.day,period:active?.head.bundle.state.periodIndex,
      turns:active?.head.bundle.log.rounds.length,permission,warning,cacheWarning,
      folder:selected?selected.name||'所选目录':'',subdir:active?.path||'',busy:pending>0,
      lastFile:latestBackup,canGrant:!!selected && permission!=='granted'
    });
    function publish() {
      for (const fn of listeners) try { fn(status()); } catch { listeners.delete(fn); }
    }
    function close() {
      closed=true;listeners.clear();candidate=forkSource=active=selected=null;
    }
    const serial=(task,writing=false)=>{
      pending++;publish();
      const run=queue.then(async()=>{
        check();
        try { return await task(); }
        catch(e) {
          if (e?.playerMessage) throw e;
          if (e?.name==='NotAllowedError' || e?.name==='SecurityError') {
            permission='prompt';
            throw trouble('未获得磁盘写入权限，请重新授权存档目录。');
          }
          if (e?.name==='QuotaExceededError') throw trouble('磁盘空间不足，未能确认保存。请腾出空间后重试。');
          if (e?.name==='NoModificationAllowedError') throw trouble('存档正由其他窗口写入，请稍后重试。');
          throw trouble('未能确认磁盘文件。请检查存档目录、读写权限和剩余空间。');
        }
      }).catch(e=>{if (writing && active) warning=e.playerMessage||'磁盘写入失败。';throw e;})
        .finally(()=>{pending--;publish();});
      queue=run.catch(()=>{});
      return run;
    };
    const lock=fn=>globalThis.navigator?.locks?.request
      ? navigator.locks.request('LD2.family.disk',fn) : fn();
    async function remember() {
      try {await cache(db,cacheKey(),selected);cacheWarning='';}
      catch {cacheWarning='浏览器未记住目录。下次打开时请重新选择原文件夹。';}
    }
    async function verifyPermission(root) {
      check();
      if (root?.kind!=='directory') throw trouble('请选择家庭存档文件夹。');
      const result=await root.queryPermission(mode);
      if (root===selected) permission=result;
      if (result!=='granted') throw trouble('请授权读写存档目录，或重新选择原文件夹。');
    }
    async function activate(item) {
      check();
      item.canUndo=false;
      if (item.head.undo) {
        try {
          const old=await files.unpack(await backupFile(item,item.head.undo));
          item.canUndo=old.id===item.head.id && old.revision===item.head.undo;
        } catch { /* 备份可能已被移走 */ }
      }
      check();
      selected=item.root||null;permission=item.browser?'':'granted';active=item;forkSource=null;
      warning='';latestBackup=files.backupName(Math.max(1,item.head.revision-1));
      cacheWarning='';
      if(!item.browser)await remember();
      await index.sync(item.head,null,null,true);
      return copy(item.head.bundle);
    }
    async function backupFile(item,revision) {
      if(item.browser)return (await browser.get(item.head.id,browserService.slot(revision))).blob;
      const dir=await item.dir.getDirectoryHandle(files.copies);
      return files.read(await dir.getFileHandle(files.backupName(revision)));
    }
    async function decodeBrowser(blob,id,validate) {
      const data=await files.unpack(blob);
      if(data.id!==id)throw invalid();
      return {...data,blob,bundle:inspect(data.bundle,validate)};
    }
    async function scanBrowser(id,validate) {
      const {blob,meta}=await browser.get(id);
      if(!meta)throw trouble('当前设备没有这份浏览器存档。请在原设备导出 .ld2 后导入，或选择已有的本机存档。');
      if(meta.id!==id || !validId(meta.link) || !validId(meta.stamp) || !Number.isSafeInteger(meta.revision))throw invalid();
      try {
        const head=await decodeBrowser(blob,id,validate);
        if(head.stamp!==meta.stamp || head.revision!==meta.revision)throw invalid();
        return {browser:true,meta,head};
      } catch(e) {
        if(!e.playerMessage)throw e;
      }
      let best;
      for(let n=1;n<=3;n++) {
        const saved=await browser.get(id,n);
        if(saved.meta?.stamp!==meta.stamp || saved.meta?.link!==meta.link)throw conflict();
        if(!saved.blob)continue;
        try {
          const head=await decodeBrowser(saved.blob,id,validate);
          if(head.revision<=meta.revision && (!best || head.revision>best.revision))best=head;
        }catch(e){if(!e.playerMessage)throw e;}
      }
      if(!best)throw trouble('浏览器主档和备份均不可用。原数据未覆盖，请导入之前导出的 .ld2。');
      return {browser:true,repair:true,meta,head:best};
    }
    async function attachBrowser(bundle,item,first=false) {
      const id=item?.meta.id||uid(),link=uid();
      const head=item && !item.repair ? item.head :
        await makeHead(id,bundle,item?item.meta.revision+1:1);
      const meta=await browser.write(head,link,item?.meta,first?'first':item?.repair?'repair':item?'link':'new');
      check();
      const ref={version:2,storage:'browser',id,link,chat:host.chat};
      await host.link(ref);
      reference=ref;
      return activate({browser:true,head,meta});
    }
    async function load(validate,fresh) {
      if (!reference) {
        if(typeof fresh==='function')return attachBrowser(inspect(fresh(),validate),null,true);
        throw trouble('选择私人文件夹，新建家庭存档或找回已有进度。');
      }
      if (reference.version!==2 || !validId(reference.id) || !validId(reference.link) ||
          ![undefined,'disk','browser'].includes(reference.storage))
        throw trouble('当前关联信息无效，请选择原存档或导入备份。');
      if(browserRef()){
        const item=await scanBrowser(reference.id,validate);
        check();
        if(item.meta.link!==reference.link)throw conflict();
        if(item.repair)throw trouble('浏览器主档损坏。请在本机存档中选择该局，预览自动备份后修复。');
        if(reference.chat!==host.chat || item.meta.chat!==host.chat) {
          forkSource=item.head;
          throw trouble('聊天已复制或改名。请建立独立副本，或从本机存档重新关联。');
        }
        return activate(item);
      }
      if (!selected) try {selected=await cache(db,cacheKey());} catch { /* 目录可重新选择 */ }
      if (!selected) throw trouble('请重新选择原存档目录。清除浏览器数据不会删除目录里的文件。');
      await verifyPermission(selected);
      const item=await scan(selected,validate);
      check();
      if (!item.head || item.head.id!==reference.id) throw trouble('没有在原位置找到本局，请重新选择目录。');
      if (item.repair) throw trouble('主档无法读取。请重新选择目录，确认从自动备份恢复。');
      if (item.meta?.link!==reference.link) throw trouble('该目录的关联已变化。请确认当前聊天并重新关联。');
      if (reference.chat!==host.chat) {
        forkSource=item.head;
        throw trouble('聊天已复制或改名。建议另选空目录创建独立副本，原聊天将继续使用原目录。');
      }
      return activate(item);
    }
    async function current(item) {
      check();
      const meta=await files.metadata(item.dir);
      if (item.meta.id!==meta?.id || item.meta.link!==meta.link) throw conflict();
      const primary=await item.dir.getFileHandle(files.main);
      if (!await files.equal(await files.read(primary),item.head.blob)) throw conflict();
    }
    async function rotate(dir,head) {
      const sub=await dir.getDirectoryHandle(files.copies,{create:true});
      const name=files.backupName(head.revision);
      const target=await sub.getFileHandle(name,{create:true});
      await files.write(target,head.blob,check);
      if (active?.dir===dir && active.canUndo && name===files.backupName(active.head.undo)) active.canUndo=false;
      latestBackup=name;
    }
    async function makeHead(id,bundle,revision,undo=0) {
      const time=Date.now(),stamp=uid();
      const blob=await files.pack(bundle,revision,time,id,undo,stamp);
      return {id,bundle,blob,time,revision,undo,stamp};
    }
    // 先备份已核对的主档，再原子替换并回读新主档。游戏日志只在这一整步成功后提交。
    async function commit(bundle,restore=false,restart=false,indexFrom) {
      if (!active) throw conflict();
      const item=active, prior=item.head;
      if(!item.browser)await verifyPermission(item.root);
      const retainUndo=item.canUndo && !restart && prior.revision-prior.undo<3;
      const undo=restore?prior.revision:retainUndo?prior.undo:0;
      const head=await makeHead(prior.id,bundle,prior.revision+1,undo);
      if(item.browser) {
        item.meta=await browser.write(head,item.meta.link,{...item.meta,blob:prior.blob},'save');
        latestBackup=files.backupName(prior.revision);
      } else await lock(async()=>{
        check();
        const primary=await item.dir.getFileHandle(files.main);
        await files.write(primary,head.blob,check,async()=>{
          await current(item);
          await rotate(item.dir,prior);
        });
      });
      item.head=head;item.canUndo=!!undo;warning='';
      // 主档提交完成后才更新派生索引。重开、恢复和跨局操作不复用旧页。
      await index.sync(head,prior,restart||restore?undefined:indexFrom,restore);
      return true;
    }
    const preview=(mode,bundle,time,more={})=>{
      const ticket=uid();
      candidate={ticket,mode,bundle,base:active?.head,...more};
      return {ticket,mode,day:bundle.state.day,period:bundle.state.periodIndex,
        turns:bundle.log.rounds.length,time,folder:more.item?.root?.name,subdir:more.item?.path};
    };
    async function prepareDirectory(root,validate,fresh,fork) {
      candidate=null;
      await verifyPermission(root);
      const item=await scan(root,validate);
      check();
      const source=active?.head||forkSource;
      if (fork && !source) throw conflict();
      // 浏览器主档切换到空目录时只复制当前进度，不把初始状态写过去。
      if(!item.head && active?.browser)fork=true;
      if (!item.head) {
        if (reference && !fork) throw trouble('这个目录没有原进度。请选择包含原主档的目录，未创建空白进度。');
        const bundle=inspect(fork?source.bundle:fresh,validate);
        return preview(fork?'fork':'new',bundle,0,{item,validate});
      }
      if (fork) throw trouble('这里已有存档。请为副本另选一个空目录。');
      if (!browserRef() && validId(reference?.id) && item.head.id!==reference.id)
        throw trouble('这是另一局的存档。请选本局目录，或在新聊天里关联另一局。');
      const own=!browserRef() && item.meta && item.meta.link===reference?.link && reference?.chat===host.chat;
      return preview(item.repair?'repair':own?'resume':'link',item.head.bundle,item.head.time,{item,validate});
    }
    async function attach(review) {
      const {root}=review.item;
      await verifyPermission(root);
      const item=await lock(async()=>{
        check();
        // 用户确认弹窗期间文件可能已更新。不拿预览结果直接覆盖磁盘。
        const now=await scan(root,review.validate),before=review.item;
        if (now.head?.stamp!==before.head?.stamp || now.meta?.link!==before.meta?.link ||
            now.repair!==before.repair || now.path!==before.path) throw conflict();
        if (!now.head) {
          const {dir,path}=await files.locate(root,true);
          const id=uid(),link=uid(),head=await makeHead(id,review.bundle,1);
          const info=await dir.getFileHandle(files.info,{create:true});
          await files.write(info,files.describe(id,link),check,async()=>{
            if ((await info.getFile()).size || await files.find(dir,files.main)) throw conflict();
          });
          await rotate(dir,head);
          const primary=await dir.getFileHandle(files.main,{create:true});
          await files.write(primary,head.blob,check,async()=>{
            if ((await primary.getFile()).size) throw conflict();
          });
          return {dir,path,root,head,meta:{id,link}};
        }
        const {dir,head}=now;
        const primary=await dir.getFileHandle(files.main,{create:!!now.repair});
        if (now.repair) {
          await files.write(primary,head.blob,check,async()=>{
            const confirm=await scan(root,review.validate);
            if (!confirm.repair || confirm.head?.stamp!==head.stamp || confirm.meta?.link!==now.meta.link) throw conflict();
          });
        }
        if (review.mode==='resume') return now;
        // 显式接管只更换关联号，不改主档时间和内容。占住主文件可与其它浏览器写入互斥。
        const lease=await primary.createWritable({mode:'exclusive'});
        try {
          const id=head.id,link=uid();
          const meta=await files.metadata(dir);
          if (meta?.link!==now.meta?.link || !await files.equal(await files.read(primary),head.blob)) throw conflict();
          const info=await dir.getFileHandle(files.info,{create:true});
          await files.write(info,files.describe(id,link),check);
          now.meta={id,link};
        } finally {await lease.abort();}
        return now;
      });
      check();
      const ref={version:2,id:item.meta.id,link:item.meta.link,chat:host.chat};
      if (!host.matches(ref) || reference?.chat!==ref.chat) {
        await host.link(ref);
        reference=ref;
      }
      return activate(item);
    }
    async function prepare(source,validate) {
      candidate=null;
      if (!active && source==='undo') throw conflict();
      let file=source;
      if (source==='undo') {
        const rev=active.head.undo;
        if (!rev || !active.canUndo) throw trouble('没有可撤销的恢复记录。');
        file=await backupFile(active,rev);
      }
      const decoded=await files.unpack(file);
      if (source==='undo' && (decoded.id!==active.head.id || decoded.revision!==active.head.undo)) throw invalid();
      return preview(!active?'browserImport':source==='undo'?'undo':'import',inspect(decoded.bundle,validate),decoded.time);
    }
    return {
      status,close,subscribe(fn) { listeners.add(fn);fn(status());return ()=>listeners.delete(fn); },
      takeIndex(){check();return index.take();},
      load:(validate,fresh)=>serial(()=>load(validate,fresh)),
      listBrowser:()=>serial(()=>browser.list()),
      prepareBrowser:(id,validate)=>serial(async()=>{
        candidate=null;
        if(!id){
          const head=active?.head||forkSource;
          if(!head)throw conflict();
          return preview('browserCopy',inspect(head.bundle,validate),head.time);
        }
        const item=await scanBrowser(id,validate);
        return preview(item.repair?'browserRepair':'browserLink',item.head.bundle,item.head.time,{item});
      }),
      backups:()=>serial(async()=>{
        if(!active?.browser)throw conflict();
        const list=[];
        for(let n=1;n<=3;n++) {
          const {blob}=await browser.get(active.head.id,n);
          if(!blob)continue;
          try {
            const data=await files.unpack(blob);
            if(data.id===active.head.id && data.revision<=active.head.revision)
              list.push({revision:data.revision,time:data.time,day:data.bundle.state.day,period:data.bundle.state.periodIndex});
          }catch{ /* 损坏的备份不能作为恢复选项 */ }
        }
        return list.sort((a,b)=>b.revision-a.revision);
      }),
      prepareBackup:(revision,validate)=>serial(async()=>{
        candidate=null;
        if(!active?.browser || !Number.isSafeInteger(revision) || revision<1 || revision>active.head.revision)throw conflict();
        const data=await decodeBrowser(await backupFile(active,revision),active.head.id,validate);
        if(data.revision!==revision)throw conflict();
        return preview('import',data.bundle,data.time);
      }),
      save(bundle,options) {
        const own=copy(bundle);
        return serial(()=>commit(own,false,options?.restart===true,options?.indexFrom),true);
      },
      authorize(validate) {
        check();
        if (!selected) throw conflict();
        const grant=selected.requestPermission(mode);
        return serial(async()=>{
          permission=await grant;
          if (permission!=='granted') throw trouble('没有目录读写权限，尚未保存新的进度。');
          if (!active) return load(validate);
          await current(active);
          warning='';
          return null;
        });
      },
      backup:()=>serial(()=>lock(async()=>{
        if (!active) throw conflict();
        if(active.browser){
          const {head,meta}=active;
          await browser.write(head,meta.link,meta,'backup');
          if(head.undo && browserService.slot(head.undo)===browserService.slot(head.revision))active.canUndo=false;
          latestBackup=files.backupName(head.revision);
          warning='';return;
        }
        await verifyPermission(active.root);
        await current(active);
        await rotate(active.dir,active.head);
        warning='';
      }),true),
      exportSave:()=>serial(()=>{
        if (!active) throw conflict();
        return active.head.blob;
      }),
      prepareDirectory:(root,validate,fresh,fork=false)=>serial(()=>prepareDirectory(root,validate,fresh,fork)),
      prepare:(source,validate)=>serial(()=>prepare(source,validate)),
      cancel() {candidate=null;},
      restore:ticket=>serial(async()=>{
        const review=candidate;
        if (!review || ticket!==review.ticket || active?.head!==review.base) throw conflict();
        candidate=null;
        if(review.item?.browser || review.mode==='browserCopy' || review.mode==='browserImport')
          return attachBrowser(review.bundle,review.item);
        if (review.item) return attach(review);
        await commit(review.bundle,true);
        return copy(review.bundle);
      },true)
    };
  }

  // 消息窗口每次重建都会取得新连接。旧连接即使切回同一聊天也不能继续写。
  function start(win) {
    const parent=win.parent;
    const scope={type:'chat'};
    const context=()=>parent.SillyTavern.getContext();
    const identity=c=>[c.chatId??c.getCurrentChatId?.(),c.characters?.[c.characterId]?.avatar,c.groupId??''];
    const helper=()=>parent.TavernHelper;
    const ref=()=>helper().getVariables(scope)[refKey]??null;
    const sessions=new Set();
    let epoch=0,stopped=false,opening;
    function clear() {
      epoch++;
      for (const s of sessions) s.close();
      sessions.clear();
    }
    const listener=win.eventOn(win.tavern_events.CHAT_CHANGED,clear);
    const api={version:2,async connect(){
      const c=context(),[chat,card,group]=identity(c),token=epoch;
      if (!chat || !card || group!=='' || !c.accountStorage) throw trouble('请在家庭角色卡的单人聊天中打开游戏。');
      let account=c.accountStorage.getItem(accountKey);
      if (!account) { account=uid();c.accountStorage.setItem(accountKey,account); }
      if (!validId(account)) throw trouble('无法确定当前酒馆账号的本地存档。');
      if (!win.CompressionStream || !win.DecompressionStream)
        throw trouble('当前内核不支持 gzip 存档。请升级浏览器或系统 WebView。');
      const current=()=>{
        const ctx=context(),[id,avatar,groupId]=identity(ctx);
        return !stopped && token===epoch && id===chat && avatar===card && group===groupId &&
          ctx.accountStorage.getItem(accountKey)===account;
      };
      const matches=expected=>{
        const r=ref();
        return expected===null ? r===null : r?.id===expected.id && r?.version===expected.version && r?.link===expected.link && r?.chat===expected.chat && r?.storage===expected.storage;
      };
      const db=await (opening??=openDatabase().catch(()=>null));
      if (!current()) throw conflict();
      const session=create(db,{account,card,chat,ref,current,matches,async link(next){
        if (!current()) throw conflict();
        await helper().updateVariablesWith(vars=>({...vars,[refKey]:next}),scope);
        if (!current() || !matches(next)) throw conflict();
        await context().saveChat();
        if (!current() || !matches(next)) throw conflict();
      }});
      sessions.add(session);
      return {...session,close:()=>{sessions.delete(session);session.close();}};
    }};
    win.addEventListener('pagehide',()=>{
      stopped=true;clear();listener?.stop?.();
      opening?.then(db=>db?.close()).catch(()=>{});
      if (parent[name]===api) delete parent[name];
    },{once:true});
    win.initializeGlobal(name,api);
  }
  return {create,openDatabase,start};
});

