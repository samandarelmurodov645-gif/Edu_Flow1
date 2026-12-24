// Small safe parser for typed answers: text -> {s: shape, v: numbers} and LaTeX preview
(function(root){
const FN={sqrt:[1,Math.sqrt],ln:[1,Math.log],lg:[1,Math.log10],log:[2,(a,b)=>Math.log(b)/Math.log(a)],
 sin:[1,Math.sin],cos:[1,Math.cos],tg:[1,Math.tan],ctg:[1,x=>1/Math.tan(x)],arctg:[1,Math.atan],arcsin:[1,Math.asin],arccos:[1,Math.acos]};
function tokens(src){
  const s=src.replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/pi/gi,'π').replace(/√/g,' sqrt ').replace(/,/g,'.');
  const out=[];const re=/\s*(\d+(?:\.\d+)?|arctg|arcsin|arccos|sqrt|ctg|tg|sin|cos|log|ln|lg|π|∞|∪|°|[-+*/^();\[\]{}]|e)/y;
  let i=0,prevNum=false;
  while(i<s.length){
    if(!s.slice(i).trim())break;
    re.lastIndex=i;const m=re.exec(s);
    if(!m)throw new Error('bad');
    const isNum=/^\d/.test(m[1]);
    if(isNum&&prevNum)throw new Error('bad');
    prevNum=isNum;out.push(m[1]);i=re.lastIndex;
  }
  return out;
}
function parser(t){
  let i=0;
  const peek=()=>t[i],eat=x=>{if(t[i]!==x)throw new Error('bad');i++};
  const startsAtom=x=>x!==undefined&&(/^\d/.test(x)||x==='π'||x==='e'||x==='('||x==='∞'||x in FN);
  function expr(){let a=term();while(peek()==='+'||peek()==='-'){const op=t[i++];a={op,a,b:term()}}return a}
  function term(){let a=unary();for(;;){
    if(peek()==='*'||peek()==='/'){const op=t[i++];a={op,a,b:unary()}}
    else if(startsAtom(peek()))a={op:'imp',a,b:power()};else return a}}
  function unary(){if(peek()==='-'){i++;return{op:'neg',a:unary()}}if(peek()==='+'){i++;return unary()}return power()}
  function power(){let a=atom();if(peek()==='°')i++;if(peek()==='^'){i++;a={op:'^',a,b:unary()}}return a}
  function atom(){
    const x=t[i++];
    if(x===undefined)throw new Error('bad');
    if(/^\d/.test(x))return{op:'num',v:Number(x),s:x};
    if(x==='π')return{op:'pi'};if(x==='e')return{op:'e'};if(x==='∞')return{op:'inf'};
    if(x==='('){const a=expr();eat(')');return{op:'par',a}}
    if(x in FN){
      const n=FN[x][0];let args=[];
      if(peek()==='('){i++;args.push(expr());while(peek()===';'){i++;args.push(expr())}eat(')')}
      else args=[power()];
      if(args.length!==n)throw new Error('bad');
      return{op:'fn',f:x,args}}
    throw new Error('bad');
  }
  return{expr,peek,eat,next:()=>t[i++],done:()=>i>=t.length,pos:()=>i};
}
function val(n){
  switch(n.op){
    case'num':return n.v;case'pi':return Math.PI;case'e':return Math.E;case'inf':return Infinity;
    case'par':return val(n.a);case'neg':return-val(n.a);
    case'+':return val(n.a)+val(n.b);case'-':return val(n.a)-val(n.b);
    case'*':case'imp':return val(n.a)*val(n.b);case'/':return val(n.a)/val(n.b);
    case'^':return Math.pow(val(n.a),val(n.b));
    case'fn':return FN[n.f][1](...n.args.map(val));
  }
}
const strip=n=>n.op==='par'?n.a:n;
function tex(n){
  switch(n.op){
    case'num':return n.s.replace('.','{,}');case'pi':return'\\pi';case'e':return'e';case'inf':return'\\infty';
    case'par':return'\\left('+tex(n.a)+'\\right)';case'neg':return'-'+tex(n.a);
    case'+':return tex(n.a)+'+'+tex(n.b);case'-':return tex(n.a)+'-'+tex(n.b);
    case'*':return tex(n.a)+'\\cdot '+tex(n.b);case'imp':return tex(n.a)+'\\,'+tex(n.b);
    case'/':return'\\frac{'+tex(strip(n.a))+'}{'+tex(strip(n.b))+'}';
    case'^':return'{'+tex(n.a)+'}^{'+tex(strip(n.b))+'}';
    case'fn':if(n.f==='sqrt')return'\\sqrt{'+tex(strip(n.args[0]))+'}';
      if(n.f==='log')return'\\log_{'+tex(n.args[0])+'}\\left('+tex(n.args[1])+'\\right)';
      return'\\operatorname{'+n.f+'}\\left('+tex(strip(n.args[0]))+'\\right)';
  }
}
const num=x=>{if(Number.isNaN(x))throw new Error('bad');return x===Infinity?'inf':x===-Infinity?'-inf':x};
function parse(src){
  const t=tokens(String(src).replace(/^\s*[a-z]\s*=/i,''));
  if(!t.length||t.length>200)throw new Error('bad');
  const p=parser(t);let shape=[],v=[],latex=[];
  const listed=()=>{const items=[p.expr()];while(p.peek()===';'){p.next();items.push(p.expr())}return items};
  for(;;){
    const first=p.peek();
    let done=false;
    if(first==='{'){p.next();const it=listed();p.eat('}');
      const xs=it.map(n=>num(val(n))).sort((a,b)=>a-b);shape.push('{'+xs.length+'}');v.push(...xs);latex.push('\\{'+it.map(tex).join(';\\,')+'\\}');done=true}
    else if(first==='('||first==='['){
      // an interval if a ';' sits at depth 1 of this bracket
      let d=0,k,iv=false;
      const rest=t.slice(p.pos());
      for(k=0;k<rest.length;k++){const c=rest[k];if(c==='('||c==='[')d++;else if(c===')'||c===']'){d--;if(!d)break}else if(c===';'&&d===1)iv=true}
      if(iv){p.next();const a=p.expr();p.eat(';');const b=p.expr();const close=p.next();if(close!==')'&&close!==']')throw new Error('bad');
        shape.push(first+';'+close);v.push(num(val(a)),num(val(b)));latex.push('\\left'+first+tex(a)+';\\,'+tex(b)+'\\right'+close);done=true}
    }
    if(!done){const it=listed();
      if(it.length===1){v.push(num(val(it[0])));shape.push('n');latex.push(tex(it[0]))}
      else{const xs=it.map(n=>num(val(n))).sort((a,b)=>a-b);v.push(...xs);shape.push('{'+xs.length+'}');latex.push(it.map(tex).join(';\\,'))}}
    if(p.peek()==='∪'){p.next();continue}
    break;
  }
  if(!p.done())throw new Error('bad');
  return{s:shape.join('u'),v,tex:latex.join('\\cup ')};
}
root.MSMath={parse};
if(typeof module!=='undefined')module.exports=root.MSMath;
})(typeof window!=='undefined'?window:globalThis);
