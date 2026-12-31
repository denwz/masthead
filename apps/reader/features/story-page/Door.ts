import { wordsIn } from "./BesideStory";

/** A longer line tells about signing in or cookies, instead of asking for it. */
const mostWords = 40;

/**
 * What a page says when it shows a door instead of its story: to sign in, to pay, to allow cookies, scripts or
 * advertisements, or to prove that the visitor is a person. In the languages of the news sites we suggest.
 */
const door = new RegExp(
  [
    // English
    "(?:log|sign) ?in (?:to|or)\\b.{0,40}\\b(?:continue|read|view|access|subscribe|register)",
    "(?:subscribe|register|sign up)\\b.{0,30}\\bto (?:continue|keep reading|read|unlock)",
    "(?:for|available to) subscribers only|subscriber[- ]only|already (?:a subscriber|a member|have an account)",
    "(?:enable|turn on|requires|without) javascript|javascript (?:is|to be) (?:disabled|enabled|required)",
    "(?:disable|turn off|using an) ad ?-?blocker",
    "we (?:and|with) our (?:\\d+ )?(?:\\w+ )?partners|accept (?:all )?cookies",
    "(?:verify|confirm)(?: that)? you(?:['’]re| are) (?:a )?(?:human|not a (?:ro)?bot)|unusual traffic",
    // Dutch
    "(?:log in|inloggen|registreer|word lid|abonneer(?: je)?)\\b.{0,30}\\bom\\b.{0,30}\\b(?:lezen|verder)",
    "(?:alleen|exclusief) voor (?:abonnees|leden)|(?:al|nog geen) abonnee|word abonnee",
    "(?:schakel|zet) javascript|wij en onze (?:\\d+ )?partners|cookies accepteren",
    // German
    "(?:jetzt|bitte) (?:anmelden|einloggen|registrieren)|(?:bereits|schon) (?:abonnent|registriert)",
    "(?:nur|exklusiv) für abonnenten|(?:abo|abonnement) (?:abschließen|testen)|weiterlesen mit",
    "javascript (?:aktivieren|zu aktivieren|ist deaktiviert)|werbeblocker|wir und unsere (?:\\d+ )?partner",
    // Turkish
    "(?:okumak|devam etmek) için (?:giriş|üye|abone)|(?:sadece|yalnızca) (?:abone|üye)|abonelere özel",
    "javascript['’]?i? (?:etkinleştir|aç)|reklam engelleyici|çerezleri kabul",
  ].join("|"),
  "iu",
);

export function isDoor(line: string): boolean {
  return door.test(line) && wordsIn(line) <= mostWords;
}
