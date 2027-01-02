// Street Rush engine voice. Plays real engine recordings by revs: every grain starts on the same
// point of the engine cycle as the one before it, so the note stays whole while the revs move.
const sat=(v,l=0,h=1)=>v<l?l:v>h?h:v,TAU=Math.PI*2;
class Layer{// one recorded behaviour (pulling, coasting or idling) of one engine
 constructor(pieces,kind,ratio){this.p=pieces.filter(p=>p.kind===kind);this.kind=kind;this.ratio=ratio;this.h=[];this.last=-99;this.lastPiece=null;this.clock=0;
  this.min=1e9;this.max=0;for(const p of this.p){for(const r of p.rpm){if(r<this.min)this.min=r;if(r>this.max)this.max=r}}}
 pick(want){let best=null,score=1e9;for(const p of this.p){const n=p.cy.length-1;let k=-1,e=1e9;for(let i=1,z=n-(n>40?14:6);i<z;i++){const d=Math.abs(p.rpm[i]-want);if(d<e){e=d;k=i}}
   if(k<0)continue;let s=e/want+(p===this.lastPiece?(Math.abs(k-this.last)<5?.012:0):.009)+Math.random()*.006;if(s<score){score=s;best=[p,k]}}
  return best}
 spawn(want,frac,first){const c=this.kind==='idle'?(()=>{const p=this.p[Math.random()*this.p.length|0];return[p,1+(Math.random()*(p.cy.length-9)|0)]})():this.pick(want);if(!c)return;const [p,k0]=c;
  const k=Math.max(1,Math.min(p.cy.length-7,k0+(this.kind==='idle'?0:(Math.random()*3-1|0)))),a=p.cy[k],b=p.cy[k+1];this.last=k;this.lastPiece=p;
  for(const h of this.h)h.dir=-1;this.h.push({p,c:k,s:a+(b-a)*frac,g:first?1:0,dir:1,age:0});this.clock=0}
 // adds n samples into out, scaled by gain a0..a1
 run(out,n,rpm,trend,a0,a1,rate){if(!this.p.length)return;const near=Math.max(this.min,Math.min(this.max,rpm));this.clock+=n;
  let main=this.h[this.h.length-1];
  if(!main||main.dir<0)this.spawn(near,0,true),main=this.h[this.h.length-1];
  if(!main)return;
  {const p=main.p,rec=p.rpm[main.c],off=Math.log(rec/near),left=p.cy.length-2-main.c,tol=this.kind==='idle'?9:.034,min=rate*.03;
   if(this.clock>min&&(this.h.length<4||left<3)&&(Math.abs(off)>tol||left<5||this.kind==='idle'&&this.clock>rate*(1.1+.5*Math.random()))){
    const a=p.cy[main.c],b=p.cy[main.c+1],frac=sat((main.s-a)/(b-a),0,.999),i=main.c,span=Math.min(8,p.rpm.length-1-i),slope=span>1?Math.log(p.rpm[i+span]/p.rpm[i])/((p.cy[i+span]-p.cy[i])/p.sr):0,lead=(slope-trend>0?-1:1)*tol*(.45+.4*Math.random());
    this.spawn(near*(1+(this.kind==='idle'?0:lead)),frac,false)}}
  const fade=1/Math.max(rate*.02,Math.min(rate*.085,rate*120/Math.max(500,rpm)*2.2)),da=(a1-a0)/n;
  for(let q=this.h.length-1;q>=0;q--){const h=this.h[q],p=h.p,x=p.pcm;while(h.c<p.cy.length-2&&h.s>=p.cy[h.c+1])h.c++;
   const a=p.cy[h.c],b=p.cy[h.c+1]||a+1,f=sat((h.s-a)/(b-a)),rec=p.rpm[h.c]+((p.rpm[h.c+1]||p.rpm[h.c])-p.rpm[h.c])*f,inc=rpm/rec*p.sr/rate;let s=h.s,g=h.g,amp=a0;
   if(s+inc*n+3>=x.length){h.dir=-1;if(s+3>=x.length){this.h.splice(q,1);continue}}
   for(let i=0;i<n;i++){const j=s|0,t=s-j,A=x[j-1]||0,B=x[j]||0,C=x[j+1]||0,D=x[j+2]||0;if(h.dir>0){if(g<1){g+=fade;if(g>1)g=1}}else{g-=fade;if(g<0)g=0}
    const w=g===1?1:g<=0?0:Math.pow(g,.75);out[i]+=(B+.5*t*(C-A+t*(2*A-5*B+4*C-D+t*(3*(B-C)+D-A))))*w*amp;s+=inc;amp+=da}
   h.s=s;h.g=g;h.age+=n;if(h.dir<0&&g<=0)this.h.splice(q,1)}}
}
class Filter{constructor(){this.a=this.b=0}bp(x,f,q,rate){// state-variable band pass
  const g=Math.tan(Math.PI*Math.min(.45,f/rate)),k=1/q,a1=1/(1+g*(g+k)),v3=x-this.b,v1=a1*this.a+g*a1*v3,v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.low=v2;return v1*k}}
