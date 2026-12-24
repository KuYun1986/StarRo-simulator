'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'collection-cloud.js'),'utf8');
const A='普通收藏|1|甲',B='特殊收藏|2|乙';
function mock({local=[],remote=null,logged=true,error=null,backend=null,profile,sessionData=new Map(),isDamage=false}={}){
 const ids=['collectionGoogleLogin','collectionGoogleLogout','collectionCloudSave','collectionCloudLoad','collectionCloudStatus'];
 const els=Object.fromEntries(ids.map(id=>[id,{style:{},dataset:{},disabled:false,textContent:'',listeners:{},addEventListener(e,fn){this.listeners[e]=fn}}]));
 const selected=new Set(local),storage=new Map();let row=remote?{updated_at:'2026-11-25T00:00:00Z',...remote}:null,writes=0,sessionHandler,oauthOptions,logoutOptions,beforeWrite;
 const user={id:'unit-test-account',email:'test@example.com'};
 const client={
  from(){return{
   select(){return{eq(){return{async maybeSingle(){return{data:row,error}}}}}},
   insert(data){return{select(){return{async maybeSingle(){
    beforeWrite?.();if(row)return{error:{code:'23505'}};
    writes++;row={...data};return{data:row,error};
   }}}}},
   update(data){return{eq(){return{eq(_column,version){return{select(){return{async maybeSingle(){
    beforeWrite?.();if(!row||row.updated_at!==version)return{data:null,error};
    writes++;row={...row,...data};return{data:row,error};
   }}}}}}}}}

  }},
  auth:{
   onAuthStateChange(fn){sessionHandler=fn},
   async getSession(){return{data:{session:logged?{user}:null},error:null}},
   async signInWithOAuth(options){oauthOptions=options;return{error:null}},
   async signOut(options){logoutOptions=options;sessionHandler('SIGNED_OUT',null);return{error:null}}
  }
 };
 let applied,redirected;
 const pathname='/StarRo-simulator/'+(isDamage?'damage.html':'collection-advanced.html');
 const context={
  window:{STARRO_SUPABASE:{url:'https://mock.supabase.co',anonKey:'test'},supabase:{createClient:()=>client}},
  document:{getElementById:id=>els[id]},
  location:{origin:'https://kuyun1986.github.io',href:'https://kuyun1986.github.io'+pathname,pathname,search:'',
   replace:url=>{redirected=url}},
  sessionStorage:{getItem:key=>sessionData.get(key),setItem:(key,value)=>sessionData.set(key,value),removeItem:key=>sessionData.delete(key)},
  localStorage:{setItem:(k,v)=>storage.set(k,v)},
  ITEMS:[{group:'普通收藏',row:1,name:'甲'},{group:'特殊收藏',row:2,name:'乙'}],
  keyOf:x=>x.group+'|'+x.row+'|'+x.name,selected,
  updateSummary(){},renderSubcats(){},renderSpecials(){},renderList(){},renderTotals(){},renderRequiredPanels(){},
  confirm:()=>true,
  setTimeout:fn=>{Promise.resolve().then(fn);return 1},clearTimeout(){},
  URL,URLSearchParams,console
 };
 if(isDamage)context.window.StarroDamageCloudProfile={
  snapshot:()=>profile,apply:(loaded,collections)=>{applied={profile:loaded,selected:[...collections]}}
 };
 if(backend)context.fetch=async(url)=>{
   if(String(url).includes('/auth/v1/settings'))return{ok:true,json:async()=>({external:{google:backend.google}})};
   if(String(url).includes('/rest/v1/collection_progress'))return{
     status:backend.missing?404:401,json:async()=>({code:backend.missing?'PGRST205':'PGRST301'})
   };
   throw Error('Unexpected public diagnostics URL');
 };
 vm.runInNewContext(source,context,{filename:'collection-cloud.js'});
 return{els,selected,storage,context,remote:()=>row,writes:()=>writes,applied:()=>applied,redirected:()=>redirected,
  click:id=>els[id].listeners.click(),
  updateRemote:(data)=>{row={updated_at:'2026-12-10T00:00:00Z',...data}},
  beforeWrite:(fn)=>{beforeWrite=fn},oauthOptions:()=>oauthOptions,logoutOptions:()=>logoutOptions,
  signIn:()=>sessionHandler('SIGNED_IN',{user}),
  async settle(){for(let i=0;i<40;i++)await Promise.resolve()}};
}
test('existing checkmarks require opt-in before uploading to a new cloud account',async()=>{
 const h=mock({local:[A]});await h.settle();
 assert.equal(h.writes(),0);
 h.click('collectionCloudSave');await h.settle();
 assert.equal(h.writes(),1);assert.deepEqual([...h.remote().selected],[A]);
});

