# ChefRent IV

Angular 22 és Bootstrap alkalmazás szakácsok kereséséhez, foglalásához és a foglalások kezeléséhez.

## Telepítés és indítás

Abban a mappában futtasd a parancsokat, amelyben a `package.json` található:

```cmd
npm ci
npm start
```

Az `npm ci` a `package-lock.json` alapján telepíti a függőségeket.
Az `npm start` elindítja a fejlesztői szervert.
Az alkalmazás címe: http://localhost:4200/

## Oldalak és kipróbálás

- `/chefs` – Szakácsok keresése, szűrése és új foglalás létrehozása.
- `/bookings` – Foglalások szűrése, szerkesztése és törlése. A szerkesztőűrlap
  1–30 egész napot fogad el. Mentéskor az alkalmazás újraszámolja a díjat.
- `/dashboard` – Összes, aktív és lemondott foglalás, valamint várható bevétel.
  A lemondott foglalások díja kimarad a várható bevételből.

A mentés teszteléséhez hozz létre egy tesztfoglalást, módosítsd a napok számát,
majd frissítsd az oldalt. A mentett értékeknek meg kell maradniuk.

## Backend

A szakácslista az iskolai Firebase-végpontról érkezik. A foglalásokat saját
Firebase Realtime Database tárolja. Saját tesztadatbázis használatához az
`src/app/services/booking.service.ts` fájlban állítsd be az adatbázis címét
`/bookings` végződéssel. A foglalások kipróbálásához az adatbázis
hozzáférési szabályainak engedélyezniük kell a tesztkéréseket.

   //-- THE END --


   //KELLEMES ÜNNEPEKET!

   //by. MtysEclair 