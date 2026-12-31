// All geometry is in the drawing's local coordinates. Colourways carry no status.
const ink='#152e3b'
const palettes=[
 ['#258790','#106276','#52b2b1','#ec5d38'],
 ['#e86139','#a63f29','#ff9952','#147281'],
 ['#5370a8','#354b7f','#779ad0','#f19f2e'],
 ['#df932f','#aa5c27','#ffc95a','#c24336']
]
const variant=(id:string)=>Array.from(id).reduce((n,c)=>Math.imul(n,31)+c.codePointAt(0)!|0,0)>>>0
const pin=(x:number,y:number,r=3)=><g transform={'translate('+x+' '+y+')'}>
 <circle r={r} fill="#f3b44c" strokeWidth="1.6"/><path d={'M-'+r*.4+' '+r*.4+'l'+r*.8+' -'+r*.8} strokeWidth="1.3"/>
</g>

export function Envelope({id}:{id:string}){
 const colour=['#db4935','#19878e','#e1942f','#506ca2'][variant(id)%4]
 return <svg viewBox="0 0 64 44" aria-hidden="true" fill="none" stroke={ink} strokeWidth="2.4" strokeLinejoin="round">
  <rect x="2" y="2" width="60" height="40" rx="4" fill="#ffefc8"/>
  <path d="M4 39l26-22q2-1 4 0l26 22" fill="#efce99" stroke="#b48560" strokeWidth="1.7"/>
  <path d="M3 6l26 19q3 2 6 0L61 6" fill="#fff9df"/>
  <path d="M9 35h8m3 0h8" stroke={colour} strokeWidth="3.3"/>
  <circle cx="32" cy="24" r="6" fill={colour} strokeWidth="1.8"/>
  <path d="M30 22h4" stroke="#fff3c8" strokeWidth="1.6"/>
 </svg>
}

export function Crest(){
 return <svg viewBox="0 0 98 44" aria-hidden="true" fill="currentColor">
  <path d="M1 7h30v6H6zm8 10h22v6H14zm8 10h14v6h-8zM97 7H67v6h25zm-8 10H67v6h17zm-8 10H67v6h8z"/>
  <rect x="29" y="7" width="40" height="30" rx="4" fill="#fcd58d" stroke="#122d3a" strokeWidth="3"/>
  <path d="M31 10l18 14 18-14M32 34l11-12m23 12L55 22" fill="none" stroke="#122d3a" strokeWidth="2.8"/>
  <circle cx="49" cy="24" r="5" fill="#e85836"/>
 </svg>
}

