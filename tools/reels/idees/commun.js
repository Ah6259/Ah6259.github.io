const $=i=>document.getElementById(i),c=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const pop=x=>{x=c(x);return x<=0?0:1+Math.pow(2,-9*x)*Math.sin((x*9-.75)*2.094)};
// fond(t, a, b) : villa puis salon, mouvement lent ; le salon se montre jusqu'à la fin (b)
const fond=(t,b)=>{$('i1').style.transform=`translateX(-50%) scale(${1.03+.012*t})`;$('i2').style.transform=`translateX(-50%) scale(${1.2-.012*t})`;$('i2').style.opacity=1-c((t-b)/.15);$('s4').style.opacity=c((t-b)/.15)};
// scenes(t, [t1, t2, …]) : #s1 visible jusqu'à t1, #s2 jusqu'à t2…
const scenes=(t,T)=>T.forEach((f,i)=>{$('s'+(i+1)).style.opacity=(i?c((t-T[i-1])/.15):1)*(1-c((t-f)/.15))});
