# AWhatsapp

[🇬🇧 English documentation](README.md)

<img src="icon.png" alt="AWhatsapp-logo" width="100">

**Een onofficiële WhatsApp Web-desktopapp voor Linux.** AWhatsapp biedt de echte [WhatsApp Web](https://web.whatsapp.com/) in een eigen venster met integratie in het Linux-bureaublad. De app is niet verbonden aan WhatsApp of Meta.

**Maker:** André Scheermeijer · **Licentie:** MIT · **Versie:** 0.2.9

## Eigen ondertekende softwarebronnen

De [stabiele APT- en RPM-softwarebronnen](https://andre21372.github.io/awhatsapp/) bieden officiële pakketten voor AMD64 en ARM64. Voeg de betreffende bron eenmalig toe om AWhatsapp via je pakketbeheerder te installeren en bij te werken. Volg de [installatie-instructies en controle van de ondertekeningssleutel](packaging/REPOSITORIES.md). [GitHub Releases](https://github.com/Andre21372/awhatsapp/releases/latest) blijft beschikbaar voor directe downloads.

## Functionaliteit

- WhatsApp gebruiken in een zelfstandig venster met een eigen, blijvende aanmeldsessie.
- Desktopmeldingen en een teller voor ongelezen gesprekken bij het taakbalkpictogram (indien ondersteund).
- Systeemvakpictogram dat automatisch wisselt tussen een licht en donker thema.
- Opties voor automatisch starten, geminimaliseerd starten en sluiten naar het systeemvak.
- Instellingen voor microfoon en camera; bellen hangt af van beschikbaarheid in WhatsApp Web.
- Bestandskeuze en downloads via Chromium, externe links via de standaardbrowser.
- Systeemvakmenu in de voorkeurstaal van Linux: Nederlands, Engels, Duits, Frans, Spaans, Italiaans en Portugees. Voor andere talen wordt Engels gebruikt.
- Info-venster met versie en naam van de maker.
- Centraal instellingenvenster, venster- en zoomgeheugen, spellingcontrole, niet storen, privacymodus, pincode, downloadbeheer, schermdelen en updatecontrole.

## Experimenteel: snel antwoorden (0.2.10-testversie)

Dit is een ontwikkelversie; de stabiele pakketten en installatie-instructies blijven versie 0.2.9.
1. Open Instellingen → Meldingen en zet **Snel antwoorden (test)** aan.
2. Kies **Snel antwoord** onder Meldingen testen. Klik op Beantwoorden in de desktopmelding, typ een testtekst en verstuur: er wordt niets naar WhatsApp gestuurd.
3. Laat iemand een bericht sturen terwijl AWhatsapp in het systeemvak staat. Als de echte melding de knop Beantwoorden toont, kun je het kleine lokale antwoordvenster proberen.
4. Ontbreekt de knop of kan het gesprek niet eenduidig worden gecontroleerd, open het gesprek en antwoord handmatig. Controleer altijd de daadwerkelijke verzending; een concept kan bij een mislukte poging blijven staan.

De functie vereist ondersteuning voor meldingsknoppen en een herkenbaar gesprekskenmerk van WhatsApp Web. Een invoerveld in de native Linux-melding zelf wordt niet aangeboden. De optie staat standaard uit, werkt niet bij privacymodus, niet storen, vergrendeling of actieve oproepen, en bewaart geen berichtinhoud op schijf. Praktijktests op Zorin OS en andere omgevingen moeten nog plaatsvinden.

## Downloaden

1. Open [GitHub Releases](https://github.com/Andre21372/awhatsapp/releases/latest) en kies onder Assets een installatiepakket.
2. Controleer je processorarchitectuur met `uname -m` (of `dpkg --print-architecture` op Debian-systemen): `x86_64` / `amd64` of `aarch64` / `arm64`. Installeer geen ARM64-pakket op een AMD64-systeem.
3. Kies DEB voor Debian-gebaseerde distributies, RPM voor geschikte RPM-distributies of AppImage waar ondersteund. Download ook het SHA256SUMS-bestand voor de juiste architectuur.
4. Voer in de downloadmap `sha256sum --ignore-missing -c SHA256SUMS-x64.txt` uit (of `SHA256SUMS-arm64.txt`). Het gedownloade pakket moet OK melden voordat je installeert.

Ontwikkelversies blijven beschikbaar als ZIP-artifacts van geslaagde [GitHub Actions-builds](https://github.com/Andre21372/awhatsapp/actions/workflows/build.yml); het zijn geen officiële releases. Checksums controleren de gedownloade bytes maar zijn geen onafhankelijke digitale handtekeningen.

## Installeren

Open een terminal in de map met het gedownloade pakket. Kies één pakketformaat. Vervang zo nodig het versienummer door dat van jouw gedownloade pakket.

### Zorin OS, Ubuntu, Debian en Linux Mint (.deb)

```bash
sudo apt install ./AWhatsapp_0.2.9_amd64.deb
```

Voor ARM64 gebruik je het bestand dat eindigt op `_arm64.deb`. Start de app via het applicatiemenu of met `awhatsapp` (zonder sudo).

### Fedora (.rpm)

```bash
sudo dnf install ./AWhatsapp-*.rpm
```

### openSUSE (.rpm)

```bash
sudo zypper install ./AWhatsapp-*.rpm
```

Zorg dat bij deze RPM-opdrachten slechts één bijpassend RPM-bestand in de downloadmap staat.

### Arch Linux, Manjaro en overige distributies (AppImage)

Plaats de AppImage op een vaste locatie, open een terminal in de map met alleen de geselecteerde AWhatsapp-AppImage en voer uit:

```bash
chmod +x AWhatsapp*.AppImage
./AWhatsapp*.AppImage
```

AppImage kan FUSE-ondersteuning vereisen. Integratie in het applicatiemenu hangt af van je Linux-distributie. Start de app niet als root en schakel de Chromium-sandbox niet uit.

## Eerste keer starten

1. Open AWhatsapp.
2. Volg de instructies van WhatsApp Web: open op je telefoon **Gekoppelde apparaten**, koppel een apparaat en scan de QR-code.
3. Sluit AWhatsapp volledig af en open het opnieuw om de blijvende aanmeldsessie te controleren.

De app gebruikt een eigen profiel, onafhankelijk van je normale browser. De beschikbare WhatsApp-functies worden bepaald door WhatsApp Web.

## Systeemvak en instellingen

Klik op het AWhatsapp-pictogram in het systeemvak van de taakbalk. Het menu bevat alleen **AWhatsapp weergeven** (verborgen/geminimaliseerd) of **AWhatsapp verbergen** (zichtbaar), **Instellingen**, **Over AWhatsapp** en **Stop**. De vijf eigen pictogrammen volgen het lichte of donkere systeemthema. Het Linux-bureaublad bepaalt de uiteindelijke stijl en plaatsing van de pictogrammen. Alle instellingen en onderhoudsacties (waaronder downloads, updates, opnieuw laden, aanmeldsessie wissen en hulp) staan in één instellingenvenster. Er is geen menubalk, ook niet bij het indrukken van Alt. Als het systeemvak niet beschikbaar is, open je Instellingen met **Ctrl+,** in het hoofdvenster.

| Instelling | Werking |
| --- | --- |
| Starten met systeemstart | AWhatsapp opent automatisch bij aanmelden bij je Linux-bureaublad. |
| Geminimaliseerd starten | Het venster is bij starten geminimaliseerd. |
| Sluiten naar systeemvak | Het venster verdwijnt, maar AWhatsapp blijft op de achtergrond actief. |

De drie opties staan standaard uit, zijn onafhankelijk instelbaar en worden onthouden. Kies **Stop** om het programma echt te beëindigen. Houd de AppImage bij automatisch starten op dezelfde locatie. Als jouw bureaublad het systeemvak niet ondersteunt, start AWhatsapp opnieuw om het bestaande venster terug te halen.

| Licht thema | Donker thema |
| --- | --- |
| <img src="tray-light.png" alt="Donker pictogram" width="40"> | <img src="tray-dark.png" alt="Licht pictogram" width="40"> |

Het systeemvakpictogram volgt automatisch de systeemkleurvoorkeur. Het gewone groene app-pictogram blijft ongewijzigd.

## Desktopmeldingen en taakbalkteller

- Schakel meldingen in WhatsApp Web in en controleer de meldingsinstellingen van Linux.
- Ga naar **Instellingen → Meldingen → Test desktopmelding** voor een test.
- **Test taakbalkteller (10 seconden)** toont tijdelijk het getal 3.
- De normale teller weerspiegelt het aantal ongelezen gesprekken uit de WhatsApp Web-titel, niet noodzakelijk het aantal individuele berichten.
- Gebruik **Extra meldingen bij ongelezen gesprekken** alleen als gewone meldingen niet werken. Deze algemene melding kan dubbel verschijnen en houdt niet altijd rekening met gedempte gesprekken.

AWhatsapp moet actief blijven voor desktopmeldingen. Gebruik daarom eventueel sluiten naar systeemvak.

## Bellen en videobellen

Ga naar **Instellingen → Bellen en video** en schakel microfoon en/of camera in. Bevestig de toestemming en laad WhatsApp opnieuw als dat nodig is. Controleer ook de microfoon en camera in de Linux-systeeminstellingen. Beëindig een actief gesprek voordat je rechten intrekt.

De belmogelijkheden hangen af van WhatsApp Web, je account en de hardware. Schermdelen vraagt een expliciete keuze van scherm of venster bij iedere aanvraag. Het hangt af van WhatsApp Web en de Linux-portal; systeemgeluid wordt niet gedeeld. Deze functionaliteit is nog niet op alle systemen bevestigd.

## Een bestaande installatie bijwerken

1. Sluit AWhatsapp volledig af via het systeemvak.
2. Download en pak een nieuwere geslaagde build uit.
3. Installeer het nieuwe DEB- of RPM-pakket met dezelfde installatieopdracht. Vervang bij AppImage het oude bestand op dezelfde locatie.
4. Open AWhatsapp en controleer bij **Over AWhatsapp** het versienummer.

Op Zorin OS kun je de geïnstalleerde versie ook controleren met:

```bash
dpkg-query -W awhatsapp
```

De aanmeldsessie en instellingen blijven normaal bewaard. Verwijder hiervoor niet eerst de app of het profiel. Via **Instellingen → Updates → Controleer** vergelijk je de geïnstalleerde versie met de nieuwste toegankelijke GitHub-release. Optioneel kun je bij starten automatisch controleren. Als de repository privé is kan de controle zonder aanmelding geen release ophalen; kies dan **Bekijk builds**. Er wordt nooit automatisch geïnstalleerd.

## Verwijderen en aanmeldsessie wissen

Schakel eerst **Starten met systeemstart** uit en sluit de app volledig af.

- Zorin OS, Ubuntu, Debian, Linux Mint: `sudo apt remove awhatsapp`
- Fedora: `sudo dnf remove awhatsapp`
- openSUSE: `sudo zypper remove awhatsapp`
- AppImage: verwijder het uitvoerbare AppImage-bestand.

Wil je ook lokale WhatsApp-sessiedata wissen, kies dan vóór het verwijderen **Instellingen → Onderhoud en hulp → Lokale aanmeldsessie wissen**. Je moet daarna opnieuw koppelen. Verwijder het gekoppelde apparaat afzonderlijk via WhatsApp op je telefoon als je de serverkoppeling wilt intrekken. Het verwijderen van een pakket wist het gebruikersprofiel niet automatisch.

## Problemen oplossen

| Probleem | Oplossing |
| --- | --- |
| Downloaden lukt niet | Controleer of de build is geslaagd, log in bij GitHub en kies het correcte artifact. |
| Systeemvakpictogram ontbreekt | Controleer systeemvak-/AppIndicator-ondersteuning. Gebruik Ctrl+, in het hoofdvenster om Instellingen te openen. |
| Geen desktopmelding | Controleer Niet storen, WhatsApp-meldingen en gebruik de testmelding. |
| Geen taakbalkteller | Gebruik de testteller; niet ieder bureaublad ondersteunt een teller. |
| Microfoon of camera werkt niet | Controleer Instellingen → Bellen en video, laad WhatsApp opnieuw en controleer Linux. |
| Opnieuw QR-code | Koppel opnieuw en controleer of het lokale profiel niet is gewist. |
| AppImage start niet | Controleer uitvoerrechten en FUSE; gebruik zo mogelijk het native pakket. |

## Privacy en beveiliging

AWhatsapp gebruikt een geïsoleerd Chromium-venster met sandbox en zonder Node-integratie. Een beperkte meldingsbrug vraagt alleen om vensteractivatie en verwerkt geen berichtgegevens. Microfoon- en cameratoegang worden beperkt tot WhatsApp Web. De taakbalkteller leest alleen de documenttitel, niet de inhoud van gesprekken. De wrapper voegt geen eigen telemetrie, proxy of externe berichten-API toe. WhatsApp zelf blijft onder zijn eigen voorwaarden vallen.

## Teststatus en ontwikkeling

AWhatsapp 0.2.9 heeft 73 geautomatiseerde regressietests en beide AMD64- en ARM64-builds doorstaan. De maker heeft de testversie op Zorin OS geïnstalleerd en goedgekeurd, inclusief het aangepaste systeemvakmenu. Andere distributies, ARM64-installatie, GNOME/KDE/Cinnamon/XFCE-combinaties, echte gesprekken, bijlagen, slaapstandherstel en precieze taakbalktiming vereisen bredere praktijktests. Dit is een vroege 0.x-release en geen garantie op volledige Linux-compatibiliteit.

Zie de [Engelstalige README](README.md#development) voor bouwinstructies voor ontwikkelaars.

## Maker en licentie

Ontwikkeld door **André Scheermeijer** onder de [MIT-licentie](LICENSE). Copyright © 2026 André Scheermeijer. AWhatsapp is een onafhankelijk project; WhatsApp Web en onderdelen van derden blijven eigendom van hun respectieve rechthebbenden. Zie [Licenties van derden](THIRD_PARTY_NOTICES.md), [Merkgebruik](TRADEMARKS.md), [Bijdragen](CONTRIBUTING.md) en [Beveiligingsbeleid](SECURITY.md).

## Uitgebreide desktopinstellingen (0.2.2)

Open **Systeemvak → Instellingen** of druk Ctrl+, in het hoofdvenster. Hier staan alle opstart-, meldings-, toestemmings-, zoom-, spelling-, privacy-, download- en update-instellingen. Venstergrootte, positie (voor zover het bureaublad dit ondersteunt) en zoom worden onthouden. Het systeemvak toont 1–9 of 9+ ongelezen gesprekken; de taakbalkteller blijft beschikbaar.

- **Niet storen:** onderdrukt eigen aanvullende meldingen en weigert nieuwe webmeldingsrechten. Bestaande systeemmeldingen en belgeluiden zijn niet gegarandeerd gedempt; gebruik daarvoor ook Niet storen in Linux.
- **Privacymodus:** verbergt het chatvenster wanneer het niet actief is; geen versleuteling en geen bescherming tegen screenshots of andere lokale programma’s.
- **Pincode:** optioneel 4–12 cijfers, opgeslagen als gezouten scrypt-hash en vertraagde pogingen na meerdere fouten. Handmatig en bij starten vergrendeld. Dit versleutelt het profiel niet en stopt actieve gesprekken niet; beëindig gesprekken vóór vergrendeling. Bewaar de PIN goed.
- **Downloads:** kies een voorkeursmap voor het normale bewaarvenster, volg voortgang, annuleer en toon voltooide bestanden in de bestandsbeheerder. De geschiedenis blijft alleen tijdens deze sessie in het geheugen; wissen verwijdert geen bestanden.
- **Spelling:** beschikbare woordenboeken voor de systeemtaal, met suggesties in tekstvelden.
- Het centrale instellingenvenster is beschikbaar in Nederlands en Engels; het systeemvakmenu blijft in zeven talen beschikbaar.

### Openen via meldingen

Een klik op een gewone WhatsApp Web-melding vanuit de pagina, testmelding of extra melding vraagt AWhatsapp het venster te herstellen en naar de voorgrond te brengen. Bij een actieve pincode blijft ontgrendeling vereist. De normale melding en eigen klikafhandeling van WhatsApp blijven intact. Service-worker-meldingen worden niet onderschept; Linux/Wayland kan het naar voren brengen beperken.

### Openen vanuit het systeemvak en meldingsgeluid (0.2.2)

- Het lichte/donkere systeemthema blijft automatisch gevolgd. Openen vanuit het systeemvak herstelt expliciet het taakbalkpictogram en werkt de teller bij, voor zover de vensterbeheerder dit ondersteunt.
- Stel berichtgeluiden in WhatsApp Web zelf in. AWhatsapp bouwt deze instellingen niet dubbel. Eigen testmeldingen en extra ongelezenmeldingen vragen om stille desktopmeldingen; gewone WhatsApp-meldingen en gespreksaudio blijven ongewijzigd. De Linux-meldingsinstellingen blijven leidend.

### Prestaties (0.2.4)

- Geen periodieke controles in het instellingenvenster. Downloadvoortgang wordt bij wijzigingen gebundeld bijgewerkt; bij een verborgen venster worden geen updates ingepland.
- Ongewijzigde systeemvakpictogrammen en menu’s worden niet opnieuw opgebouwd; ongewijzigde vensterposities worden niet opnieuw opgeslagen. Afgeronde downloadgeschiedenis blijft begrensd en bijbehorende listeners worden vrijgegeven.
- WhatsApp Web blijft actief in het systeemvak met de normale achtergrondoptimalisatie van Chromium. Meldingen, badges en gesprekken worden niet bewust onderbroken. Werkelijke CPU- en RAM-winst en gesprekken moeten nog op een Linux-desktop worden getest. Zie het [meet- en testprotocol](PERFORMANCE.md).

### Stabiliteit (0.2.5)

- Herkenbare tijdelijke netwerkfouten bij het laden van de hoofdpagina worden met oplopende wachttijd opnieuw geprobeerd. Offline of onveilige situaties stellen de poging uit; certificaatfouten en onbekende fouten worden niet omzeild. Een reeds geladen WhatsApp-pagina wordt niet automatisch herladen alleen omdat het systeem offline gaat of ontwaakt.
- Slaapstand pauzeert geplande herstelpogingen; na ontwaken wordt de teller bijgewerkt en alleen een mislukte paginalading opnieuw geprobeerd. Wayland-activering vermijdt het afdwingen van X11-vensterstapeling en de eerder gemaximaliseerde vensterstatus blijft behouden.
- **Instellingen → Onderhoud en hulp → Status van de pagina** toont de paginalaad- en herstelstatus, niet de verbinding met de berichtenservers. Zie [stabiliteitstests](STABILITY.md) en [Changelog](CHANGELOG.md). Praktijktests op de Linux-desktops en echte gesprekken staan nog open.

### Taakbalkherstel (0.2.7 testversie)

Sluiten naar het systeemvak verbergt het venster daadwerkelijk op alle bureaubladen. Op X11 wordt de taakbalkvermelding vóór en na het tonen aangevraagd. De minimalisatie-aanpak van 0.2.6 is teruggedraaid omdat Zorin OS het pictogram zichtbaar liet. De precieze snelheid hangt af van het bureaublad en moet in de praktijk worden bevestigd.

De weergeven/verbergen-optie werkt alleen op het hoofdvenster en beëindigt de app niet. Dit is onafhankelijk van de instelling Sluiten naar systeemvak. Bij pincodevergrendeling blijven alleen Openen en Afsluiten beschikbaar.

Bekende beperking op Zorin OS: het taakbalkpictogram kan later verschijnen dan het hoofdvenster. Dit gedrag is ook waargenomen in AMusic; de precieze gemeenschappelijke Electron-/bureaubladoorzaak is niet vastgesteld.
