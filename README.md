# Mass QR

Turn a 2FA export into QR codes you can scan with your new authenticator app. It also makes QR codes for links, text, Wi-Fi networks, contacts and more.

**Use it here: https://kobebrandt.github.io/mass-qr/**

## Move your 2FA codes

1. Export your codes from your old app, without a password.
2. Add the file on the site and choose **Scan one by one**.
3. Scan each code with your new app and check that both show the same number.
4. Delete the export file. Anyone who has it can create your codes.

## What you can add

- **2FA exports:** Proton Authenticator, Aegis, 2FAS, Bitwarden (JSON or CSV), andOTP, Raivo, FreeOTP+ and Ente Auth
- **Google Authenticator:** a screenshot of its export QR code, or the `otpauth-migration://` link. Each account gets its own QR code.
- **Links and text:** one per line, including `otpauth://` links
- **Pictures of QR codes:** one code per picture, as many pictures as you like
- **By hand:** 2FA account, Wi-Fi, contact, email, phone number, text message, location or calendar event

You can download codes as PNG, SVG or ZIP, or print them. Encrypted exports are not supported.

## Privacy

The site has no server, tracking or storage. Your codes exist only in the open browser tab. The published page has a Content Security Policy with `connect-src 'none'`, so the browser blocks its scripts from making network requests.

## Development

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev     # start locally
npm test        # run the tests
npm run build   # type-check and build to dist/
```

Every push to `main` is tested and deployed to GitHub Pages.

Built with Vue, TypeScript and Vite, using [uqr](https://github.com/unjs/uqr) to create QR codes, [jsQR](https://github.com/cozmo/jsQR) to read them and [fflate](https://github.com/101arrowz/fflate) for ZIP files.
