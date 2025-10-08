import React, { useMemo, useRef, useState, useEffect } from 'react'
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Line, ZAxis, Label as RLabel } from 'recharts'

interface RowIn {
  Estaca: string;
  N_EST: number; E_EST: number; Z_EST: number;
  N_EXC: number; E_EXC: number; Z_EXC: number;
}
interface RowOut extends RowIn {
  dE: number; dN: number; dZ: number; Modulo_m: number; Azimute_graus: number;
}

function parseCSV(text: string): RowIn[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];
  const header = lines[0].split(/[,;\t]/).map(s=>s.trim());
  const idx = (name: string) => header.findIndex(h => h.toLowerCase() === name.toLowerCase());
  const req = ['Estaca','N_EST','E_EST','Z_EST','N_EXC','E_EXC','Z_EXC'];
  const missing = req.filter(r => idx(r) === -1);
  if (missing.length) throw new Error(`Cabeçalho inválido. Faltando: ${missing.join(', ')}.\nUse: Estaca,N_EST,E_EST,Z_EST,N_EXC,E_EXC,Z_EXC`);
  return lines.slice(1).map((ln) => {
    const cols = ln.split(/[,;\t]/).map(s=>s.trim());
    const getNum = (name: string) => Number((cols[idx(name)] || '').replace(/\s/g, '').replace(',', '.'));
    const getStr = (name: string) => (cols[idx(name)] || '').trim();
    return {
      Estaca: getStr('Estaca'),
      N_EST: getNum('N_EST'), E_EST: getNum('E_EST'), Z_EST: getNum('Z_EST'),
      N_EXC: getNum('N_EXC'), E_EXC: getNum('E_EXC'), Z_EXC: getNum('Z_EXC'),
    } as RowIn;
  });
}
function fmt(n: number, k: number = 3) { return Number.isFinite(n) ? n.toFixed(k) : ''; }
function azimuthDeg(dE: number, dN: number) { const rad = Math.atan2(dE, dN); let deg = rad * 180 / Math.PI; if (deg < 0) deg += 360; return deg; }

const sampleCSV = `Estaca,N_EST,E_EST,Z_EST,N_EXC,E_EXC,Z_EXC
E40A1,7212604.496,585537.074,781.564,7212604.297,585537.048,781.742
E40A2,7212603.150,585537.182,781.564,7212603.062,585537.132,783.034
E40A3,7212601.805,585537.289,781.564,7212601.588,585537.185,781.741
E40A4,7212604.389,585535.728,781.564,7212604.507,585535.780,781.756
E40A5,7212601.697,585535.943,781.564,7212601.643,585535.976,781.742
E40A6,7212604.281,585534.383,781.564,7212604.132,585534.290,781.757
E40A7,7212602.936,585534.490,781.564,7212602.790,585534.610,781.753
E40A8,7212601.590,585534.598,781.564,7212601.517,585534.506,781.760`;