class StreetEngine extends AudioWorkletProcessor{
 constructor(){super();this.banks={};this.cars={};this.layers=[];this.rpm=900;this.goal=900;this.trend=0;this.load=0;this.wantLoad=0;this.spool=0;this.gas=0;this.speed=0;this.red=7000;this.pops=[];this.popUntil=0;this.popNext=0;this.popRate=0;this.popLoud=0;this.t=0;this.bov=null;this.f=[new Filter,new Filter,new Filter,new Filter,new Filter];this.whine=0;this.elec=0;this.wheel=0;this.gearW=0;this.lvl=[0,0,0];this.pipe=new Float32Array(1024);this.pi=0;this.pl=0;this.lp=0;this.limit=0;this.car=null;this.on=0;
  this.port.onmessage=e=>this.msg(e.data)}
 msg(m){
  if(m.bank){const pcm=new Int16Array(m.pcm),f=new Float32Array(pcm.length);for(let i=0;i<f.length;i++)f[i]=pcm[i]/32000;this.banks[m.bank]=m.meta.pieces.map(p=>({kind:p.kind,cy:Float64Array.from(p.cy),rpm:Float32Array.from(p.rpm),pcm:f.subarray(p.at,p.at+p.n),sr:m.meta.sr}));this.wire()}
  if(m.car){this.car=m.car;this.wire()}
  if(m.samples)this.pop=m.samples.map(a=>new Float32Array(a));
  if(m.s){const s=m.s;this.goal=s[0];this.wantLoad=s[1];this.spool=s[2];this.speed=s[3];this.gas=s[4];this.on=s[5];this.wheel=s[6]||0}
  if(m.ev==='lift')this.lift(m.k||1);if(m.ev==='shift')this.crack(m.k||1);if(m.ev==='limit')this.limitPop()}
 wire(){const c=this.car;if(!c)return;if(this.wired===c.key&&this.layers.length===c.mix.length)return;const L=[];for(const m of c.mix){const b=this.banks[m.bank];if(!b)return;L.push({m,on:new Layer(b,'on'),off:new Layer(b,'off'),idle:new Layer(b,'idle')})}this.layers=L;this.wired=c.key;this.red=c.red;this.lvl=[0,0,0]}
 lift(k){const c=this.car,r=this.rpm/this.red;if(!c)return;
  if(c.pops&&r>.42){this.popRate=c.pops*(.5+.8*r);this.popLoud=(c.popLoud||1)*(.45+.6*r)*k;this.popUntil=this.t+(.25+1.05*Math.random()*sat(r*1.2))*(c.popLong||1);this.popNext=this.t+.03+.05*Math.random()}
  if(c.bov&&this.spool>.3)this.bov={type:c.bov,t:0,k:sat(this.spool)*(c.bovLoud||1)*k,seed:Math.random()}}
 crack(k){const c=this.car;if(!c||!c.crack)return;this.bang((c.crack)*k*(.6+.5*this.rpm/this.red),1);if(Math.random()<.5)this.popNext=this.t+.05,this.popUntil=this.t+.16,this.popRate=c.pops||6,this.popLoud=.5*(c.popLoud||1)}
 limitPop(){const c=this.car;if(c&&c.pops)this.bang(.35*(c.popLoud||1)*(.6+.6*Math.random()),0)}
 bang(a,big){this.port.postMessage({bang:a,big});if(this.pops.length>9)this.pops.shift();const r=Math.random;this.pops.push({t:0,a,f:(big?72:88)+r()*60,tb:.02+.02*r()+(big?.018:0),tc:.004+.009*r()+(big?.004:0),tt:.04+.05*r()+(big?.03:0),ph:r()*TAU,c:.55+.6*r(),smp:this.pop&&this.pop.length?this.pop[r()*this.pop.length|0]:null,sp:0,sr:.82+.42*r()})}
 process(_,outs){const E=outs[0][0],P=outs[1]&&outs[1][0],X=outs[2]&&outs[2][0],n=E.length,rate=sampleRate,dt=n/rate,c=this.car;this.t+=dt;if(!c)return true;
  // the revs glide between game updates
  const before=this.rpm,k=1-Math.exp(-dt*(Math.abs(this.goal-this.rpm)>600?34:48));this.rpm+=(this.goal-this.rpm)*k;const tr=Math.log(this.rpm/before)/dt;this.trend+=(tr-this.trend)*(1-Math.exp(-dt*14));this.load+=(this.wantLoad-this.load)*(1-Math.exp(-dt*(this.wantLoad>this.load?38:26)));
  const wob=1+.0022*Math.sin(this.t*7.3)+.0016*Math.sin(this.t*12.9);
  if(this.layers.length&&this.on){const w=Math.pow(sat(this.load),.62);
   for(const L of this.layers){const src=this.rpm*(L.m.scale||1)*wob,idleRpm=L.idle.max||900,lowest=Math.max(L.on.min||1200,idleRpm*1.15),z=sat((src-idleRpm*1.08)/(Math.max(lowest*1.05,idleRpm*1.5)-idleRpm*1.08)),run=Math.sqrt(z),idle=L.idle.p.length?Math.sqrt(1-z):0,g=L.m.gain||1,on=run*w*g,off=run*Math.sqrt(Math.max(0,1-w*w))*g*(L.m.off||.8),old=L.g||(L.g=[0,0,0]);
    if(on>.004||old[0]>.004)L.on.run(E,n,src,this.trend,old[0],on,rate);if(off>.004||old[1]>.004)(L.off.p.length?L.off:L.on).run(E,n,src,this.trend,old[1],off,rate);if(idle>.004||old[2]>.004)L.idle.run(E,n,Math.min(src,idleRpm*1.6),0,old[2],idle*g*.9,rate);L.g=[on,off,idle*g*.9]}
   const d=c.drive||1.4,lo=1/Math.tanh(d),r=sat(this.rpm/this.red),v=(.26+.74*Math.pow(r,.8))*(.62+.38*w),v0=this.vol===undefined?v:this.vol,dv=(v-v0)/n;this.vol=v;for(let i=0;i<n;i++)E[i]=Math.tanh(E[i]*d*1.7)*lo*.62*(v0+dv*i)}
  if(P){// pops and bangs
   if(this.t<this.popUntil&&this.on){while(this.popNext<this.t){const a=Math.random();this.bang(this.popLoud*(.16+.84*a*a*a),0);this.popNext+=-Math.log(1-Math.random()*.96)/Math.max(1,this.popRate)*(1+.6*Math.random())}}else this.popNext=Math.max(this.popNext,this.t);
   const D=Math.min(1000,Math.round(rate*(c.pipe||.0034)));
   for(let i=0;i<n;i++){let y=0;for(const p of this.pops){const t=p.t,e=Math.min(1,t*2600);p.t+=1/rate;if(p.smp){const j=p.sp|0;if(j<p.smp.length-1)y+=(p.smp[j]+(p.smp[j+1]-p.smp[j])*(p.sp-j))*p.a*1.05;p.sp+=p.sr*32000/rate}
      const ns=Math.random()*2-1;p.ph+=TAU*p.f*(1+1.6*Math.exp(-t*55))/rate;y+=e*p.a*(.62*Math.sin(p.ph)*Math.exp(-t/p.tb)+(p.smp?.35:.95)*p.c*ns*Math.exp(-t/p.tc)+.2*ns*Math.exp(-t/p.tt))}
    const r=this.pipe[(this.pi-D+1024)&1023];this.pl+=(r-this.pl)*.42;y+=this.pl*-.46;this.pipe[this.pi]=y;this.pi=(this.pi+1)&1023;this.lp+=(y-this.lp)*.62;P[i]=Math.tanh(this.lp*1.15)}
   this.pops=this.pops.filter(p=>p.t<.32)}
  if(X){// turbo, valves, motors, gear whine
   const s=sat(this.spool),tb=c.turbo||0,f1=1500+5200*s,f2=2100+8300*Math.pow(s,1.25)*(c.whistle||1),b=this.bov,sp=this.speed;
   for(let i=0;i<n;i++){const ns=Math.random()*2-1;let y=0;
    if(tb){y+=this.f[0].bp(ns,f1,.9,rate)*tb*.2*s*s*(.35+.65*this.gas);this.whine+=TAU*f2*(1+.004*Math.sin(this.t*31))/rate;y+=Math.sin(this.whine)*tb*.012*s*s*(.4+.6*this.gas)}
    if(b){b.t+=1/rate;const t=b.t;if(b.type==='flutter'){const f=25-15*sat(t/.8),ph=(b.ph=(b.ph||0)+f/rate)%1,e=Math.exp(-ph*5.2)*Math.min(1,ph*26)*Math.exp(-t*2.5);y+=(this.f[1].bp(ns,1250+1500*Math.exp(-ph*4)+400*b.seed,1.5,rate)*.95+this.f[2].bp(ns,3600,1.1,rate)*.3)*e*b.k}
     else{const e=Math.min(1,t*150)*Math.exp(-t*(b.type==='dump'?5.4:9));y+=(this.f[1].bp(ns,1500+4200*Math.exp(-t*5.5),1.1,rate)*.8+this.f[2].bp(ns,6200,.8,rate)*.25)*e*b.k*(b.type==='dump'?1:.5)}if(t>1.1)this.bov=null}
    if(c.whine){this.gearW+=TAU*(this.wheel*c.whine)/rate;y+=(Math.sin(this.gearW)+.4*Math.sin(this.gearW*2.01))*.012*sat(sp/20)*(.35+.65*this.gas)}
    if(c.electric){this.elec+=TAU*(140+sp*58)/rate;y+=(Math.sin(this.elec)+.55*Math.sin(this.elec*1.5)+.25*Math.sin(this.elec*3.01))*.018*c.electric*sat(sp/6)*(.3+.7*this.gas)*sat(1.25-sp/95)}
    X[i]=y}}
  return true}
}
registerProcessor('street-engine',StreetEngine);
