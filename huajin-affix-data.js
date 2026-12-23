/* Shared by the Huajin identification simulators and shadow equipment loadout. */
const STARRO_HUAJIN_AFFIXES = (() => {
  const first = ['STR','AGI','VIT','INT','DEX','LUK'].map(name => [name,1,10,'']);
  const second = ['P.ATK','S.MATK','C.RATE'].map(name => [name,1,10,'']);
  const sharedGroups = [{min:1,max:5,w:95},{min:6,max:10,w:4.5}];

  function pool(name,groups){
    return {groups,rows:[first,second,[[name,groups[0].min,groups.at(-1).max,'%']]]};
  }

  return {
    huajinArmor:pool('全技能終傷',[...sharedGroups,{min:11,max:14,w:0.45},{min:15,max:15,w:0.05}]),
    huajinAccessory:pool('全技能傷害',[...sharedGroups,{min:11,max:19,w:0.5},{min:20,max:20,w:0.1}])
  };
})();
