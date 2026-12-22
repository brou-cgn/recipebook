/** Kennung eines Schritts im Plan. Dasselbe Gericht kann in zwei Gängen stehen, ein verlinktes Rezept gehört zu keinem. */
export const schluessel = ({ gang, gericht, abschnitt }) => `${gang}|${gericht}|${abschnitt}`;

/** Kennung eines Schritts oder eigenen Ereignisses; `wen` wie in verschieben.js */
export const schluesselVon = (wen) => (wen.ereignis ? `e|${wen.ereignis}` : schluessel(wen));
