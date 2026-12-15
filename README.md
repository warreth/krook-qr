# Krook QR

Turn your place code into a large QR code. Scan it with the Bookaplace app to check in for your reservation.

## How to use it

1. Choose your city, then your location. Gent and Gent De Krook are selected by default.
2. Enter your place code, for example `2P302`.
3. Choose **Create QR code**.
4. Scan the QR code with the Bookaplace app.

Spaces at the start and end are trimmed. Place codes are converted to uppercase; text in a pasted full link is left as you pasted it.

## Opening hours

The site can only create a QR code while the selected location is open. Opening hours and closed days come from the public Bookaplace location list, as a snapshot from 15 December 2026, and the check runs in the Europe/Brussels time zone using your device clock. The status under the location selector shows whether that location is open now.

This is a convenience guard, not a security control: the real check-in window is enforced by Bookaplace against your own reservation. Locations without published hours are not blocked.

## Locations and the number in the link

Bookaplace links look like `https://bookaplace.be/check-in/20/2P302`. The number after `/check-in/` is the location code: `20` stands for Gent De Krook. The selector lists 22 public Bookaplace locations grouped by city, from a snapshot on 15 December 2026.

If your location is missing, paste the full Bookaplace link as your place code instead. A pasted full link takes precedence over the selected location.

## Disclaimer

This is an unofficial tool. It is not affiliated with Bookaplace, Bib De Krook or Stad Gent. Use it only for your own reservation.

## Run it yourself

Open `index.html` in your browser, or serve the folder with a static server:

```bash
python3 -m http.server 4173
```

No backend, account, or build step. Everything happens in your browser.
