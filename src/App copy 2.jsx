import React, { useMemo, useRef, useState } from "react";

// ---------- Configuración ----------
const SETTINGS = { voiceLang: "es-AR" };
const FIRST_LONG_PRESS_MS = 480;   // primer forzado (rápido)
const LATE_LONG_PRESS_MS  = 1500;  // contingencia posterior (más largo)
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
  // Índice efectivamente sustituido por la película highlight
  const [forcedIndex, setForcedIndex] = useState(null);
  // Control de voz (inactivo por defecto)
  const [listening, setListening] = useState(false);
  const [listeningDesired, setListeningDesired] = useState(false);
  // La voz se puede usar UNA sola vez para sustituir
  const [voiceForceUsed, setVoiceForceUsed] = useState(false);
  // Si ya hubo cualquier sustitución (voz o manual)
  const [hasForcedOnce, setHasForcedOnce] = useState(false);

  const containerRef = useRef(null);
  const recogRef = useRef(null);
  const mapped = useMemo(() => TITLES, []);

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

    const delay = hasForcedOnce || voiceForceUsed || forcedIndex !== null
      ? LATE_LONG_PRESS_MS
      : FIRST_LONG_PRESS_MS;

    lpTimer.current = setTimeout(() => {
      if (isScrollingRef.current) return; // si empezó scroll, cancelar
      setForcedIndex(num);
      setHasForcedOnce(true);
    }, delay);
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

  // --------- Reconocimiento de voz (silencioso) ---------
  const toggleVoice = async () => {
    // Si ya estaba activo: apagar y salir
    if (listeningDesired || listening) {
      setListeningDesired(false);
      try { recogRef.current && recogRef.current.stop(); } catch(_) {}
      setListening(false);
      return;
    }

    // Intentar pedir permiso de micrófono primero
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
      }
    } catch(_) { /* si falla permiso, seguimos e intentamos SR igualmente */ }

    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { setListeningDesired(false); setListening(false); return; }
      const r = new SR();
      recogRef.current = r;
      r.lang = SETTINGS.voiceLang;
      r.interimResults = false;
      r.maxAlternatives = 1;
      r.continuous = true; // mantener escucha continua

      // Mantener escuchando hasta capturar un número válido (1-100)
      r.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const said = ev.results[i][0]?.transcript || "";
          const n = parseSpanishNumber(said);
          if (Number.isInteger(n) && n >= 1 && n <= 100) {
            if (!voiceForceUsed) { setForcedIndex(n); setVoiceForceUsed(true); setHasForcedOnce(true); }
            // Silencioso: no centrar ni scrollear
            // Apagar escucha luego de éxito
            setListeningDesired(false);
            try { r.stop(); } catch(_) {}
            return;
          }
        }
      };

      // Si termina por sí mismo y seguimos deseando escuchar, reiniciar
      r.onend = () => {
        setListening(false);
        if (listeningDesired) {
          try { setTimeout(() => { try { r.start(); } catch(_) {} }, 150); } catch(_) {}
        }
      };

      // En errores no fatales, reintentar si aún queremos escuchar
      r.onerror = () => {
        setListening(false);
        if (listeningDesired) {
          try { setTimeout(() => { try { r.start(); } catch(_) {} }, 200); } catch(_) {}
        }
      };

      r.onstart = () => { setListening(true); setListeningDesired(true); };

      setListeningDesired(true);
      r.start();
    } catch(_) {
      setListeningDesired(false);
      setListening(false);
    }
  };
      r.onresult = (ev) => {
        const said = (ev.results?.[0]?.[0]?.transcript || "");
        const n = parseSpanishNumber(said);
        if (Number.isInteger(n) && n >= 1 && n <= 100) {
          if (!voiceForceUsed) { setForcedIndex(n); setVoiceForceUsed(true); setHasForcedOnce(true); }
          // silencioso: no scroll, no centrado
        }
      };
      r.onend   = () => { setListening(false); if (listeningDesired) { try { r.start(); } catch(_) { setListeningDesired(false); } } };
      r.onerror = () => { setListening(false); setListeningDesired(false); };

      setListeningDesired(true);
      r.start();
    } catch(_) {
      setListeningDesired(false);
      setListening(false);
    }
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
    const t=[
      ["24",24],["veinticuatro",24],["veintidós",22],["veintidos",22],["treinta y cinco",35],["dieciséis",16],["dieciseis",16],["cien",100],
      ["cuarenta y cuatro",44],["noventa y nueve",99],["veintitrés",23],["veintitres",23],["diecinueve",19],["diez",10],["cincuenta y uno",51]
    ];
    for (const [s,n] of t) a(parseSpanishNumber(s)===n, "PARSE_"+s);
  } catch(_) {}
})();
