// The live score a manager sees while filling in an evaluation.
// Moved unchanged from tools/performance-mgt (Index.html). VERBATIM functions are compared with the original by core.test.cjs.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.PERCore = root.PERCore || {}).portal = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
// weights: { goals, behavioral, leadership, technical }; employee: one item of evaluationPortalEmployees.
return function create(weights, employee) {
const evaluationPortalState = { data: { weights: weights }, selectedEmployee: employee };

// ===== VERBATIM =====

function evaluationItemsV2(e){var a=[];(e&&e.goals||[]).forEach(function(i){a.push(Object.assign({},i,{type:i.type||'هدف'}))});(e&&e.competencies||[]).forEach(function(i){a.push(Object.assign({},i))});return a}
function evaluationTypeWeightV2(t){var w=(evaluationPortalState.data||{}).weights||{},employee=evaluationPortalState.selectedEmployee||evaluationPortalState.selected||null,key;if(String(t||'')==='هدف')key='goals';else if(String(t||'').indexOf('سلوكية')>=0)key='behavioral';else if(String(t||'').indexOf('قيادية')>=0)key='leadership';else key='technical';var value=Number(w[key])||0;if(!employee)return value;var items=evaluationItemsV2(employee),available=['goals','behavioral','leadership','technical'].filter(function(k){return(k!=='leadership'||employee.isSupervisory)&&items.some(function(i){return evaluationSectionKeyV2(i.type)===k})});if(available.indexOf(key)<0)return 0;var total=available.reduce(function(sum,k){return sum+(Number(w[k])||0)},0);return total?Math.round(value*1000/total)/10:0}
function evaluationSectionKeyV2(t){var v=String(t||'');if(v==='هدف')return'goals';if(v.indexOf('سلوكية')>=0)return'behavioral';if(v.indexOf('قيادية')>=0)return'leadership';return'technical'}
function evaluationSectionNameV2(t){var k=evaluationSectionKeyV2(t);return k==='goals'?'الأهداف والمهام طويلة الأمد':k==='behavioral'?'الجدارات السلوكية':k==='leadership'?'الجدارات القيادية':'الجدارات الفنية'}
function evaluationAverageV2(a,weighted){var v=(a||[]).filter(function(i){return i.score!==null&&i.score!==''&&!isNaN(Number(i.score))});if(!v.length)return null;var divisor=weighted?v.reduce(function(s,i){return s+(Number(i.weight)||0)},0):v.length;if(!divisor)return null;return v.reduce(function(s,i){return s+Number(i.score)*(weighted?(Number(i.weight)||0):1)},0)/divisor}
function evaluationCalculateV2(a){var g={goals:[],behavioral:[],leadership:[],technical:[]};(a||[]).forEach(function(i){g[evaluationSectionKeyV2(i.type)].push(i)});var r={sections:{},final:null},sum=0,total=0;Object.keys(g).forEach(function(k){var av=evaluationAverageV2(g[k],k==='goals');r.sections[k]=av;var w=evaluationTypeWeightV2(k==='goals'?'هدف':k==='behavioral'?'سلوكية':k==='leadership'?'قيادية':'فنية');if(av!==null&&w>0){sum+=av*w;total+=w}});r.final=total?sum/total:null;return r}
function evaluationFormatScoreV2(v){return v===null||v===undefined||isNaN(Number(v))?'—':(Math.round(Number(v)*10)/10)+'%'}

// ===== END =====

return { evaluationItemsV2, evaluationTypeWeightV2, evaluationSectionKeyV2, evaluationSectionNameV2, evaluationAverageV2, evaluationCalculateV2, evaluationFormatScoreV2 };
};
});
