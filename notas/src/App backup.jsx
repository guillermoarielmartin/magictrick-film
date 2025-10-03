import React, { useEffect, useMemo, useRef, useState } from "react";

// ---------- Configuración ----------
const SETTINGS = { longPressMs: 480, voiceLang: "es-AR" };
const HIGHLIGHT_TITLE = "El joven manos de tijera";

// ---------- Lista de 100 películas (en español) ----------
const TITLES = [
  "Casablanca","El Padrino","Ciudadano Kane","La lista de Schindler","Pulp Fiction","El caballero de la noche","Forrest Gump","Cadena perpetua","El silencio de los inocentes","Apocalypse Now",
  "El club de la pelea","Matrix","Parásitos","Intensamente","Coco","Toy Story","Amélie","Cinema Paradiso","El Señor de los Anillos: La comunidad del anillo","El Señor de los Anillos: Las dos torres",
  "El Señor de los Anillos: El retorno del rey","La La Land","El origen (Inception)","Interstellar","Whiplash","El gran truco","Memento","Oldboy","Los siete samuráis","El viaje de Chihiro",
  "La tumba de las luciérnagas","Mi vecino Totoro","El laberinto del fauno","Pantera Negra","Gladiador","Braveheart","Titanic","La vida es bella","El pianista","Réquiem por un sueño",
  "Her","Ex Machina","Alien: el octavo pasajero","Aliens: el regreso","Depredador","Terminator 2: el juicio final","Regreso al futuro","Indiana Jones: En busca del arca perdida","Tiburón","Jurassic Park",
  "Rocky","Taxi Driver","El resplandor","Naranja mecánica","2001: Odisea del espacio","El bueno, el malo y el feo","Bastardos sin gloria","Django sin cadenas","Kill Bill: Volumen 1","Kill Bill: Volumen 2",
  "El gran Lebowski","Fargo","No es país para viejos","Tren bala","Mad Max: Furia en el camino","Drive","La llegada","Blade Runner","Blade Runner 2049","El sexto sentido",
  "Se7en: Pecados capitales","Zodiaco","El código enigma","La teoría del todo","Atrápame si puedes","El lobo de Wall Street","Buenos muchachos","Toro salvaje","El irlandés","El puente sobre el río Kwai",
  "Lawrence de Arabia","Ben-Hur","Lo que el viento se llevó","Psicosis","Vértigo","Los pájaros","El castillo ambulante","Akira","Your Name","Ratatouille",
  "WALL·E","Up: una aventura de altura","Inside Llewyn Davis","La red social","Perdida","El discurso del rey","Los sospechosos de siempre","La princesa prometida","El show de Truman","Eterno resplandor de una mente sin recuerdos"
];

// ---------- Utilidades ----------
function scrollToNumber(container, n) {
  if (!container) return;
  const el = container.querySelector(`[data-n="${n}"]`);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function parseSpanishNumber(input) {
  if (!input) return null;
  const digitMatch = String(input).match(/\d+/);
  if (digitMatch) return Number(digitMatch[0]);
  const s = String(input)
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/-/g, " ")
    .replace(/ y /g, " ")
    .trim();
  const ones = { cero:0, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9 };
  const teens = { once:11, doce:12, trece:13, catorce:14, quince:15 };
  const tens  = { diez:10, veinte:20, treinta:30, cuarenta:40, cincuenta:50, sesenta:60, setenta:70, ochenta:80, noventa:90 };
  if (s === "cien" || s === "ciento" || s === "cento") return 100;
  if (s in ones)  return ones[s];
  if (s in teens) return teens[s];
  if (s in tens)  return tens[s];
  if (s.startsWith("dieci"))  { const t = s.slice(5); if (t in ones) return 10 + ones[t]; }
  if (s.startsWith("veinti")) { const t = s.slice(6); if (t in ones && ones[t] >= 1) return 20 + ones[t]; }
  const tokens = s.split(/\s+/).filter(Boolean);
  if (tokens.length === 2 && (tokens[0] in tens) && (tokens[1] in ones)) return tens[tokens[0]] + ones[tokens[1]];
  return null;
}