export default function App() {
  const [raw, setRaw] = useState<string>(sampleCSV);
  const [showLabels, setShowLabels] = useState(true);
  const [zPadrao, setZPadrao] = useState<string>('781.564');
  const [aplicarZPadrao, setAplicarZPadrao] = useState<boolean>(true);
  const [canInstall, setCanInstall] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onBeforeInstall(e: any) { e.preventDefault(); setDeferredPrompt(e); setCanInstall(true); }
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);
  async function handleInstall() {
    try { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; setDeferredPrompt(null); setCanInstall(false); } catch {}
  }
  useEffect(() => { if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/service-worker.js').catch(()=>{}); } }, []);

  const parsed = useMemo(() => {
    try {
      let base = parseCSV(raw);
      const zVal = Number((zPadrao || '').replace(',', '.'));
      if (Number.isFinite(zVal)) {
        base = base.map(b => ({ ...b, Z_EST: aplicarZPadrao ? zVal : (Number.isFinite(b.Z_EST) && b.Z_EST !== 0 ? b.Z_EST : zVal) }));
      }
      const out = base.map(b => {
        const dE = b.E_EXC - b.E_EST; const dN = b.N_EXC - b.N_EST; const dZ = b.Z_EXC - b.Z_EST;
        const Modulo_m = Math.hypot(dE, dN); const Azimute_graus = azimuthDeg(dE, dN);
        return { ...b, dE, dN, dZ, Modulo_m, Azimute_graus };
      });
      return { data: out as RowOut[], error: null as any };
    } catch (e: any) { return { data: null, error: e.message || String(e) }; }
  }, [raw, zPadrao, aplicarZPadrao]);

  const estPoints = useMemo(() => (parsed.data || []).map(r => ({ x: r.E_EST, y: r.N_EST, name: r.Estaca })), [parsed]);
  const excPoints = useMemo(() => (parsed.data || []).map(r => ({ x: r.E_EXC, y: r.N_EXC, name: r.Estaca, dE: r.dE, dN: r.dN })), [parsed]);
  const linkSegments = useMemo(() => (parsed.data || []).map(r => ({ x1: r.E_EST, y1: r.N_EST, x2: r.E_EXC, y2: r.N_EXC, label: `ΔE=${fmt(r.dE)} m | ΔN=${fmt(r.dN)} m`, name: r.Estaca })), [parsed]);

  function download(filename: string, content: string, mime: string = 'text/csv') {
    const blob = new Blob([content], { type: mime+';charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  }
  function toCSV(rows: RowOut[]) {
    const header = ['Estaca','N_EST','E_EST','Z_EST','N_EXC','E_EXC','Z_EXC','dE','dN','dZ','Modulo_m','Azimute_graus'];
    const body = rows.map(r => [r.Estaca,r.N_EST,r.E_EST,r.Z_EST,r.N_EXC,r.E_EXC,r.Z_EXC,r.dE,r.dN,r.dZ,r.Modulo_m,r.Azimute_graus]
      .map(v => typeof v === 'number' ? (v as number).toFixed(3) : String(v)).join(','));
    return [header.join(','), ...body].join('\n');
  }
  function handleDownloadCSV() { if (!parsed.data) return; download('Excentricidades_GeoCard.csv', toCSV(parsed.data)); }
  function handleDownloadPNG() {
    const svg = chartRef.current?.querySelector('svg'); if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const svg64 = btoa(unescape(encodeURIComponent(xml)));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = svg.clientWidth || 900; canvas.height = svg.clientHeight || 600;
      const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width, canvas.height); ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => { if (!blob) return; const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'Vetores_Excentricidades_GeoCard.png'; a.click(); URL.revokeObjectURL(url); });
    };
    img.src = `data:image/svg+xml;base64,${svg64}`;
  }

  return (
    <div style={{minHeight:'100vh', background:'#f8fafc', padding:'24px'}}>
      <div style={{maxWidth: '1200px', margin:'0 auto'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px'}}>
          <h1 style={{fontSize:'24px', fontWeight:700}}>GeoCard – Excentricidades (PWA)</h1>
          <div style={{display:'flex', gap:'8px'}}>
            {canInstall && <button onClick={handleInstall} style={{padding:'8px 12px'}}>Instalar app</button>}
            <button onClick={()=>setRaw(sampleCSV)} style={{padding:'8px 12px'}}>Exemplo</button>
            <button onClick={handleDownloadCSV} style={{padding:'8px 12px'}}>CSV</button>
            <button onClick={handleDownloadPNG} style={{padding:'8px 12px'}}>PNG</button>
          </div>
        </div>

        <div style={{display:'grid', gap:'16px'}}>
          <section style={{background:'#fff', padding:'16px', borderRadius:'12px', boxShadow:'0 1px 3px rgba(0,0,0,0.08)'}}>
            <h2 style={{fontSize:'18px', fontWeight:600, marginBottom:'8px'}}>Entrada de dados</h2>
            <p style={{fontSize:'14px', color:'#334155'}}>Formato: <code>Estaca,N_EST,E_EST,Z_EST,N_EXC,E_EXC,Z_EXC</code></p>
            <textarea value={raw} onChange={(e)=>setRaw(e.target.value)} style={{width:'100%', minHeight:'160px', fontFamily:'monospace'}}/>
            <div style={{display:'flex', gap:'16px', alignItems:'center', marginTop:'8px'}}>
              <label><input type="checkbox" checked={showLabels} onChange={(e)=>setShowLabels(e.target.checked)}/> Mostrar rótulos</label>
              <div style={{display:'flex', gap:'8px', alignItems:'center'}}>
                <span style={{fontSize:'14px'}}>Cota EST padrão:</span>
                <input value={zPadrao} onChange={(e)=>setZPadrao(e.target.value)} placeholder="ex.: 781.564" />
                <label><input type="checkbox" checked={aplicarZPadrao} onChange={(e)=>setAplicarZPadrao(e.target.checked)}/> Aplicar a todas</label>
              </div>
            </div>
          </section>

          <section style={{background:'#fff', padding:'16px', borderRadius:'12px', boxShadow:'0 1px 3px rgba(0,0,0,0.08)', overflowX:'auto'}}>
            <h2 style={{fontSize:'18px', fontWeight:600, marginBottom:'8px'}}>Excentricidades calculadas</h2>
            {!parsed.data ? (<div style={{color:'#64748b'}}>Cole os dados acima.</div>) : (
              <table style={{width:'100%', fontSize:'14px'}}>
                <thead>
                  <tr style={{background:'#f1f5f9'}}>
                    {['Estaca','N_EST','E_EST','Z_EST','N_EXC','E_EXC','Z_EXC','ΔE','ΔN','ΔZ','|Δ|','Azimute (°)']
                      .map(h => (<th key={h} style={{textAlign:'left', padding:'8px'}}>{h}</th>))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.data.map((r) => (
                    <tr key={r.Estaca} style={{borderTop:'1px solid #e2e8f0'}}>
                      <td style={{padding:'6px 8px', fontWeight:600}}>{r.Estaca}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.N_EST)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.E_EST)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.Z_EST)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.N_EXC)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.E_EXC)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.Z_EXC)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.dE)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.dN)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.dZ)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.Modulo_m)}</td>
                      <td style={{padding:'6px 8px'}}>{fmt(r.Azimute_graus,2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section style={{background:'#fff', padding:'16px', borderRadius:'12px', boxShadow:'0 1px 3px rgba(0,0,0,0.08)'}}>
            <h2 style={{fontSize:'18px', fontWeight:600, marginBottom:'8px'}}>Gráfico vetorial (EST azul • EXC vermelho)</h2>
            <div ref={chartRef} style={{width:'100%', overflowX:'auto'}}>
              <ScatterChart width={900} height={600} margin={{ top: 20, right: 40, bottom: 20, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" dataKey="x" name="E" unit=" m" tick={{ fontSize: 12 }}>
                  <RLabel value="E (m)" position="insideBottom" dy={10} />
                </XAxis>
                <YAxis type="number" dataKey="y" name="N" unit=" m" tick={{ fontSize: 12 }}>
                  <RLabel value="N (m)" angle={-90} position="insideLeft" dx={-10} />
                </YAxis>
                <ZAxis range={[60,60]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Legend />
                {linkSegments.map((s, i) => (
                  <Line key={i} xAxisId={0} yAxisId={0} type="linear" data={[{x:s.x1,y:s.y1},{x:s.x2,y:s.y2}]} dataKey="y" stroke="#9ca3af" dot={false} />
                ))}
                <Scatter name="EST (Projeto)" data={estPoints} fill="#2563eb">
                  {showLabels && estPoints.map((p, i) => (
                    <text key={i} x={p.x} y={p.y} dy={-8} textAnchor="end" fontSize="12" fill="#1e3a8a">{p.name}</text>
                  ))}
                </Scatter>
                <Scatter name="EXC (Campo)" data={excPoints} fill="#dc2626">
                  {excPoints.map((p, i) => (
                    <text key={i} x={p.x} y={p.y} dx={6} dy={-6} textAnchor="start" fontSize="11" fill="#111827">
                      {`ΔE=${fmt(p.dE)} m | ΔN=${fmt(p.dN)} m`}
                    </text>
                  ))}
                </Scatter>
              </ScatterChart>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
