(function(root){
'use strict';

const itemKey=value=>value.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const add=(map,key,amount)=>map.set(key,(map.get(key)||0n)+amount);

function readPlanner(stockText,recipeText,inputs,knownItems=[],confirmedExchanges=[]){
 const names=new Map(),aliases=new Map(),stock=new Map(),recipes=new Map();
 for(const [name,id] of [...knownItems,...inputs]){
  names.set(id,name);
  for(const alias of [name,id,'#'+id])aliases.set(itemKey(alias),id);
 }
 for(const {id,name,aliases:otherNames=[]} of confirmedExchanges){
  names.set(id,name);
  for(const alias of [id,name,...otherNames])aliases.set(itemKey(alias),id);
 }
 const identify=value=>{
  const normalized=itemKey(value);
  if(!normalized)throw Error('道具名稱或編號不可留空');
  const id=aliases.get(normalized)||normalized;
  if(!names.has(id))names.set(id,value);
  return id;
 };
 const quantity=(value,minimum)=>{
  if(!/^\d+$/.test(value)||BigInt(value)<minimum)throw Error('數量須為'+(minimum?'正整數':'非負整數'));
  return BigInt(value);
 };
 const readLines=(text,label,read)=>{
  for(const [index,line] of text.split(/\r?\n/).entries()){
   if(!line.trim())continue;
   try{read(line.split(/[|｜]/).map(field=>field.trim()));}
   catch(error){throw Error(label+'第 '+(index+1)+' 行：'+error.message);}
  }
 };
 readLines(stockText,'庫存',fields=>{
  if(fields.length!==2)throw Error('請用「道具 | 數量」');
  add(stock,identify(fields[0]),quantity(fields[1],0n));
 });
 readLines(recipeText,'配方',fields=>{
  if(fields.length<4||fields.length%2)throw Error('請用「產物 | 產量 | 材料 | 用量」');
  const id=identify(fields[0]),yieldCount=quantity(fields[1],1n);
  if(recipes.has(id))throw Error(names.get(id)+' 已有配方，請保留要試算的一份');
  const materials=new Map();
  for(let i=2;i<fields.length;i+=2){
   const material=identify(fields[i]);
   if(id==='60779'&&/^封印的鎖鏈(?:\[1\]|1洞|\(1洞\))$/.test(itemKey(names.get(material)))){
    throw Error('封印的鎖鏈 [1] 不可兌換死亡女巫的寶箱');
   }
   add(materials,material,quantity(fields[i+1],1n));
  }
  recipes.set(id,{yieldCount,materials});
 });
 const replaced=[];
 for(const {id,input} of confirmedExchanges){
  if(recipes.has(id))replaced.push(names.get(id));
  recipes.set(id,{yieldCount:1n,materials:new Map([[input,5n]]),exchange:true});
 }
 return {names,stock,recipes,replaced,identify};
}

function dependencyOrder(inputs,{recipes,names}){
 const visited=new Set(),visiting=new Set(),order=[];
 function visit(id){
  if(visited.has(id))return;
  if(visiting.has(id))throw Error('配方有循環，請檢查 '+names.get(id)+' 的材料');
  visiting.add(id);
  for(const material of recipes.get(id)?.materials.keys()||[])visit(material);
  visiting.delete(id);
  visited.add(id);
  order.push(id);
 }
 for(const id of recipes.keys())visit(id);
 for(const [,id] of inputs)visit(id);
 return order;
}

function requirementPlan(id,needed,order,{stock,recipes}){
 const demands=new Map([[id,needed]]),missing=new Map(),steps=[];
 let batches=0n;
 for(let i=order.length-1;i>=0;i--){
  const product=order[i],shortage=(demands.get(product)||0n)-(stock.get(product)||0n);
  if(shortage<=0n)continue;
  const recipe=recipes.get(product);
  if(!recipe){
   missing.set(product,shortage);
   continue;
  }
  const count=(shortage+recipe.yieldCount-1n)/recipe.yieldCount;
  for(const [material,amount] of recipe.materials)add(demands,material,amount*count);
  batches+=count;
  steps.push({id:product,batches:count,produced:recipe.yieldCount*count});
 }
 return {missing,steps:steps.reverse(),batches};
}

function stockUpperBounds(order,{stock,recipes}){
 const limits=new Map();
 for(const id of order){
  let bound=stock.get(id)||0n;
  const recipe=recipes.get(id);
  if(recipe){
   // Shared ingredients may lower this bound. The exact check aggregates all demands.
   const batches=[...recipe.materials].map(([material,amount])=>limits.get(material)/amount)
    .reduce((min,count)=>count<min?count:min);
   bound+=batches*recipe.yieldCount;
  }
  limits.set(id,bound);
 }
 return limits;
}

function maxAvailable(id,owned,upper,order,data){
 let low=owned,high=upper;
 while(low<high){
  const middle=(low+high+1n)/2n;
  if(requirementPlan(id,middle,order,data).missing.size)high=middle-1n;
  else low=middle;
 }
 return low;
}

const compareCount=(a,b)=>a<b?-1:a>b?1:0;
function planRoutes(inputs,targetCount,data){
 const needed=targetCount*5n;
 const order=dependencyOrder(inputs,data),limits=stockUpperBounds(order,data);
 const rows=inputs.map(([name,id,source])=>{
  const owned=data.stock.get(id)||0n,available=maxAvailable(id,owned,limits.get(id),order,data);
  const route=requirementPlan(id,needed,order,data);
  return {id,name,source,owned,available,craftable:available-owned,exchanges:available/5n,
   remainder:available%5n,...route,ready:route.missing.size===0,hasRecipe:data.recipes.has(id),
   missingTotal:[...route.missing.values()].reduce((sum,count)=>sum+count,0n)};
 });
 rows.sort((a,b)=>
  Number(b.ready)-Number(a.ready)||
  (a.ready?compareCount(a.batches,b.batches):
   a.missing.size-b.missing.size||compareCount(a.missingTotal,b.missingTotal)||compareCount(a.batches,b.batches)));
 return {needed,rows,best:rows.find(route=>route.ready)||null};
}

function planTarget(id,needed,data){
 if(!data.recipes.has(id))return null;
 const stock=new Map(data.stock),owned=stock.get(id)||0n;
 stock.delete(id); // The goal is the quantity the player wants to obtain.
 const next={...data,stock};
 const order=dependencyOrder([[data.names.get(id),id]],next),limits=stockUpperBounds(order,next);
 const route=requirementPlan(id,needed,order,next);
 return {id,name:data.names.get(id),owned,craftable:maxAvailable(id,0n,limits.get(id),order,next),
  ...route,ready:route.missing.size===0,hasRecipe:true};
}

const api={readPlanner,planRoutes,planTarget,itemKey};
root.StarroExchangePlanner=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
