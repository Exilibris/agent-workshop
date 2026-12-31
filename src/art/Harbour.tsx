// A single open window onto the harbour. The scenery never animates.
function Cloud({x,y,k=1}:{x:number;y:number;k?:number}){
 return <g transform={'translate('+x+' '+y+') scale('+k+')'}>
  <path fill="#fff3cd" d="M0 64h21q8-17 33-14 3-21 25-18Q88-3 123 0q25 1 36 27 26-9 37 15 31-5 41 16l40 6Z"/>
  <path fill="#ffd7a3" d="M62 64q7-15 32-13 9-16 29-8 9-16 26-14 20 1 26 19 14-9 24 6l50 10Z"/>
  <path d="M21 71h113m15 0h38M81 79h42" stroke="#fff1cd" strokeWidth="3" strokeLinecap="round"/>
 </g>
}
function House({x,y,w=37}:{x:number;y:number;w?:number}){
 return <g transform={'translate('+x+' '+y+') scale('+w/37+')'}>
  <path fill="#ffd391" d="M0 0h37v26H0z"/><path fill="#e58d62" d="M25 0h12v26H25z"/>
  <path fill="#bc513a" d="M-4 0l11-12h25l9 12Z"/><path fill="#f37044" d="M-4 0l11-12h24L22 0Z"/>
  <path fill="#246174" d="M5 6h5v8H5zm9 0h5v8h-5zm14 1h5v7h-5z"/>
 </g>
}
function Light(){
 return <g strokeLinejoin="round">
  <path d="M-27 4L-14-115h28L27 4Z" fill="#ffefc0"/>
  <path d="M-21-55h42l-3-31h-36zm-4 44h50l-3-21h-44Z" fill="#db5037"/>
  <path d="M4-115h10L27 4H10Z" fill="#843e38" opacity=".28"/>
  <path d="M-4-7v-14q0-9 9-3v17zM-4-67v-10h8v10zm1-31v-9h7v9zM-18-117v-34l18-15 18 15v34Z" fill="#194358"/>
  <path fill="#ffcc61" d="M-13-147h8v21h-8zm12 0H9v21H-1z"/>
  <path d="M-24-150L0-171l24 21Z" fill="#d65139"/>
  <path d="M-23-119h46M0-165v-18" fill="none" stroke="#194358" strokeWidth="5"/>
  <path d="M0-181h29l-9 6 9 5H0Z" fill="#de5434"/>
  <path d="M-23-119v-14h46v14m-39-14v14m32-14v14" fill="none" stroke="#194358" strokeWidth="2"/>
 </g>
}

