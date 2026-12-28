// policies: 0 = guess round 1; k=1..5 = sniff in round 1, round 2 guess if remaining n<=k, else sniff & guess in r3
const AW={2:[6,2],3:[7,4,1],4:[7,5,3,1],5:[7,5,4,2,1],6:[7,6,4,3,2,1]};
const award=(sc,i)=>{let hi=0,eq=0;for(const x of sc){if(x>sc[i])hi++;else if(x===sc[i])eq++;}let t=0;const A=AW[sc.length];for(let j=hi;j<hi+eq;j++)t+=A[j];return t/eq;};
function run(N,two,test,S,iters=400,extra=0){ // two: P(two clues) ; test: number of tests; S scores
  const f=Array(6).fill(1/6);let wsum=1;
  const draw=()=>{let u=Math.random();for(let i=0;i<6;i++){u-=f[i];if(u<0)return i;}return 5;};
  const play=(k)=>{ // returns {score,ok,r}
    let n=5-extra,t=test;
    const guess=r=>Math.random()<1/n?S[r-1]:0;
    if(k===0) return [guess(1),1];
    const sniff=()=>{ if(t>0){t--; if(Math.random()<1/n){n=1;} else n=Math.max(1,n-1);} n=Math.max(1,n-(Math.random()<two?2:1)); };
    sniff(); if(n<=k) return [guess(2),2]; sniff(); return [guess(3),3]; };
  let stats={r:[0,0,0],ok:0,t:0};
  for(let it=0;it<iters;it++){ const u=Array(6).fill(0),M=300; for(let m=0;m<M;m++){const o=[];for(let j=1;j<N;j++){const p=play(draw());o.push(p[0]);if(it>iters/2){stats.r[p[1]-1]++;stats.t++;if(p[0])stats.ok++;}} for(let k=0;k<6;k++)u[k]+=award([play(k)[0]].concat(o),0)/M;}
    const b=u.indexOf(Math.max(...u)),a=2/(it+3);for(let k=0;k<6;k++)f[k]=f[k]*(1-a)+(k===b?a:0); run.u=u;}
  return {mix:f.map(x=>x.toFixed(2)).join(' '),r:stats.r.map(x=>(100*x/stats.t).toFixed(0)).join('/'),ok:(100*stats.ok/stats.t).toFixed(0)};
}
for(const N of [4]) for(const extra of [0,1,2]) for(const test of [0,1]) for(const [nm,two] of [["4+ (now)",.5],["5+",1/3],["6",1/6]]) console.log("N",N,"start clues",1+extra,"test",test,"two clues on",nm,JSON.stringify(run(N,two,test,[9,7,5],400,extra)));
