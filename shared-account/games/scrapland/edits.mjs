// ScrapLand was built with the account in it, so there is little to put in. The same form as in the other two games: [file, the text that stands there now, the new text]. Made against 0.1.0.
export const edits = [
  ['src/main.js', `other: () => { try { return JSON.parse(window.PhoneApp.garage()); } catch (e) { return null; } }, again:`, `others: () => [() => window.PhoneApp.garage(), () => window.PhoneApp.progressOf('zombieland')].map(f => { try { return JSON.parse(f()); } catch (e) { return null; } }), again:`], // both other games on this phone: whoever is signed in there, and what they earned without internet
];
