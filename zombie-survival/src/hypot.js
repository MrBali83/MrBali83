// The browser's own Math.hypot takes any number of values, which makes it slow, and every answer is a new object to clean up later.
// The build puts this one in its place everywhere, in the engine too.
export const hypot = (a, b, c, ...more) => { let s = a * a; if (b !== undefined) s += b * b; if (c !== undefined) s += c * c; for (let i = 0; i < more.length; i++) s += more[i] * more[i]; return Math.sqrt(s); };