export function Bird({name,state}:{name:string;state:string}){
 const [coat,shade,light,trim]=palettes[variant(name)%4]!
 const working=state==='working',stuck=state==='stuck',idle=state==='idle'
 const pose=working?4:stuck?-18:idle?-6:0
 return <svg aria-hidden="true" viewBox="0 0 220 202" className="bird" fill={coat} stroke={ink} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
  <ellipse cx="106" cy="191" rx="96" ry="7" fill="#102c3b" opacity=".27" stroke="none"/>
  <g fill="#e7a036">
   <path d="M72 159h13l-2 19h8q7 1 7 11H57q0-11 13-11zM102 159h12l-1 19h8q7 0 7 11H91q0-11 10-11z"/>
   <path d="M69 182h10m25 0h8" stroke="#fff2b0" strokeWidth="3"/>
  </g>
  <path fill={shade} d="M62 145L8 138l18 19 29 4-24 2 8 9 39-9z"/>
  <path fill={light} d="M72 129L5 118q7 22 21 24l42 9z"/>
  <path d="M50 146Q38 101 75 82l46 7q16 12 16 42 0 43-45 43-34 0-42-28Z"/>
  <path fill={shade} stroke="none" d="M56 123q12 40 56 33l-4 12q-51 14-52-45Z"/>
  <path fill="#ffe2a1" d="M106 100q42 11 31 51-6 18-29 21-18-22-2-72Z"/>
  <path fill="none" strokeWidth="1.8" d="M112 120l20 3m-23 12 23 3m-24 11 20 2"/>
  {pin(114,113)}{pin(115,158)}
  <g transform={'rotate('+pose+' 90 90)'}>
   <g className="head">
    <path d="M40 94Q31 20 94 18q54-2 57 53l-10 21-32 19Q66 115 40 94Z"/>
    <path d="M43 69q4-41 54-45-37 14-37 49z" fill={light} stroke="none"/>
    <path fill="#fff1cd" d="M60 85Q84 80 91 61q8-30 43-14 16 10 14 37-16 32-56 24Z"/>
    <path d="M135 65q13-8 23-3l29 13-45 12Z" fill="#ffbd36"/>
    <path d="M143 85l43-10-28 15q-10 5-15-5Z" fill="#eb762f"/>
    <path stroke="#fff3b9" d="M148 64l9 1" strokeWidth="2"/>
    <circle cx="111" cy="68" r="25" fill="#e9a43c"/>
    <circle cx="111" cy="68" r="20" fill="#ffefc9" strokeWidth="2"/>
    {idle?<path d="M99 68q13 10 24-1" strokeWidth="4" fill="none"/>:
     <g transform={working?'translate(6 4)':stuck?'translate(-3 -2)':'translate(4 0)'}><circle cx="110" cy="68" r="12" fill={ink}/><circle cx="114" cy="63" r="4" fill="white" stroke="none"/></g>}
    <path d="M80 70l-20 1m21 6-14 2" strokeWidth="2.5" stroke="#fdd693"/>
    <circle cx="49" cy="67" r="13" fill={shade}/><circle cx="49" cy="67" r="8" fill="#ffcf6a" strokeWidth="2"/>
    {pin(49,67,4)}
    <g transform="rotate(-8 83 36)">
     <path d="M42 54Q31 37 22 32q26-25 64-24 31 0 53 24l-13 12Z" fill="#203f54"/>
     <path d="M33 31Q59 12 87 13q17 0 27 8-44-5-81 10Z" fill="#477289" stroke="none"/>
     <path d="M40 42q34-17 95-9l-3 12-87 10Z" fill={trim}/>
     <path d="M71 48q48-14 92-8-2 10-21 11l-45 1Z" fill={ink}/>
     <path d="M91 46l61-4" stroke="#ffcf66" strokeWidth="2"/>
     <path d="M85 17l25 3-3 12q-9 5-17 1z" fill="#ffcd65" strokeWidth="2.3"/>
     <path d="M88 21l10 6 9-5" fill="none" strokeWidth="2"/>
    </g>
   </g>
  </g>
  <path d="M60 102Q37 91 20 99l9 7-14 9q28 4 52-6Z" fill={trim}/>
  <path d="M51 92q41 16 78 1l4 14q-35 15-83-2Z" fill={trim}/>
  <path d="M67 101l19 3" stroke="#ffe2a0" strokeWidth="3"/>
  {working||stuck?
    <g transform={stuck?'rotate(-15 89 133)':'translate(0 0)'}>
     <g className="arm">
      <path d="M83 125l38 4 33-5 3 12-35 8-40-5Z" fill="#e79436"/>
      <circle cx="123" cy="136" r="8" fill="#ffcd65"/>
      <path d="M157 129q-12-10-2-19 10-9 19 0 9 8-3 20l-1 14h-14Z" fill="#bf4930"/>
      <path d="M158 114q4-5 9-3" stroke="#ffba73"/>
      <path d="M144 152v-9q18-8 38 0v9Z" fill="#f5b247"/>
      <path d="M142 152h42v6h-42z" fill={ink}/>
      <path d="M151 127h14v11h-14z" fill="#fdd893"/>
     </g>
    </g>:null}
  <g transform={idle?'rotate(17 79 132)':undefined}>
   <path fill={shade} d="M100 121q-11-15-30-6-25 13-40 42 32 14 61-4 22-12 9-32Z"/>
   <path d="M100 122q-14-20-39-1L31 146q31 12 59-4Z"/>
   <path fill={light} stroke="none" d="M49 138q20-22 33-21l-9 13Z"/>
   <path d="M44 145l18-6m-11 15 16-6" stroke="#ffd277" strokeWidth="2"/>
   <circle cx="86" cy="132" r="17" fill="#fbc659"/>
   <circle cx="86" cy="132" r="10" fill={shade} strokeWidth="2"/>
   {pin(86,132,5)}
  </g>
 </svg>
}

export function Perch({unknown}:{unknown:boolean}){
 return <svg aria-hidden="true" className="bird" viewBox="0 0 220 202" stroke="#214352" strokeWidth="4" fill="none">
  <path d="M25 181h168l5 14H20z" fill="#385a63"/>
  <path d="M62 181V94M48 94h76" strokeWidth="12" strokeLinecap="round"/>
  <path d="M62 181V94M48 94h76" stroke="#e7b66c" strokeWidth="5" strokeLinecap="round"/>
  {unknown?<g><circle cx="96" cy="61" r="25" fill="#ede1bf"/><path d="M87 54q1-10 11-9 16 4 4 15l-6 5v4m0 7v1" strokeLinecap="round"/></g>:null}
 </svg>
}
