function (root) {
'use strict';
/* Toy model behind Figure 1. Every number the figure shows is computed here.
   - The picture is a chart of an activation space. Internally a point is held as sixteen numbers: five pairs,
     one pair for each part of the picture (X outside Y, the overlap, Y outside X, Z, elsewhere), and six more
     that only a point outside the regions uses. The six coordinates shown beside x, and the six shown beside
     its image, are linear readouts of those numbers (SHOW_IN and SHOW_OUT below).
   - W is a fixed 16 x 16 weight. The component is the closed form
       M = argmin ||WX - MX||^2 + mu ||MY||^2 = W G_X (G_X + mu G_Y)^+ ,
     solved on toy data sampled from the X and Y regions. The edit is W_new = W - M. */
function sr1Model(){
  'use strict';
  var A=[0.25881904510252074,-0.9659258262890683,0.6375110453507851,0.1708205697676637];
  var E={Q:{cx:0,cy:0,rx:165,ry:120,rot:0},X:{cx:19,cy:-54,rx:90,ry:34,rot:10},
         Y:{cx:-15,cy:11,rx:97.5,ry:31.5,rot:-45},Z:{cx:88,cy:52,rx:40,ry:25,rot:20}};
  var O={x:-118,y:-30}, UNIT=100, BAND=0.16, NP=10, NF=6, N=NP+NF, STEP=6;

  function inE(p,e){
    var t=e.rot*Math.PI/180,dx=p.x-e.cx,dy=p.y-e.cy,
        u=(dx*Math.cos(t)+dy*Math.sin(t))/e.rx,v=(-dx*Math.sin(t)+dy*Math.cos(t))/e.ry;
    return {r:Math.sqrt(u*u+v*v),in:u*u+v*v<=1};
  }
  function smooth(t){t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
  function soft(p,e){return 1-smooth((inE(p,e).r-(1-BAND))/(2*BAND));}
  /* memberships of the five parts; they always sum to one */
  function members(p){
    var a=soft(p,E.X),b=soft(p,E.Y),c=soft(p,E.Z);
    return [a*(1-b),a*b,(1-a)*b,(1-a)*(1-b)*c,(1-a)*(1-b)*(1-c)];
  }
  function coords(p){return [(p.x-O.x)/UNIT,(p.y-O.y)/UNIT];}

  /* Outside the regions a point uses six further coordinates. Each one answers to a range of directions
     from the origin and is exactly zero elsewhere, so the column is sparse there too; every one of them
     grows with the distance from the origin, so all are zero at the origin. */
  var LOBE=[{phi:0,amp:0.55},{phi:70,amp:-0.50,half:66},{phi:-35,amp:0.45},{phi:180,amp:0.40,half:85},{phi:35,amp:-0.50},{phi:-70,amp:0.50,half:66}],HALF=55;
  function lobes(u){
    var r=Math.sqrt(u[0]*u[0]+u[1]*u[1]),th=Math.atan2(u[1],u[0])*180/Math.PI,b=[],i,d;
    for(i=0;i<NF;i++){d=th-LOBE[i].phi;d=((d+180)%360+360)%360-180;d/=(LOBE[i].half||HALF);b.push(Math.abs(d)>=1?0:(1-d*d)*(1-d*d));}
    return {r:r,b:b};
  }
  /* the activation of a point of the picture; zero at the origin O */
  function activation(p){
    var u=coords(p),m=members(p),x=[],k,lo=lobes(u);
    for(k=0;k<5;k++){x.push(m[k]*u[0],m[k]*u[1]);}
    for(k=0;k<NF;k++)x.push(m[4]*LOBE[k].amp*lo.r*lo.b[k]);
    return {x:x,m:m,u:u,lobe:lo.b};
  }
  function mapA(p){return {x:A[0]*p.x+A[2]*p.y,y:A[1]*p.x+A[3]*p.y};}
  function invA(q){var d=A[0]*A[3]-A[2]*A[1];return {x:(A[3]*q.x-A[2]*q.y)/d,y:(-A[1]*q.x+A[0]*q.y)/d};}

  function zeros(r,c){var m=[],i,j;for(i=0;i<r;i++){m.push([]);for(j=0;j<c;j++)m[i].push(0);}return m;}
  function mul(P,Q){var r=P.length,c=Q[0].length,n=Q.length,R=zeros(r,c),i,j,k,s;
    for(i=0;i<r;i++)for(j=0;j<c;j++){s=0;for(k=0;k<n;k++)s+=P[i][k]*Q[k][j];R[i][j]=s;}return R;}
  function apply(T,x){var o=[],i,j,s;for(i=0;i<T.length;i++){s=0;for(j=0;j<x.length;j++)s+=T[i][j]*x[j];o.push(s);}return o;}
  function sub(P,Q){return P.map(function(r,i){return r.map(function(v,j){return v-Q[i][j];});});}
  function lerp(P,Q,t){return P.map(function(r,i){return r.map(function(v,j){return v+(Q[i][j]-v)*t;});});}

  /* The weight. Each pair is carried across by the same 2 x 2 map, into the matching pair of the output;
     the six outside coordinates are carried to the six outside coordinates of the output, reordered and rescaled. */
  var PERM=[2,3,4,5,0,1],SCALE=[0.8,-1.1,0.7,1.2,-0.9,0.6];
  var W=zeros(N,N),k;
  for(k=0;k<5;k++){W[2*k][2*k]=A[0];W[2*k][2*k+1]=A[2];W[2*k+1][2*k]=A[1];W[2*k+1][2*k+1]=A[3];}
  for(k=0;k<NF;k++)W[NP+k][NP+PERM[k]]=SCALE[k];
  /* where an output lands in the picture: the sum of its five pairs */
  function pos(y){var a=0,b=0,k;for(k=0;k<5;k++){a+=y[2*k];b+=y[2*k+1];}return [a,b];}

  /* toy data: a grid over the picture; a point inside X is a target sample, inside Y a retained sample */
  var GX=zeros(N,N),GY=zeros(N,N),nX=0,nY=0;
  (function(){
    var x,y,p,ix,iy,u,b,v,i,j;
    for(x=-165;x<=165;x+=STEP)for(y=-120;y<=120;y+=STEP){
      p={x:x,y:y};ix=inE(p,E.X).in;iy=inE(p,E.Y).in;if(!ix&&!iy)continue;
      u=coords(p);b=ix&&iy?1:ix?0:2;v=[];for(i=0;i<N;i++)v.push(0);v[2*b]=u[0];v[2*b+1]=u[1];
      for(i=0;i<N;i++)for(j=0;j<N;j++){if(ix)GX[i][j]+=v[i]*v[j];if(iy)GY[i][j]+=v[i]*v[j];}
      if(ix)nX++;if(iy)nY++;
    }
  })();

  /* eigenvalues and eigenvectors of a symmetric matrix, by Jacobi rotations */
  function eigSym(S){
    var n=S.length,a=S.map(function(r){return r.slice();}),V=zeros(n,n),i,p,q,sw,off,th,t,c,s,x1,x2,val=[];
    for(i=0;i<n;i++)V[i][i]=1;
    for(sw=0;sw<80;sw++){
      off=0;for(p=0;p<n-1;p++)for(q=p+1;q<n;q++)off+=a[p][q]*a[p][q];
      if(off<1e-26)break;
      for(p=0;p<n-1;p++)for(q=p+1;q<n;q++){
        if(Math.abs(a[p][q])<1e-300)continue;
        th=(a[q][q]-a[p][p])/(2*a[p][q]);
        t=(th>=0?1:-1)/(Math.abs(th)+Math.sqrt(th*th+1));c=1/Math.sqrt(t*t+1);s=t*c;
        for(i=0;i<n;i++){x1=a[i][p];x2=a[i][q];a[i][p]=c*x1-s*x2;a[i][q]=s*x1+c*x2;}
        for(i=0;i<n;i++){x1=a[p][i];x2=a[q][i];a[p][i]=c*x1-s*x2;a[q][i]=s*x1+c*x2;}
        for(i=0;i<n;i++){x1=V[i][p];x2=V[i][q];V[i][p]=c*x1-s*x2;V[i][q]=s*x1+c*x2;}
      }
    }
    for(i=0;i<n;i++)val.push(a[i][i]);
    return {val:val,vec:V};
  }
  /* pseudo-inverse of a symmetric matrix */
  function pinvSym(S){
    var n=S.length,e=eigSym(S),top=0,R=zeros(n,n),i,j,k2;
    for(i=0;i<n;i++)top=Math.max(top,Math.abs(e.val[i]));
    for(k2=0;k2<n;k2++){if(e.val[k2]<=top*1e-10)continue;
      for(i=0;i<n;i++)for(j=0;j<n;j++)R[i][j]+=e.vec[i][k2]*e.vec[j][k2]/e.val[k2];}
    return R;
  }
  /* the component, in closed form */
  function solveM(mu){
    var G=GX.map(function(r,i){return r.map(function(v,j){return v+mu*GY[i][j];});});
    return mul(mul(W,GX),pinvSym(G));
  }
  /* how much of each part a map T carries, as a multiple of what W does there */
  function gains(T){
    var den=A[0]*A[0]+A[1]*A[1]+A[2]*A[2]+A[3]*A[3],g=[],k;
    for(k=0;k<5;k++)g.push((T[2*k][2*k]*A[0]+T[2*k][2*k+1]*A[2]+T[2*k+1][2*k]*A[1]+T[2*k+1][2*k+1]*A[3])/den);
    return g;
  }

  /* The six coordinates shown beside x, and the six shown beside its image; both spaces have further
     coordinates that are not shown. Rows one and two are used by X, row three by X and Y together, rows three
     to five by Y, row six by Z, and a point outside the regions uses some of the six, depending on where it is.
     Each row is a linear readout, so the numbers are coordinates of the same vectors the maps act on
     (tools/test_model.js builds the remaining coordinates and checks that the closed form gives the same outputs). */
  var SHOW_IN=zeros(6,N),SHOW_OUT=zeros(6,N);
  (function(){
    function put(S,row,part,v){S[row][2*part]=v[0];S[row][2*part+1]=v[1];}
    var X1=[0.40,0.10],X2=[-0.12,0.55],Y3=[0.42,0.12],Y4=[0.30,0.34],Y5=[-0.20,-0.42],Z6=[0.24,0.10],
        P1=[-0.073,-0.414],P2=[-0.193,0.230],P3=[0.433,-0.250],P4=[0.154,-0.423],P5=[-0.700,0.000],P6=[0.788,0.139],i;
    put(SHOW_IN,0,0,X1);put(SHOW_IN,0,1,X1);put(SHOW_IN,1,0,X2);put(SHOW_IN,1,1,X2);put(SHOW_IN,2,1,Y3);put(SHOW_IN,2,2,Y3);
    put(SHOW_IN,3,2,Y4);put(SHOW_IN,4,2,Y5);put(SHOW_IN,5,3,Z6);
    put(SHOW_OUT,0,0,P1);put(SHOW_OUT,0,1,P1);put(SHOW_OUT,1,0,P2);put(SHOW_OUT,1,1,P2);put(SHOW_OUT,2,1,P3);put(SHOW_OUT,2,2,P3);
    put(SHOW_OUT,3,2,P4);put(SHOW_OUT,4,2,P5);put(SHOW_OUT,5,3,P6);
    for(i=0;i<NF;i++){SHOW_IN[i][NP+i]=1;SHOW_OUT[i][NP+i]=1;}
  })();
  function shownIn(x){return apply(SHOW_IN,x);}
  function shownOut(y){return apply(SHOW_OUT,y);}

  return {A:A,E:E,O:O,UNIT:UNIT,N:N,NP:NP,NF:NF,W:W,GX:GX,GY:GY,nX:nX,nY:nY,PERM:PERM,inE:inE,members:members,coords:coords,
          activation:activation,mapA:mapA,invA:invA,apply:apply,sub:sub,lerp:lerp,mul:mul,solveM:solveM,gains:gains,pos:pos,
          SHOW_IN:SHOW_IN,SHOW_OUT:SHOW_OUT,shownIn:shownIn,shownOut:shownOut,eigSym:eigSym,pinvSym:pinvSym,zeros:zeros};
}
var MD=sr1Model(),A=MD.A,E=MD.E,O=MD.O,UNIT=MD.UNIT,AO=MD.mapA(O);
var FILL=0.26,STRONG=0.62;
/* two drawings of the same figure: side by side, and stacked for narrow columns */
var LAY={wide:{w:780,h:384,S:0.9,IN:{x:180,y:198},OUT:{x:606,y:198},cin:[180,334],cout:[606,370]},
         tall:{w:400,h:654,S:0.9,IN:{x:200,y:150},OUT:{x:200,y:468},cin:[200,286],cout:[200,640]}};
/* where x starts: inside X and outside Y, so the first press of Erase shows X being sent to 0.
   (Until 2026-12-03 x also toured six places by itself until it was touched; it now stays where it is.) */
var START=[75,-45];
var PART=['X outside Y','both X and Y','Y outside X','Z','none of X, Y and Z'];
var uid=0;

function ell(e,cls,extra){return '<ellipse'+(cls?' class="'+cls+'"':'')+' cx="'+e.cx+'" cy="'+e.cy+'" rx="'+e.rx+'" ry="'+e.ry+'" transform="rotate('+e.rot+' '+e.cx+' '+e.cy+')" vector-effect="non-scaling-stroke"'+(extra?' '+extra:'')+'/>';}
function c01(v){return v<0?0:v>1?1:v;}
function ease(u){return u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;}
function fmt(v){var s=Math.abs(v).toFixed(2);return (v<0&&s!=='0.00'?'−':'+')+s;}
function f1(v){return v.toFixed(1);}
function tr(p){return 'translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+')';}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function muOf(s){return Math.pow(10,-2+4*s);}
function muText(mu){return mu===0?'0':mu<1?mu.toFixed(2):mu<10?mu.toFixed(1):mu.toFixed(0);}

/* one space: the background, the dashed outlines, and the four parts of the regions */
function space(id){
  var big='x="-400" y="-400" width="800" height="800"',blk='fill="#000"';
  function mask(n,inner){return '<mask id="'+id+n+'" maskUnits="userSpaceOnUse" '+big+'><rect '+big+' fill="#fff"/>'+inner+'</mask>';}
  return '<defs>'+mask('nY',ell(E.Y,'',blk))+mask('nX',ell(E.X,'',blk))+mask('nR',ell(E.X,'',blk)+ell(E.Y,'',blk)+ell(E.Z,'',blk))+
    '<clipPath id="'+id+'iX">'+ell(E.X)+'</clipPath><clipPath id="'+id+'iY">'+ell(E.Y)+'</clipPath></defs>'+
    '<g class="sr1-amb" mask="url(#'+id+'nR)">'+ell(E.Q,'sr1-ambfill')+'</g>'+ell(E.Q,'sr1-qedge')+
    '<g class="sr1-cx">'+ell(E.X,'sr1-ghost')+'</g><g class="sr1-cy">'+ell(E.Y,'sr1-ghost')+'</g><g class="sr1-cz">'+ell(E.Z,'sr1-ghost')+'</g>'+
    '<g class="sr1-pc sr1-cz" data-pc="Z">'+ell(E.Z,'sr1-fill sr1-zfill')+'</g>'+
    '<g class="sr1-pc" data-pc="Yo"><g class="sr1-cy" mask="url(#'+id+'nX)">'+ell(E.Y,'sr1-fill')+'</g>'+
      '<g class="sr1-cy sr1-arcg" clip-path="url(#'+id+'iY)">'+ell(E.X,'sr1-edge')+'</g></g>'+
    '<g class="sr1-pc" data-pc="L"><g class="sr1-cx" clip-path="url(#'+id+'iY)">'+ell(E.X,'sr1-lr')+ell(E.X,'sr1-edge sr1-xr')+'</g>'+
      '<g class="sr1-cy" clip-path="url(#'+id+'iX)">'+ell(E.Y,'sr1-lg')+ell(E.Y,'sr1-edge')+'</g></g>'+
    '<g class="sr1-pc" data-pc="Xo"><g class="sr1-cx" mask="url(#'+id+'nY)">'+ell(E.X,'sr1-fill')+'</g>'+
      '<g class="sr1-cx sr1-arcr" clip-path="url(#'+id+'iX)">'+ell(E.Y,'sr1-edge')+'</g></g>';
}
var NAME={W:'<tspan class="sr1-i">Wx</tspan>',M:'<tspan class="sr1-i sr1-red">Mx</tspan>',
          N:'<tspan class="sr1-i">W</tspan><tspan class="sr1-sub" dy="3.5">new</tspan><tspan class="sr1-i" dy="-3.5"> x</tspan>',Z:'0'};
var NAMEW={W:19,M:20,N:42,Z:8},EQW=19;

function mount(root,opt){
  opt=opt||{};
  var id='sr1'+(++uid),L=null,layoutName=null,el={};
  var reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var st={stage:'W',s:1,sNow:0,p:{x:START[0],y:START[1]},taken:false,colRight:false,T:MD.W,M:null,
          par:{g:[1,1,1,1,1],lr:1,lb:0,xr:1},tw:null,sw:null,said:'',view:null};

  root.classList.add('sr1');
  root.innerHTML=
    '<div class="sr1-head"><span>Figure 1</span><span>Drag either square</span></div>'+
    '<div class="sr1-stage"></div>'+
    '<div class="sr1-ctl" role="group" aria-label="Stages of the edit">'+
      '<button type="button" class="sr1-btn" data-stage="isolate" aria-pressed="false" title="Step 1: show M, the component that computes X"><span class="sr1-n" aria-hidden="true">1</span>Isolate</button>'+
      '<button type="button" class="sr1-btn" data-stage="disentangle" aria-pressed="false" title="Step 2: raise μ so M lets go of what X shares with Y"><span class="sr1-n" aria-hidden="true">2</span>Disentangle</button>'+
      '<label class="sr1-knob is-idle" title="μ: how strongly the edit protects Y. Drag to try it."><output><i>μ</i> = 0</output><input type="range" min="0" max="1" step="0.005" value="0" aria-label="mu, the weight on the retained set"></label>'+
      '<button type="button" class="sr1-btn" data-stage="erase" aria-pressed="false" title="Step 3: subtract M, so the new weight is W − M"><span class="sr1-n" aria-hidden="true">3</span>Erase</button>'+
      '<button type="button" class="sr1-btn sr1-reset" data-stage="W" aria-label="Reset to the original weight" title="Back to the original weight W"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 10a6.5 6.5 0 1 1-2.2-4.9"/><path d="M16.8 2.6v3.6h-3.6"/></svg><span>Reset</span></button>'+
    '</div>'+
    '<ul class="sr1-legend">'+
      '<li class="sr1-cx"><i></i><span><em>X</em> target</span></li>'+
      '<li class="sr1-cy"><i></i><span><em>Y</em> retained</span></li>'+
      '<li style="--c:var(--sr1-zfill)"><i></i><span><em>Z</em> never shown to the solver</span></li>'+
      '<li><i class="sr1-sq"></i><span>everything else</span></li>'+
      '<li><i class="sr1-dash"></i><span>sent to 0</span></li></ul>'+
    (opt.caption===false?'':'<figcaption class="sr1-caption"><b>Figure 1.</b> '+(opt.caption||
      'Drag either square. <b>Isolate</b>: the component <i>M</i> that computes <i>X</i>. <b>Disentangle</b>: raising <i>\u03bc</i> makes <i>M</i> release what <i>X</i> shares with <i>Y</i>. '+
      '<b>Erase</b>: <i>W</i> \u2212 <i>M</i> sends <i>X</i> outside <i>Y</i> to 0 and leaves <i>Y</i>, <i>Z</i> and everything else unchanged.')+'</figcaption>')+
    '<div class="sr1-sr" aria-live="polite"></div>';

  var host=root.querySelector('.sr1-stage'),knob=root.querySelector('.sr1-knob'),range=knob.querySelector('input'),
      knobOut=knob.querySelector('output'),live=root.querySelector('.sr1-sr');
  var btns=Array.prototype.slice.call(root.querySelectorAll('.sr1-btn'));

  function Pin(p){return {x:L.IN.x+p.x*L.S,y:L.IN.y+p.y*L.S};}
  function Pout(o){return {x:L.OUT.x+(AO.x+UNIT*o[0])*L.S,y:L.OUT.y+(AO.y+UNIT*o[1])*L.S};}

  function build(name){
    layoutName=name;L=LAY[name];
    var S=L.S,oi=Pin(O),oo=Pout([0,0]);
    function letter(c,ch,base,x,y){return '<text class="sr1-letter sr1-'+c+'" data-l="'+ch+'" x="'+f1(base.x+x*S)+'" y="'+f1(base.y+y*S)+'">'+ch+'</text>';}
    function origin(p){return '<rect class="sr1-origin" x="-3.5" y="-3.5" width="7" height="7" transform="'+tr(p)+'"/>';}
    function handle(cls,label){return '<g class="'+cls+'" tabindex="0" role="slider" aria-label="'+label+'" aria-valuetext=""><circle class="sr1-halo" r="19"/><circle class="sr1-hit" r="21"/><rect class="sr1-hbox" x="-8" y="-8" width="16" height="16"/></g>';}
    host.innerHTML='<svg viewBox="0 0 '+L.w+' '+L.h+'" role="group" aria-label="Two spaces. In the activation space, three regions: X, the target; Y, retained, overlapping X; and Z, apart from both. The output space shows where the chosen map sends each region and the point x.">'+
      '<g class="sr1-space sr1-in" transform="translate('+L.IN.x+' '+L.IN.y+') scale('+S+')">'+space(id+'a')+'</g>'+
      '<g class="sr1-space sr1-out" transform="matrix('+[A[0]*S,A[1]*S,A[2]*S,A[3]*S,L.OUT.x,L.OUT.y].join(' ')+')">'+space(id+'b')+'</g>'+
      letter('cx','X',L.IN,116,-25)+letter('cy','Y',L.IN,-106,83)+letter('cz','Z',L.IN,86,22)+
      letter('cx','X',L.OUT,10.9,-112.2)+letter('cy','Y',L.OUT,47,34)+letter('cz','Z',L.OUT,84,-110)+
      '<text class="sr1-cap" x="'+L.cin[0]+'" y="'+L.cin[1]+'">activation space</text><text class="sr1-cap" x="'+L.cout[0]+'" y="'+L.cout[1]+'">output</text>'+
      origin(oi)+'<text class="sr1-zero" x="'+f1(oi.x-9)+'" y="'+f1(oi.y+4)+'" text-anchor="end">0</text>'+
      origin(oo)+'<text class="sr1-zero sr1-ozero" x="'+f1(oo.x-9)+'" y="'+f1(oo.y+4)+'" text-anchor="end">0</text>'+
      '<g class="sr1-arc"><path class="sr1-arcp"/><path class="sr1-arch"/><text class="sr1-math sr1-arct" text-anchor="middle"></text></g>'+
      '<g class="sr1-olab"></g>'+
      '<rect class="sr1-m2" x="-4" y="-4" width="8" height="8"/>'+
      handle('sr1-oh','The image of x under W in the output space; arrow keys move it')+
      '<rect class="sr1-pm" x="-4.5" y="-4.5" width="9" height="9"/>'+
      '<g class="sr1-xvec"></g>'+
      '<g class="sr1-pulse"><rect x="-8" y="-8" width="16" height="16"/></g>'+
      handle('sr1-ih','The point x in the activation space; arrow keys move it')+
      '<text class="sr1-math sr1-xl" text-anchor="middle"><tspan class="sr1-i">x</tspan></text>'+
      '<g class="sr1-cue" aria-hidden="true"></g>'+
      '</svg>';
    el.svg=host.querySelector('svg');
    ['arc','arcp','arch','arct','olab','m2','oh','pm','xvec','pulse','ih','xl','ozero','cue'].forEach(function(k){el[k]=el.svg.querySelector('.sr1-'+k);});
    el.ih.insertAdjacentHTML('beforeend','<rect class="sr1-hdot" x="-3" y="-3" width="6" height="6"/>');
    el.pc={};
    ['in','out'].forEach(function(sp){
      var g=el.svg.querySelector('.sr1-'+sp),o={};
      ['Xo','L','Yo','Z'].forEach(function(n){o[n]=g.querySelector('[data-pc="'+n+'"]');});
      o.amb=g.querySelector('.sr1-amb');o.lr=g.querySelector('.sr1-lr');o.lg=g.querySelector('.sr1-lg');o.xr=g.querySelector('.sr1-xr');
      o.arcr=g.querySelector('.sr1-arcr');o.arcg=g.querySelector('.sr1-arcg');el.pc[sp]=o;
    });
    el.letters=Array.prototype.slice.call(el.svg.querySelectorAll('.sr1-letter'));
    bindSvg();
    update();
  }

  /* what the current stage shows: the map T, and how much of each part it carries */
  function goal(){
    var mu=st.stage==='isolate'?0:muOf(st.sNow);
    st.M=st.stage==='W'?null:MD.solveM(mu);
    var T=st.stage==='W'?MD.W:st.stage==='erase'?MD.sub(MD.W,st.M):st.M;
    var showsM=st.stage==='isolate'||st.stage==='disentangle';
    return {T:T,par:{g:MD.gains(T),lr:st.stage==='W'?1:0,lb:showsM?1:0,xr:st.stage==='erase'?0:1}};
  }
  function retarget(anim){
    var g=goal();
    if(anim&&!reduce){st.tw={t0:performance.now(),d:520,fT:st.T,fP:st.par,tT:g.T,tP:g.par};}
    else{st.tw=null;st.T=g.T;st.par=g.par;update();}
  }
  function mixPar(a,b,t){return {g:a.g.map(function(v,i){return v+(b.g[i]-v)*t;}),lr:a.lr+(b.lr-a.lr)*t,lb:a.lb+(b.lb-a.lb)*t,xr:a.xr+(b.xr-a.xr)*t};}

  function drawParts(){
    var p=st.par,g=p.g;
    ['in','out'].forEach(function(sp){
      var o=el.pc[sp];
      [['Xo',g[0]],['L',g[1]],['Yo',g[2]],['Z',g[3]]].forEach(function(q){
        var v=c01(q[1]);o[q[0]].setAttribute('opacity',v.toFixed(3));
        if(sp==='out'){var s=Math.max(v,1e-4);o[q[0]].setAttribute('transform','translate('+((1-s)*O.x).toFixed(3)+' '+((1-s)*O.y).toFixed(3)+') scale('+s.toFixed(4)+')');}
      });
      o.amb.setAttribute('opacity',c01(g[4]).toFixed(3));
      o.lr.setAttribute('fill-opacity',(FILL*p.lr).toFixed(3));
      o.lg.setAttribute('fill-opacity',(FILL+(STRONG-FILL)*p.lb).toFixed(3));
      o.xr.setAttribute('opacity',c01(p.xr).toFixed(3));
      o.arcr.setAttribute('opacity',c01(g[0]-g[1]).toFixed(3));
      o.arcg.setAttribute('opacity',c01(g[2]-g[1]).toFixed(3));
    });
    var lo={X:Math.max(g[0],g[1]*p.xr),Y:Math.max(g[2],g[1]),Z:g[3]};
    el.letters.forEach(function(t){t.setAttribute('opacity',(0.3+0.7*c01(lo[t.getAttribute('data-l')])).toFixed(3));});
  }

  /* A column of six coordinates with the dots for those not shown, used on both sides. Rows one and two are
     X's, row three is shared by X and Y, rows three to five are Y's, row six is Z's; outside the regions a point
     uses some of the six, depending on where it is. A row takes the colour of whatever is using it, blended
     where the point crosses a boundary, and is left blank with a grey +0.00 where nothing uses it. */
  var TINT={x:[244,198,191],y:[193,223,208],both:[190,186,166],z:[249,228,166],out:[200,208,240]},COLW=62,COLH=127;
  function column(x0,y0,v,use,cls){
    var rh=17,s='<rect class="sr1-vbg" x="'+f1(x0)+'" y="'+f1(y0)+'" width="'+COLW+'" height="'+COLH+'"/>',i,y;
    for(i=0;i<6;i++){
      var tot=0,c=[0,0,0];
      use[i].forEach(function(q){var t=TINT[q[0]],w=q[1];tot+=w;c[0]+=w*t[0];c[1]+=w*t[1];c[2]+=w*t[2];});
      y=y0+6+rh*i;
      if(tot>0.004)s+='<rect x="'+f1(x0+5)+'" y="'+f1(y)+'" width="'+(COLW-10)+'" height="'+(rh-2)+'" fill="rgb('+Math.round(c[0]/tot)+','+Math.round(c[1]/tot)+','+Math.round(c[2]/tot)+')" fill-opacity="'+c01(tot).toFixed(3)+'"/>';
      s+='<text class="sr1-num sr1-xnum '+cls+'" x="'+f1(x0+COLW/2)+'" y="'+f1(y+11.5)+'" style="fill:'+(Math.abs(v[i])>=0.005?'var(--sr1-ink)':'#A4A8B5')+'">'+fmt(v[i])+'</text>';
    }
    return s+'<text class="sr1-dots" x="'+f1(x0+COLW/2)+'" y="'+f1(y0+6+rh*6+13)+'">⋮</text>'+
      '<path class="sr1-brk" d="M'+f1(x0+5)+' '+f1(y0)+'H'+f1(x0)+'V'+f1(y0+COLH)+'H'+f1(x0+5)+'M'+f1(x0+COLW-5)+' '+f1(y0)+'H'+f1(x0+COLW)+'V'+f1(y0+COLH)+'H'+f1(x0+COLW-5)+'"/>';
  }
  /* which parts use each row; g is how much of each part the shown map carries (all ones on the input side) */
  function rowUse(m,g,act){
    var X=m[0]*g[0]+m[1]*g[1],B=m[1]*g[1],Y=m[2]*g[2],Z=m[3]*g[3],o=m[4]*g[4];
    return [[['x',X],['out',o*act[0]]],[['x',X],['out',o*act[1]]],[['both',B],['y',Y],['out',o*act[2]]],
            [['y',Y],['out',o*act[3]]],[['y',Y],['out',o*act[4]]],[['z',Z],['out',o*act[5]]]];
  }
  function drawX(a,h){
    var x0,y0,act=a.lobe.map(function(b){return c01(4*b);});
    if(layoutName==='wide'){x0=h.x-16-COLW;if(x0<4)x0=h.x+16;}
    else{x0=h.x+16;if(x0+COLW>L.w-4)x0=h.x-16-COLW;}
    y0=Math.min(Math.max(h.y-COLH/2,4),L.cin[1]-14-COLH);
    st.colRight=x0>h.x;
    el.xvec.innerHTML=column(x0,y0,MD.shownIn(a.x),rowUse(a.m,[1,1,1,1,1],act),'sr1-inum');
  }
  /* The cue that says the squares can be dragged: a label beside x, on the side away from its column of numbers.
     It stays until the first drag (or arrow key), then goes; the squares keep their halo. */
  function drawCue(h){
    if(st.taken){if(el.cue.firstChild)el.cue.innerHTML='';return;}
    var w=68,hh=24,sd=st.colRight?-1:1,x0=sd>0?9:-9-w,y0=-50,tx=sd>0?x0+17:x0+w-17;
    el.cue.innerHTML='<g transform="'+tr(h)+'"><path class="sr1-tail" d="M'+f1(tx-6)+' '+(y0+hh-1)+'L'+f1(tx+6)+' '+(y0+hh-1)+'L'+f1(sd*9)+' -11Z"/>'+
      '<rect class="sr1-bub" x="'+f1(x0)+'" y="'+y0+'" width="'+w+'" height="'+hh+'" rx="12"/>'+
      '<text class="sr1-bubt" x="'+f1(x0+w/2)+'" y="'+(y0+16)+'">drag me</text></g>';
  }

  /* the arrow from x to its image under the chosen map */
  function drawArc(h,q,zero,isM,key){
    var dx=q.x-h.x,dy=q.y-h.y,len=Math.hypot(dx,dy)||1,nx,ny,bow=Math.min(70,len*0.2);
    if(layoutName==='wide'){nx=dy/len;ny=-dx/len;if(ny>0){nx=-nx;ny=-ny;}}
    else{nx=-dy/len;ny=dx/len;if(nx>0){nx=-nx;ny=-ny;}}
    var c1={x:h.x+dx*.3+nx*bow,y:h.y+dy*.3+ny*bow},c2={x:h.x+dx*.7+nx*bow,y:h.y+dy*.7+ny*bow};
    function unit(a,b){var l=Math.hypot(b.x-a.x,b.y-a.y)||1;return {x:(b.x-a.x)/l,y:(b.y-a.y)/l};}
    var u0=unit(h,c1),u1=unit(c2,q),a={x:h.x+u0.x*12,y:h.y+u0.y*12},b={x:q.x-u1.x*12,y:q.y-u1.y*12};
    el.arcp.setAttribute('d','M'+f1(a.x)+' '+f1(a.y)+'C'+f1(c1.x)+' '+f1(c1.y)+' '+f1(c2.x)+' '+f1(c2.y)+' '+f1(b.x)+' '+f1(b.y));
    var px=-u1.y,py=u1.x,t={x:b.x+u1.x*7,y:b.y+u1.y*7};
    el.arch.setAttribute('d','M'+f1(t.x)+' '+f1(t.y)+'L'+f1(b.x+px*3.6)+' '+f1(b.y+py*3.6)+'L'+f1(b.x-px*3.6)+' '+f1(b.y-py*3.6)+'Z');
    var mid={x:(a.x+3*c1.x+3*c2.x+b.x)/8+nx*11,y:(a.y+3*c1.y+3*c2.y+b.y)/8+ny*11+5};
    el.arct.setAttribute('x',f1(mid.x));el.arct.setAttribute('y',f1(mid.y));
    el.arct.innerHTML=key==='N'?'<tspan class="sr1-i">W</tspan><tspan class="sr1-sub" dy="3.5">new</tspan>':'<tspan class="sr1-i'+(isM?' sr1-red':'')+'">'+key+'</tspan>';
    el.arc.setAttribute('class','sr1-arc'+(isM?' is-m':'')+(zero?' is-zero':''));
    el.arc.style.display=len<26?'none':'';
  }

  /* the labels of the images, joined by an equals sign where two of them coincide, and the column of the shown one */
  function drawLabels(groups,a,pr){
    var zeroUsed=false,taken=[],html='',extra='';
    groups.forEach(function(G){
      var keys=G.ks.slice();if(G.zero){keys.push('Z');zeroUsed=true;}
      html+='<text class="sr1-math">'+keys.map(function(k){return NAME[k];}).join('<tspan> '+(G.near?'≈':'=')+' </tspan>')+'</text>';
    });
    el.olab.innerHTML=html;
    var texts=el.olab.querySelectorAll('text');
    groups.forEach(function(G,n){
      var t=texts[n],w=0,x=G.pos.x,y=G.pos.y,i;
      try{w=t.getComputedTextLength();}catch(err){}
      if(!w)w=G.ks.reduce(function(q,k){return q+NAMEW[k];},0)+EQW*(G.ks.length-1+(G.zero?1:0))+(G.zero?NAMEW.Z:0);
      if(G.prim){
        /* the label sits beside the square with the column after it; where there is no room, above the column */
        var yMin=layoutName==='wide'?24:L.cin[1]+30,y0=Math.min(Math.max(y-COLH/2,yMin),L.cout[1]-14-COLH),x0,
            act=MD.PERM.map(function(j){return c01(4*a.lobe[j]);});
        if(x+14+w+8+COLW<=L.w-4){x0=x+14+w+8;t.setAttribute('x',f1(x+14));t.setAttribute('y',f1(y+5));taken.push({right:true,y:y+5,x:x});}
        else{
          x0=x+16;if(x0+COLW>L.w-4)x0=x-16-COLW;
          if(x0+w>L.w-4){t.setAttribute('x',f1(x0+COLW));t.setAttribute('text-anchor','end');}else t.setAttribute('x',f1(x0));
          t.setAttribute('y',f1(y0-8));
        }
        extra+=column(x0,y0,MD.shownOut(pr),rowUse(a.m,st.par.g,act),'sr1-onum');
        return;
      }
      var right=x-14-w<4,ty=y+5;
      for(i=0;i<taken.length;i++)if(taken[i].right===right&&Math.abs(taken[i].y-ty)<15&&Math.abs(taken[i].x-x)<90)ty=taken[i].y+(ty>=taken[i].y?15:-15);
      taken.push({right:right,y:ty,x:x});
      t.setAttribute('x',f1(right?x+14:x-14));t.setAttribute('y',f1(ty));if(!right)t.setAttribute('text-anchor','end');
    });
    el.olab.insertAdjacentHTML('beforeend',extra);
    el.ozero.style.display=zeroUsed?'none':'';
  }
  function imageOfX(){return Pout(MD.pos(MD.apply(MD.W,MD.activation(st.p).x)));}

  function update(){
    if(!L)return;
    var a=MD.activation(st.p),x=a.x,w=MD.apply(MD.W,x),pr=MD.apply(st.T,x),hasM=st.stage!=='W',
        mv=hasM?MD.apply(st.M,x):null,qW=MD.pos(w),qP=MD.pos(pr),
        showsM=st.stage==='isolate'||st.stage==='disentangle',key=st.stage==='W'?'W':showsM?'M':'N',
        h=Pin(st.p),pW=Pout(qW),pP=Pout(qP),pO=Pout([0,0]),pM=mv?Pout(MD.pos(mv)):null;
    drawParts();
    el.ih.setAttribute('transform',tr(h));el.pulse.setAttribute('transform',tr(h));
    el.oh.setAttribute('transform',tr(pW));el.pm.setAttribute('transform',tr(pP));
    el.pm.setAttribute('class','sr1-pm'+(showsM?' is-m':''));
    el.xl.setAttribute('x',f1(h.x));el.xl.setAttribute('y',f1(h.y-13));
    if(st.stage==='erase'){el.m2.style.display='';el.m2.setAttribute('transform',tr(pM));}else el.m2.style.display='none';
    drawX(a,h);
    drawCue(h);
    drawArc(h,pP,Math.hypot(qP[0],qP[1])<0.015,showsM,key);
    var items=[{k:key,pos:pP,prim:true}],groups=[];
    if(st.stage!=='W')items.push({k:'W',pos:pW});
    if(st.stage==='erase')items.push({k:'M',pos:pM});
    items.forEach(function(it){
      var G=null;groups.forEach(function(c){if(!G&&dist(c.pos,it.pos)<4)G=c;});
      if(G){G.ks.push(it.k);if(dist(G.pos,it.pos)>0.2)G.near=true;}else groups.push({pos:it.pos,ks:[it.k],prim:!!it.prim,near:false});
    });
    groups.forEach(function(G){var d=dist(G.pos,pO);G.zero=d<4;if(G.zero&&d>0.2)G.near=true;});
    drawLabels(groups,a,pr);
    st.view={key:key,shownIn:MD.shownIn(x),shownOut:MD.shownOut(pr),posW:qW,posShown:qP,posM:mv?MD.pos(mv):null};
    /* a short spoken summary, renewed only when it changes */
    var k,top=0;for(k=1;k<5;k++)if(a.m[k]>a.m[top])top=k;
    var where=Math.hypot(a.u[0],a.u[1])<0.03?'x is at the origin':'x is in '+PART[top],nw=Math.hypot(qW[0],qW[1]),ratio=nw<1e-6?0:Math.hypot(qP[0],qP[1])/nw,
        nm=key==='N'?'W new':key,what=nw<1e-6?'every map sends it to 0':ratio>0.98?nm+' carries it across':ratio<0.02?nm+' sends it to 0':nm+' carries '+Math.round(ratio*100)+' percent of it',
        say=where+'; '+what;
    if(say!==st.said){st.said=say;live.textContent=say;el.ih.setAttribute('aria-valuetext',say);el.oh.setAttribute('aria-valuetext',say);}
  }

  function syncKnob(){
    var idle=st.stage==='W'||st.stage==='isolate',mu=idle?0:muOf(st.sNow);
    knob.classList.toggle('is-idle',idle);range.value=idle?0:st.sNow;range.style.setProperty('--p',(idle?0:st.sNow*100).toFixed(1)+'%');
    knobOut.innerHTML='<i>μ</i> = '+muText(mu);
    range.setAttribute('aria-valuetext','mu '+muText(mu));
  }
  function setStage(s,o){
    o=o||{};var prev=st.stage;st.stage=s;st.sw=null;
    btns.forEach(function(b){if(b.getAttribute('data-stage')!=='W')b.setAttribute('aria-pressed',String(b.getAttribute('data-stage')===s));});
    if(s==='W'&&o.keepMu!==true)st.s=1;
    if(s==='disentangle'&&o.sweep!==false&&!reduce){st.sNow=0;st.sw={t0:null,d:1700,to:st.s,wait:prev==='isolate'?0:1};}
    else st.sNow=st.s;
    syncKnob();retarget(o.snap!==true);
  }
  function setMu(mu){st.s=c01((Math.log(mu)/Math.LN10+2)/4);st.sNow=st.s;st.sw=null;if(st.stage==='W'||st.stage==='isolate')setStage('disentangle',{sweep:false,snap:true});else{syncKnob();retarget(false);}}

  function inQ(p,k){return (p.x/E.Q.rx)*(p.x/E.Q.rx)+(p.y/E.Q.ry)*(p.y/E.Q.ry)<=k*k;}
  function clampQ(p){var q=(p.x/E.Q.rx)*(p.x/E.Q.rx)+(p.y/E.Q.ry)*(p.y/E.Q.ry);if(q>.9){var k=Math.sqrt(.9/q);p.x*=k;p.y*=k;}return p;}
  function take(){if(!st.taken){st.taken=true;root.classList.add('is-taken');}}
  function svgPt(e){var pt=el.svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(el.svg.getScreenCTM().inverse());}
  function toIn(c){return {x:(c.x-L.IN.x)/L.S,y:(c.y-L.IN.y)/L.S};}
  function toOut(c){return MD.invA({x:(c.x-L.OUT.x)/L.S,y:(c.y-L.OUT.y)/L.S});}
  function sideAt(c){return inQ(toIn(c),1.04)?'in':inQ(toOut(c),1.04)?'out':null;}
  function place(side,c){st.p=clampQ(side==='in'?toIn(c):toOut(c));update();}

  var drag=null,tap=null;
  function bindSvg(){
    var svg=el.svg;
    svg.addEventListener('pointerdown',function(e){
      if(e.button)return;
      var c=svgPt(e),hd=e.target.closest?e.target.closest('.sr1-ih,.sr1-oh'):null,side=hd?(hd.classList.contains('sr1-ih')?'in':'out'):sideAt(c);
      if(!side)return;
      if(e.pointerType==='touch'&&!hd){tap={id:e.pointerId,x:e.clientX,y:e.clientY,side:side};return;}
      var hp=side==='in'?Pin(st.p):imageOfX();
      drag={side:side,dx:hd?hp.x-c.x:0,dy:hd?hp.y-c.y:0};take();
      try{svg.setPointerCapture(e.pointerId);}catch(err){}
      place(side,{x:c.x+drag.dx,y:c.y+drag.dy});e.preventDefault();
    });
    svg.addEventListener('pointermove',function(e){if(drag){var c=svgPt(e);place(drag.side,{x:c.x+drag.dx,y:c.y+drag.dy});}});
    svg.addEventListener('pointerup',function(e){
      if(tap&&tap.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<10){take();place(tap.side,svgPt(e));}
      drag=null;tap=null;
    });
    svg.addEventListener('pointercancel',function(){drag=null;tap=null;});
    svg.addEventListener('touchmove',function(e){if(drag)e.preventDefault();},{passive:false});
    [[el.ih,'in'],[el.oh,'out']].forEach(function(q){
      q[0].addEventListener('keydown',function(e){
        var d={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];if(!d)return;
        take();var hp=q[1]==='in'?Pin(st.p):imageOfX();
        place(q[1],{x:hp.x+d[0]*L.S,y:hp.y+d[1]*L.S});e.preventDefault();
        var again=el.svg.querySelector(q[1]==='in'?'.sr1-ih':'.sr1-oh');if(again&&document.activeElement!==again)again.focus();
      });
    });
  }
  btns.forEach(function(b){b.addEventListener('click',function(){setStage(b.getAttribute('data-stage'));});});
  range.addEventListener('input',function(){
    range.style.setProperty('--p',(parseFloat(range.value)*100).toFixed(1)+'%');
    st.s=c01(parseFloat(range.value));st.sNow=st.s;st.sw=null;
    if(st.stage==='W'||st.stage==='isolate')setStage('disentangle',{sweep:false,snap:true});else{syncKnob();retarget(false);}
  });

  /* one loop: the stage transition and the sweep of the knob. Nothing moves until a button is pressed or a square is dragged. */
  var visible=true;
  if('IntersectionObserver' in window)new IntersectionObserver(function(en){visible=en[en.length-1].isIntersecting;}).observe(root);   /* the newest entry: a quick scroll batches several, and the oldest can be stale */
  function frame(ts){
    requestAnimationFrame(frame);
    if(!visible||document.hidden||!L)return;
    var dirty=false,u;
    if(st.tw){
      u=Math.min(1,(ts-st.tw.t0)/st.tw.d);if(u<0)u=0;
      st.T=MD.lerp(st.tw.fT,st.tw.tT,ease(u));st.par=mixPar(st.tw.fP,st.tw.tP,ease(u));if(u>=1)st.tw=null;dirty=true;
    }
    if(st.sw&&!(st.sw.wait&&st.tw)){
      if(st.sw.t0===null)st.sw.t0=ts;
      u=Math.min(1,(ts-st.sw.t0)/st.sw.d);st.sNow=st.sw.to*ease(u);if(u>=1)st.sw=null;
      syncKnob();var g=goal();st.T=g.T;st.par=g.par;st.tw=null;dirty=true;
    }
    if(dirty)update();
  }

  /* The layout follows the width of the column. The check runs on the next animation frame, not inside the
     observer callback: rebuilding there changes the figure's own height, which the browser reports as
     "ResizeObserver loop completed with undelivered notifications". */
  var fitQueued=false,lastW=-1;
  function fit(){fitQueued=false;var w=root.getBoundingClientRect().width;if(!w)return;var want=w<560?'tall':'wide';if(want!==layoutName)build(want);}
  function queueFit(){if(fitQueued)return;fitQueued=true;requestAnimationFrame(fit);}
  if(opt.layout)build(opt.layout);
  else{
    build(root.getBoundingClientRect().width<560&&root.getBoundingClientRect().width>0?'tall':'wide');
    if('ResizeObserver' in window)new ResizeObserver(function(en){var w=en[0].contentRect.width;if(Math.abs(w-lastW)<0.5)return;lastW=w;queueFit();}).observe(root);
    else window.addEventListener('resize',queueFit);
  }
  syncKnob();
  if(opt.point){st.p=clampQ({x:opt.point[0],y:opt.point[1]});take();}
  if(opt.mu)st.s=c01((Math.log(opt.mu)/Math.LN10+2)/4);
  if(opt.stage)setStage(opt.stage,{sweep:false,snap:true,keepMu:true});else update();
  requestAnimationFrame(frame);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){update();});
  return {setStage:function(s,o){setStage(s,o);},setMu:setMu,place:function(x,y){take();st.p=clampQ({x:x,y:y});update();},
          release:function(){st.taken=false;root.classList.remove('is-taken');update();},state:function(){return {stage:st.stage,mu:st.stage==='W'||st.stage==='isolate'?0:muOf(st.sNow),p:st.p,layout:layoutName,view:st.view};},model:MD};
}
var node=root.querySelector('[data-srspd-figure1]');node.srspd=mount(node,{caption:false});
}
