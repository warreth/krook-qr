# Krook QR

Maak van je plaatscode in Bib De Krook (Gent) een grote QR-code. Scan die code met de Bookaplace-app om in te checken bij je reservering.

## Zo gebruik je het

1. Vul je plaatscode in, bijvoorbeeld `2P302`.
2. Tik op **Maak QR-code**.
3. Scan de QR-code met de Bookaplace-app.

Plak je liever de volledige link uit Bookaplace, bijvoorbeeld `https://bookaplace.be/check-in/20/2P302`, dan maakt de site daar ook een QR-code van. Alleen je plaatscode volstaat ook. De site verandert hoofdletters niet en haalt alleen spaties aan het begin en einde weg.

## Over de 20 in de link

De link heeft de vorm `https://bookaplace.be/check-in/20/2P302`. Wat die `20` precies is, is niet zeker. Het kan een locatie of een verdieping zijn. Daarom staat de `20` in een eigen veld met die waarde als standaard. Staat er in jouw link een ander nummer, pas het veld dan aan. Plak je de volledige link, dan wordt dat veld overgeslagen.

## Zelf gebruiken

Open `index.html` in je browser, of serveer de map met een statische server:

```bash
python3 -m http.server 4173
```

Er is geen backend, geen account en geen build nodig. Alles gebeurt in je browser.