const PROFILE={version:1,loadout:{frontSlot0:'伊斯頭'},stats:{SPL:'90'},skill:{job:'禁咒魔導士',skill:'冰刃斬'}};
test('damage saves equipment and stats with collections and imports only on request',async()=>{
 const h=mock({isDamage:true,profile:PROFILE,local:[A],remote:{selected:[B],damage_profile:null}});
 await h.settle();
 assert.equal(h.applied(),undefined);
 await h.click('collectionCloudSave');
 assert.equal(h.writes(),1);
 assert.deepEqual(h.remote().damage_profile,PROFILE);
 assert.deepEqual([...h.remote().selected],[A]);
 h.click('collectionCloudLoad');await h.settle();
 assert.deepEqual(h.applied(),{profile:PROFILE,selected:[A]});
});

test('damage uses the configured Google callback and returns to the damage area once',async()=>{
 const sessionData=new Map();
 const damage=mock({isDamage:true,profile:PROFILE,logged:false,sessionData});
 await damage.settle();
 await damage.click('collectionGoogleLogin');
 assert.match(damage.oauthOptions().options.redirectTo,/\/collection\.html$/);
 const callback=mock({sessionData});
 await callback.settle();
 assert.match(callback.redirected(),/\/damage\.html#damageCloud$/);
 assert.equal(sessionData.size,0);
});

test('damage save preserves cloud research when only a local draft exists',async()=>{
 const saved={current:{intelligence:3},target:{},notes:{}};
 const draft={current:{intelligence:2},target:{intelligence:5},notes:{}};
 const h=mock({isDamage:true,profile:{...PROFILE,research:{version:1,draft}},local:[A],
  remote:{selected:[B],damage_profile:{...PROFILE,research:{version:1,saved}}}});
 await h.settle();
 await h.click('collectionCloudSave');
 assert.deepEqual(JSON.parse(JSON.stringify(h.remote().damage_profile.research)),{version:1,draft,saved});
 await h.click('collectionCloudLoad');await h.settle();
 assert.deepEqual(JSON.parse(JSON.stringify(h.applied().profile.research)),{version:1,draft,saved});
});

test('a collection-only save preserves the existing damage profile',async()=>{
 const h=mock({local:[A],remote:{selected:[B],damage_profile:PROFILE}});
 await h.settle();
 await h.click('collectionCloudSave');
 assert.deepEqual(h.remote().damage_profile,PROFILE);
 assert.deepEqual([...h.remote().selected],[A]);
});
test('cloud progress restores automatically when local is empty',async()=>{
 const h=mock({remote:{selected:[B]}});await h.settle();
 assert.ok(h.selected.has(B));assert.equal(h.writes(),0);
 assert.deepEqual(JSON.parse(h.storage.get('starro_collection_selected')),[B]);
});
test('conflicting local and cloud data do not overwrite until user chooses',async()=>{
 const h=mock({local:[A],remote:{selected:[B]}});await h.settle();
 assert.equal(h.writes(),0);assert.ok(h.selected.has(A));
 h.click('collectionCloudLoad');await h.settle();
 assert.ok(h.selected.has(B));assert.ok(!h.selected.has(A));
});
test('missing table errors are visible and leave local progress alone',async()=>{
 const h=mock({local:[A],error:{code:'PGRST205',message:'Table not found'}});await h.settle();
 assert.match(h.els.collectionCloudStatus.textContent,/collection_progress_setup.sql/);
 assert.ok(h.selected.has(A));
});
test('logged-out edits remain on device',async()=>{
 const h=mock({logged:false});await h.settle();
 h.selected.add(A);h.context.window.StarroCollectionCloud.scheduleSave();await h.settle();
 assert.equal(h.writes(),0);
 assert.deepEqual(JSON.parse(h.storage.get('starro_collection_selected')),[A]);
});
test('all pages include the same fourteen valid section routes',()=>{
 const routes=['index.html','game.html','enchant.html','identify.html','collection.html','encyclopedia.html','equipment.html','guyun.html','CASH.html','shadow.html','damage.html','skills.html','research.html','admin.html'];
 const files=[...routes,'catalog.html','equipment-atlas.html','monsters.html'];
 for(const name of files){
  const html=fs.readFileSync(path.join(root,name),'utf8');
  const nav=html.match(/<nav\b[^>]*data-starro-unified-nav[^>]*>[\s\S]*?<\/nav>/);
  assert.ok(nav,'navigation missing in '+name);
  assert.deepEqual([...nav[0].matchAll(/href="([^"]+)"/g)].map(x=>x[1]),routes,'routes differ in '+name);
 }
});

test('disabled Google provider and missing cloud table show specific problems while preserving local progress',async()=>{
 const h=mock({local:[A],logged:false,backend:{google:false,missing:true}});
 await h.settle();
 assert.equal(h.els.collectionGoogleLogin.disabled,true);
 assert.match(h.els.collectionCloudStatus.textContent,/Google 登入尚未啟用/);
 assert.match(h.els.collectionCloudStatus.textContent,/collection_progress_setup.sql/);
 assert.ok(h.selected.has(A));
 assert.equal(h.writes(),0);
});

test('empty cloud never replaces nonempty local progress',async()=>{
 const h=mock({local:[A],remote:{selected:[]}});await h.settle();
 h.click('collectionCloudLoad');await h.settle();
 assert.ok(h.selected.has(A));assert.match(h.els.collectionCloudStatus.textContent,/0 項/);assert.equal(h.writes(),0);
});
test('clearing the final selection never automatically erases cloud',async()=>{
 const h=mock({local:[A],remote:{selected:[A]}});await h.settle();
 h.selected.clear();h.context.window.StarroCollectionCloud.scheduleSave();await h.settle();
 assert.deepEqual([...h.remote().selected],[A]);assert.equal(h.writes(),0);
});
test('unknown cloud collection key does not get silently discarded',async()=>{
 const unknown='特殊收藏|99|新收藏';
 const h=mock({local:[A],remote:{selected:[unknown]}});await h.settle();
 h.click('collectionCloudLoad');await h.settle();
 assert.ok(h.selected.has(A));assert.match(h.els.collectionCloudStatus.textContent,/尚未對應/);assert.equal(h.writes(),0);
});
test('bulk simulation pauses cloud until explicit save',async()=>{
 const h=mock({local:[A],remote:{selected:[A]}});await h.settle();
 h.context.window.StarroCollectionCloud.pauseAutosave();h.selected.add(B);h.context.window.StarroCollectionCloud.scheduleSave();await h.settle();
 assert.equal(h.writes(),0);assert.deepEqual([...h.remote().selected],[A]);
 h.click('collectionCloudSave');await h.settle();assert.deepEqual([...h.remote().selected],[A,B].sort());assert.equal(h.writes(),1);
});
test('immediate restore after adding a collection flushes pending autosave first',async()=>{const h=mock({local:[A],remote:{selected:[A]}});await h.settle();h.selected.add(B);h.context.window.StarroCollectionCloud.scheduleSave();h.click('collectionCloudLoad');await h.settle();assert.deepEqual([...h.remote().selected],[A,B].sort());assert.ok(h.selected.has(B));});
test('manual save followed by restore preserves new selection',async()=>{const h=mock({local:[A],remote:{selected:[A]}});await h.settle();h.selected.add(B);h.click('collectionCloudSave');await h.settle();h.click('collectionCloudLoad');await h.settle();assert.ok(h.selected.has(B));assert.equal(h.remote().selected.length,2);});

test('automatic saves cannot overwrite a newer device; loading it remains available',async()=>{
 const h=mock({local:[A],remote:{selected:[A]}});await h.settle();
 h.updateRemote({selected:[A,B]});
 h.context.window.StarroCollectionCloud.scheduleSave();await h.settle();
 assert.equal(h.writes(),0);
 assert.match(h.els.collectionCloudStatus.textContent,/其他裝置/);
 h.click('collectionCloudLoad');await h.settle();
 assert.deepEqual([...h.selected],[A,B]);
});
test('a concurrent write after manual confirmation is preserved',async()=>{
 const h=mock({local:[A],remote:{selected:[A]}});await h.settle();
 h.beforeWrite(()=>h.updateRemote({selected:[B]}));
 await h.click('collectionCloudSave');
 assert.equal(h.writes(),0);
 assert.deepEqual(h.remote().selected,[B]);
 assert.ok(h.selected.has(A));
});
test('a concurrent first save does not overwrite an existing row',async()=>{
 const h=mock();await h.settle();
 h.beforeWrite(()=>h.updateRemote({selected:[B]}));
 h.selected.add(A);h.context.window.StarroCollectionCloud.scheduleSave();await h.settle();
 assert.equal(h.writes(),0);
 assert.deepEqual(h.remote().selected,[B]);
});
test('Google sign-in uses the current route; logout flushes saves and preserves device data',async()=>{
 const h=mock({logged:false});await h.settle();
 await h.click('collectionGoogleLogin');
 assert.equal(h.oauthOptions().provider,'google');
 assert.ok(h.oauthOptions().options.redirectTo.endsWith('/collection-advanced.html'));
 h.signIn();await h.settle();
 h.selected.add(B);h.context.window.StarroCollectionCloud.scheduleSave();
 await h.click('collectionGoogleLogout');
 assert.equal(h.logoutOptions().scope,'local');
 assert.deepEqual([...h.remote().selected],[B]);
 assert.deepEqual([...h.selected],[B]);
 h.signIn();await h.settle();
 assert.match(h.els.collectionCloudStatus.textContent,/一致/);
});