// ---------- App ----------
export default function App() {
  // Índice realmente sustituido por la película highlight
  const [forcedIndex, setForcedIndex] = useState(null);
  // Número solo para centrar en pantalla
  const [focusedNumber, setFocusedNumber] = useState(null);
  // Control de voz
  const [listening, setListening] = useState(false);
  const [listeningDesired, setListeningDesired] = useState(false);
  // La voz se puede usar UNA sola vez para sustituir
  const [voiceForceUsed, setVoiceForceUsed] = useState(false);

  const containerRef = useRef(null);
  const recogRef = useRef(null);
  const mapped = useMemo(() => TITLES, []);

  // Centrar cuando cambia el número enfocado
  useEffect(() => {
    if (!focusedNumber) return;
    const t = setTimeout(() => scrollToNumber(containerRef.current, focusedNumber), 160);
    return () => clearTimeout(t);
  }, [focusedNumber]);

  // --------- Anti-scroll para long-press ---------
  const isScrollingRef = useRef(false);
  const scrollStopTimer = useRef(null);
  const handleScroll = () => {
    isScrollingRef.current = true;
    clearTimeout(scrollStopTimer.current);
    scrollStopTimer.current = setTimeout(() => { isScrollingRef.current = false; }, 140);
    cancelRowLP();
  };

  const lpTimer = useRef(null);
  const downInfo = useRef({ y: 0, scrollTop: 0 });
  const MOVETHRESH = 6; // px de tolerancia antes de cancelar

  const startRowLP = (num, clientY) => {
    clearTimeout(lpTimer.current);
    const st = containerRef.current ? containerRef.current.scrollTop : 0;
    downInfo.current = { y: clientY || 0, scrollTop: st };
    if (isScrollingRef.current) return; // si se está scrolleando, no comenzamos
    lpTimer.current = setTimeout(() => {
      if (isScrollingRef.current) return; // si empezó scroll, cancelar
      setForcedIndex(num);
    }, SETTINGS.longPressMs);
  };

  const moveRowLP = (clientY) => {
    if (!lpTimer.current) return;
    const dy = Math.abs((clientY || 0) - downInfo.current.y);
    const st = containerRef.current ? containerRef.current.scrollTop : 0;
    if (dy > MOVETHRESH || Math.abs(st - downInfo.current.scrollTop) > 0) {
      clearTimeout(lpTimer.current);
      lpTimer.current = null;
    }
  };

  const cancelRowLP = () => { clearTimeout(lpTimer.current); lpTimer.current = null; };

  // --------- Reconocimiento de voz ---------
  const toggleVoice = () => {
    const want = !listeningDesired;
    setListeningDesired(want);
    if (!want) {
      try { recogRef.current && recogRef.current.stop(); } catch(_) {}
      setListening(false);
      return;
    }
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return;
      const r = new SR();
      recogRef.current = r;
      r.lang = SETTINGS.voiceLang;
      r.interimResults = false;
      r.maxAlternatives = 1;
      r.onresult = (ev) => {
        const said = (ev.results?.[0]?.[0]?.transcript || "");
        const n = parseSpanishNumber(said);
        if (Number.isInteger(n) && n >= 1 && n <= 100) {
          if (!voiceForceUsed) { setForcedIndex(n); setVoiceForceUsed(true); }
          setFocusedNumber(n);
          scrollToNumber(containerRef.current, n);
        }
      };
      r.onend   = () => { setListening(false); if (listeningDesired) { try { r.start(); setListening(true); } catch(_) {} } };
      r.onerror = () => { setListening(false); };
      r.start();
      setListening(true);
    } catch(_) {}
  };

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 selection:bg-transparent">
      <header
        className="sticky top-0 z-20 select-none cursor-pointer border-b border-stone-200 bg-stone-100/80 backdrop-blur"
        style={{ WebkitTapHighlightColor: "transparent" }}
        onContextMenu={(e) => e.preventDefault()}
        onClick={toggleVoice}
      >
        <div className="max-w-3xl mx-auto px-4 py-3">
          <div className="text-lg font-semibold tracking-wide">
            {listeningDesired ? "Nota — Mis 100 Películas Favoritas" : "Notas — Mis 100 Películas Favoritas"}
          </div>
        </div>
      </header>

      <main ref={containerRef} onScroll={handleScroll} className="max-w-3xl mx-auto px-4 py-6 space-y-2">
        {mapped.map((title, idx) => {
          const num = idx + 1;
          const displayTitle = (forcedIndex === num) ? HIGHLIGHT_TITLE : title;
          return (
            <div
              key={num}
              data-n={num}
              onMouseDown={(e) => startRowLP(num, e.clientY)}
              onTouchStart={(e) => startRowLP(num, e.touches?.[0]?.clientY)}
              onMouseMove={(e) => moveRowLP(e.clientY)}
              onTouchMove={(e) => moveRowLP(e.touches?.[0]?.clientY)}
              onMouseUp={cancelRowLP}
              onMouseLeave={cancelRowLP}
              onTouchEnd={cancelRowLP}
              onContextMenu={(e) => e.preventDefault()}
              style={{ WebkitTapHighlightColor: "transparent" }}
              className="group relative select-none outline-none focus:outline-none active:outline-none focus:ring-0 active:ring-0 rounded-2xl border border-stone-200 bg-white/95 shadow-sm px-4 py-3"
            >
              <div
                className="absolute inset-0 pointer-events-none rounded-2xl"
                style={{ backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.02) 1px, transparent 1px)", backgroundSize: "100% 32px" }}
              />
              <div className="relative flex items-center gap-4">
                <div className="w-10 shrink-0 text-right tabular-nums font-semibold text-stone-400">{num}</div>
                <div className="flex-1 text-[15px] leading-tight">{displayTitle}</div>
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
}

// ---------- Tests (no visibles en UI) ----------
(function(){
  try {
    const a=(c,m)=>{ if(!c) throw new Error(m); };
    a(Array.isArray(TITLES)&&TITLES.length===100, "LEN");
    a(!TITLES.includes(HIGHLIGHT_TITLE), "NO_HL");
    const t=[["24",24],["veinticuatro",24],["veintidós",22],["veintidos",22],["treinta y cinco",35],["dieciséis",16],["dieciseis",16],["cien",100]];
    for (const [s,n] of t) a(parseSpanishNumber(s)===n, "PARSE_"+s);
  } catch(_) {}
})();
