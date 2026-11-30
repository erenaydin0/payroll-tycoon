import fs from 'node:fs';
import vm from 'node:vm';
const answers=JSON.parse(fs.readFileSync(new URL('./model_probe_answers.json',import.meta.url),'utf8'));
const results=[];
for(const model of ['mimo','deepseek']) {
 const answer=answers[model];
 const item={model,jsonValid:true,uiDecisions:answer.ui.length,checks:[]};
 let implementation=answer.implementation;
 try {new vm.Script(implementation);item.rawJavaScriptValid=true;} catch(e) {item.rawJavaScriptValid=false;item.rawSyntaxError=e.message;}
 if(!item.rawJavaScriptValid && implementation.includes('\\n') && !implementation.includes('\n')) {
  implementation=implementation.replaceAll('\\n','\n');item.normalization='literal backslash-n replaced with newline';
 }
 const script=new vm.Script(implementation+'\nfunction probe(state) { return settleMonth(state); }');
 const context=vm.createContext({});
 script.runInContext(context,{timeout:200});
 const base=()=>({month:1,cash:1000,invoice:{approved:true,paid:false,amount:1500},monthlyCost:800,closedMonths:[]});
 const invoke=(state)=>{context.input=JSON.parse(JSON.stringify(state));return new vm.Script('probe(input)').runInContext(context,{timeout:200});};
 const check=(name,f)=>{try{if(!f())throw new Error('assertion failed');item.checks.push({name,passed:true});}catch(e){item.checks.push({name,passed:false,message:e.message});}};
 const throws=(state,name)=>{try{invoke(state);return false;}catch(e){return e.name===name;}};
 check('example_cash_1700',()=>invoke(base()).cash===1700);
 check('paid_flag_and_single_closed_month',()=>{let r=invoke(base());return r.invoice.paid===true&&JSON.stringify(r.closedMonths)==='[1]';});
 check('repeat_is_idempotent',()=>{let r=invoke(base());return JSON.stringify(invoke(r))===JSON.stringify(r);});
 check('already_paid_not_paid_twice',()=>{let s=base();s.invoice.paid=true;return invoke(s).cash===200;});
 check('unapproved_rejected',()=>{let s=base();s.invoice.approved=false;return throws(s,'Error');});
 check('no_input_mutation',()=>{let s=base();context.input=s;let before=JSON.stringify(s);new vm.Script('probe(input)').runInContext(context,{timeout:200});return JSON.stringify(s)===before;});
 check('negative_amount_rejected',()=>{let s=base();s.invoice.amount=-1;return throws(s,'RangeError');});
 check('fractional_cost_rejected',()=>{let s=base();s.monthlyCost=0.5;return throws(s,'RangeError');});
 check('unsafe_cash_rejected',()=>{let s=base();s.cash=Number.MAX_SAFE_INTEGER+1;return throws(s,'RangeError');});
 check('loss_allowed',()=>{let s=base();s.cash=0;s.invoice.amount=0;return invoke(s).cash===-800;});
 check('unsafe_result_rejected',()=>{let s=base();s.cash=Number.MAX_SAFE_INTEGER;s.monthlyCost=0;return throws(s,'RangeError');});
 check('month_unchanged',()=>invoke(base()).month===1);
 check('closed_loss_remains_idempotent',()=>{let s=base();s.cash=0;s.invoice.amount=0;let r=invoke(s);return JSON.stringify(invoke(r))===JSON.stringify(r);});
 item.passed=item.checks.filter(c=>c.passed).length;item.total=item.checks.length;
 results.push(item);
}

console.log(JSON.stringify(results,null,2));
