import './style.css';
import { Game } from './game';
import { FONT, FONT_WEIGHT } from './scenes/stage';

// Pictures and text share one font, so nothing is drawn until it's here.
await document.fonts.load(`${FONT_WEIGHT} 20px ${FONT}`).catch(() => []);
await new Game().open();
