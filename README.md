# Fjäderbollen

Den fysiska leken *jianzi* (Kina, Vietnam) som app: Kotten sparkar upp fjäderbollen och barnet
håller den i luften genom att trycka när bollen kommer ner. Rösten räknar varje spark, en stjärna
tänds var åttonde spark och tre stjärnor ger fest där barnet får sparka fritt.

Live: https://fjaderbollen.shipholm.dev/

## Filer

- `index.html` — canvas, manifest, Lgr22-märke
- `app.js` — hela spelet (scen, bollfysik, HUD, ljud, testkrok)
- `kotten.js` — maskoten (från `verktyg/kotten/`)
- `sma-ljud.js` — tyst pet när ett tryck annars är stumt
- `ljud/` — röst från Shipholm (`roster.txt` → `rost.py`), `lines.js`, `rosten.js`
- `larare.html` — målgrupp, lärandemål, Lgr22, spelguide

## Så fungerar det

- Fjäderbollen kastas upp från Kottens fot och faller mot gräset. En gul ring tänds kring bollen
  **när det går att sparka** — det är bara medan bollen är på väg ner och inom räckhåll som ett
  tryck räknas. Trycker barnet för tidigt händer ingenting (och efter en stund säger rösten
  ”Vänta tills den kommer ner!”).
- Varje spark sägs högt: ”ett”, ”två”, ”tre” … upp till tjugo; därefter räknar siffran i HUD:en.
- **En stjärna var åttonde spark** (3 stjärnor = 24 sparkar) → konfetti, beröm och fest.
- Faller bollen studsar den på gräset, rösten säger ”Oj, den föll!” och leken börjar om efter en
  dryg sekund. Inget tas bort, ingen poäng dras, ingen tur går förlorad.
- Rekordet för varvet ligger kvar på enheten (`localStorage: fjader-rekord`) och visas som en
  liten flagga uppe till höger. Är det nytt rekord lyser flaggan gult.
- Fysiken: bollens högsta höjd `A` räknas ur utrymmet mellan HUD-bandet och marken, och
  tyngdkraften sätts till `g = 3,55·A` så att varje kast tar ca 1,5 s — alltså samma tajming på
  en telefon som på en iPad. Tryckfönstret (bollen på väg ner, inom räckhåll) är ca 0,5 s.
- Vid vridning räknas layouten om och bollen hålls innanför scenen; en boll som ligger över marken
  när skärmen vrids fortsätter sin flykt i stället för att hamna utanför kanten.

## Testkrok

`window.__fj` med `state()`, `start()`, `tap()`, `tick(n)`, `boll(x,y,vx,vy)`, `slapp()`,
`fest()`, `layout()`, `rects()`. `tick(n)` stegar simuleringen deterministiskt (0,033 s per steg),
vilket behövs eftersom `requestAnimationFrame` stryps i en bakgrundsflik.

## AI

Texten, röstens meningar och spelets uppbyggnad skrevs med AI när spelet byggdes och ligger
färdiga i appen. Inget skickas till någon AI när barnet spelar, inget barns data lämnar enheten
och barnet kan inte få ett oväntat svar.

## Källa

*Jianzi* (毽子, kinesiska, ”sparka liten fjäderboll”; vietnamesiska *đá cầu*; malajsiska/singaporianska
*capteh*): fyra fjädrar i en tyngd bas, hålls i luften med fot, knä, bröst eller huvud — aldrig med
händerna. Spelad sedan Handynastin (206 f.Kr.–220 e.Kr.), framvuxen ur *cuju*; i ring om 5–10 i
Kina, i ringar om 3–8 i Vietnam, där det gäller att hålla den uppe så länge som möjligt. I den
icke-tävlande formen enas spelarna om en målsiffra (t.ex. 100 sparkar) och den som når den först
vinner — det är den räkningen appen gör till barnets egen. Källor: Wikipedia ”Jianzi”;
shuttlecock-world.org (historik); National Library Board Singapore (capteh); HAPRI:s fotografier
från Hà Nội 1908–1909 (”kicking the shuttlecock”); vietnamairlines.com (đá cầu, balans och
fotarbete). Lärandet: tajming i en upprepad handling, rytm och räkning i allt högre tal medan
kroppen arbetar (samma kedja som i *keepy-uppy*; jfr embodied number line och DREME om rörelse +
talord).

App Store: ”Shuttlecock” (id972316583) ligger under **Sport**, har Game Center-topplistor och
engelsk/kinesisk text och är gjord för äldre spelare; ”Kinapod” mäter jianzi med en AirPod. Ingen av
dem är gjord för 4–7 år utan läsning, utan poäng och med svensk röst som räknar — det är vår lucka.
