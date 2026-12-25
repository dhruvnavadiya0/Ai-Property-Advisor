// Mumbai's sea link and waterfront, drawn in three layers of ink.
export function Skyline() {
  return (
    <svg aria-hidden="true" className="skyline" viewBox="0 0 860 190" fill="none">
      <defs>
        <pattern id="windows" width="5" height="6" patternUnits="userSpaceOnUse">
          <path d="M1 1h2v3H1z" fill="currentColor" />
        </pattern>
        <pattern id="floors" width="5" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 1h5" stroke="currentColor" strokeWidth="1.6"/>
        </pattern>
      </defs>
      <circle cx="493" cy="95" r="66" fill="#edaa73" />
      <path stroke="#fff9eb" strokeWidth="2" d="M379 65h82m-63 5h80m39 24h97m-74 4h58M364 113h96"/>
      <path stroke="#486468" strokeWidth="1.4" d="M121 69q6 0 9 5 3-7 10-8m7-11q5 0 7 3 3-5 8-5m-8 25q4-1 6 3 2-4 7-5M556 33q5 0 8 4 3-6 9-6"/>
      {[0,1,2].map(layer => (
        <g key={layer} color={['#b4c5bd','#789a97','#325e62'][layer]}>
          {Array.from({length: [39, 21, 14][layer]}, (_, i) => {
            const x = [73, 415, 528][layer] + i * [21, 22, 25][layer];
            const h = 11 + ((i * 73 + layer * 19) % 37) + (x > 535 ? (i * 29) % [65, 108, 50][layer] : 0);
            const w = 12 + (i * 7) % 16;
            return (
              <g key={i} transform={`translate(${x} ${156-h})`}>
                <path fill="currentColor" d={`M0 0h${w}v${h}H0zM3 0v-4h${w-8}v4z`}/>
                <rect x="1" y="1" width={w*.69} height={h-1} fill="#f9efda" opacity=".84"/>
                <rect x="1" y="1" width={w*.69} height={h-1} fill={i%3 ? 'url(#floors)' : 'url(#windows)'}/>
                {h>75 && <path d="M6 0v-15m3 15v-8" stroke="currentColor"/>}
              </g>
            );
          })}
        </g>
      ))}
      <path d="M0 157h860v33H65z" fill="#d0ded7"/>
      <path stroke="#426e71" strokeWidth="2" d="M40 157h820"/>
      <g stroke="#224b50">
        {[258,325].map(x=>(
          <g key={x} transform={`translate(${x} 0)`}>
            {Array.from({length:14},(_,i)=>(
              <path key={i} strokeWidth=".72" d={`M0 ${34+i*3}L${-122+i*7} 131M0 ${34+i*3}L${122-i*7} 131`}/>
            ))}
            <path d="M-14 156L-2 58V27H2V58L14 156H9L0 80L-9 156Z" fill="#31575a"/>
          </g>
        ))}
        <path strokeWidth="4" d="M10 146Q220 123 473 131T860 140"/>
        {Array.from({length:26},(_,i)=><path key={i} strokeWidth="3" d={`M${39+i*33} ${130+Math.round(Math.pow((i-10)/3,2)*.99)}V156`}/>)}
      </g>
      {Array.from({length:80},(_,i)=><path key={i} stroke={i%3?'#fff8e9':'#739994'} d={`M${75+i*139%785} ${159+i*11%31}h${9+i*17%81}`}/>)}
      <path fill="#25494e" d="M499 175h34l-6 5h-22zm16-2v-29l-13 29zm2 0v-23l10 23z"/>
    </svg>
  );
}
