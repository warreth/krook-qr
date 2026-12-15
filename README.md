# Krook QR

Turn your place code for Bib De Krook in Ghent into a large QR code. Scan it with the Bookaplace app to check in for your reservation.

## How to use it

1. Enter your place code, for example `2P302`.
2. Choose **Create QR code**.
3. Scan the QR code with the Bookaplace app.

You can also paste the full Bookaplace link, for example `https://bookaplace.be/check-in/20/2P302`, and the site will make a QR code from that too. Your place code alone is enough. The site does not change capital letters and only trims spaces at the start and end.

## About the 20 in the link

Bookaplace links look like `https://bookaplace.be/check-in/20/2P302`. The `20` comes from that example link. What it stands for is not certain, so it sits in its own field, set to `20` by default. If your link has a different number, change the field. If you paste the full link, the field is ignored.

## Run it yourself

Open `index.html` in your browser, or serve the folder with a static server:

```bash
python3 -m http.server 4173
```

No backend, account, or build step. Everything happens in your browser.