export function Harbour({tall}:{tall:boolean}){
 return <div className="view" aria-hidden="true">
 <svg className="vista" viewBox={tall?'0 0 530 1110':'0 0 1440 670'} preserveAspectRatio="none">
  <defs>
   <linearGradient id="sky" x2="0" y2="1">
    <stop stopColor="#52b5ca"/><stop offset=".44" stopColor="#9bdfda"/><stop offset=".8" stopColor="#ffdc9a"/><stop offset="1" stopColor="#ffb571"/>
   </linearGradient>
   <linearGradient id="water" x2=".15" y2="1">
    <stop stopColor="#4bb9b9"/><stop offset=".24" stopColor="#279ca6"/><stop offset="1" stopColor="#135369"/>
   </linearGradient>
   <pattern id="chop" patternUnits="userSpaceOnUse" width="172" height="52">
    <path d="M3 5h47m8 0h8M117 28h40m-93 2h13m0 8h26M33 48h8" stroke="#bce3c8" strokeWidth="2.5" strokeLinecap="round" opacity=".44"/>
   </pattern>
  </defs>
  <g transform={tall?'translate(-174 -5) scale(.69 .69)':''}>
   <rect width="1440" height="435" fill="url(#sky)"/>
   <circle cx="839" cy="170" r="115" fill="#ffe999" opacity=".38"/>
   <circle cx="839" cy="170" r="91" fill="#fff1aa"/>
   <Cloud x={-34} y={38} k={1.68}/><Cloud x={315} y={139} k={.65}/><Cloud x={1005} y={86} k={.95}/>
   <Cloud x={571} y={165} k={.7}/><Cloud x={855} y={130} k={.51}/>
   <Cloud x={1201} y={-3} k={1.6}/><Cloud x={88} y={207} k={1.8}/>
   <Cloud x={906} y={219} k={1.9}/><Cloud x={434} y={264} k={1.18}/>
   <path d="M411 69h187m27 0h19M280 101h79m-9 119h51m282-132h72m126 24h129" stroke="#fff0c8" strokeWidth="3" opacity=".58" strokeLinecap="round"/>
   <path d="M0 334L170 213l77 77 58-38 49 16 132-60 142 99 104-50 71 39 61-19 64 29 92-17 233-103 187 107v142H0Z" fill="#74aeb4"/>
   <path d="M307 252l19 11 28 5-79 38Zm59 38 120-82 68 48-47-10-19 11-27-9ZM680 287l52-30 71 39-66-10ZM1063 281l190-95 79 46-87-8-35 22-27-5Z" fill="#a8d1c1"/>
   <path d="M0 208l107 52 38-42 112 102 130-29 92 62 71-36 116 34 132-44 97 49 142-88 159 56 203-106 41 44v173H0Z" fill="#438e9a"/>
   <path d="M0 368l196-62 64 29 128-14 69 70 40-6 28-33 86 31 236-15 141-30 128 10 324-83v170H0Z" fill="#347588"/>
   <rect y="398" width="1440" height="1400" fill="url(#water)"/>
   <path d="M0 399h1440" fill="none" stroke="#ffefae" strokeWidth="5"/>
   {tall&&<g>
    <path d="M0 1130L370 958l89 18 42 129 118 65 96 23 85 71 640-154v575H0Z" fill="#287481"/>
    <path d="M1489 906l-275 28-90 83-70 5-80 69-43 105-85 28-50 34-56 73 700 89Z" fill="#1e5b72"/>
    {Array.from({length:8},(_,i)=><House key={i} x={225+i*34} y={970+i*19} w={45}/>)}
    <path d="M166 1044l99-28 85 16 195 89 89 58 16 65 51 24H73Z" fill="#18475b"/>
   </g>}
   <path d="M711 402h270l-88 13 61 7-159 5 103 11-135 7 34 10-103-3 37-18-62-8 118-10Z" fill="#ffdc87"/>
   <rect y="402" width="1440" height="1400" fill="url(#chop)"/>
   <g transform={tall?'translate(126 -93)':'translate(-52 10)'}>
    <path d="M0 181q112 54 154 94l118 4 131 68 40 14 18 68 84 39H0Z" fill="#1e5968"/>
    <path d="M81 283l284 48 78 30 18 68-47-52-180-34Z" fill="#2c7880"/>
    <g transform="translate(349 321) scale(.92)"><Light/></g>
    <path d="M135 351q80-85 112-48 59-12 74 9 54-3 84 36Z" fill="#2c585c"/>
    {Array.from({length:9},(_,i)=><House key={i} x={33+i*34} y={260+i*10+i%3*13} w={42}/>)}
    <path d="M8 378l144-60 128 22 107 56 47 74H0Z" fill="#17495c"/>
    <path fill="#174454" d="M169 345q-24-14-3-115 18 71 3 115Zm85 14q-25-38 3-105 17 70-3 105Z"/>
    <path d="M289 469h260m-116 8h63" stroke="#bdeade" strokeWidth="3"/>
   </g>
   <path d="M1440 263l-111 7-110 54-104 18-61 34-28 69-108 24h522Z" fill="#236574"/>
   <path d="M1440 318l-99-6-88 82-91-9-112 67-99 17h489Z" fill="#19465c"/>
   {Array.from({length:10},(_,i)=><House key={i} x={1040+i*42} y={394-i*9+i%3*12} w={51}/>)}
   <path d="M1440 315l-80 42-119 26-47 2-54 32-104 21-40 23 444 9Z" fill="#18505e"/>
   <path d="M1311 365q-21-58 6-136 18 92-6 136Zm-68 17q-28-70-1-105 16 46 1 105Z" fill="#173f4c"/>
   <g fill="#fff4c9"><path d="M687 418v-51l-35 51zm3-39 17 39h-17Z"/><path d="M645 421h69l-10 8h-47Z" fill="#213f4d"/></g>
  </g>
 </svg>
 <svg className="roof" viewBox="0 0 1440 220" preserveAspectRatio="none">
   <path d="M0 0h1440v165q-55-93-184-100Q690-5 184 65 55 72 0 165Z" fill="#112d3b"/>
   <path d="M-15 163Q30 44 227 47 706-5 1213 47q197-3 242 116" fill="none" stroke="#31616a" strokeWidth="23"/>
   <path d="M-13 178Q27 70 194 59 715-7 1246 59q167 11 207 119" fill="none" stroke="#ebaf56" strokeWidth="5"/>
   {[0,1].map(side=><g key={side} transform={side?'translate(1440) scale(-1 1)':''}>
    <path d="M17 0h136L17 103Z" fill="#205566" stroke="#0f303c" strokeWidth="9"/>
    <path d="M23 90l79-62H23Z" fill="none" stroke="#437780" strokeWidth="5"/>
    {[53,109,168,240,310,416,525].map(x=><circle key={x} cx={x} cy={2300/(x-14)+7} r="4" fill="#f3c06b"/>)}
   </g>)}
 </svg>
 </div>
}
