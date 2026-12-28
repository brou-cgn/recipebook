import { isBase64Image } from '../utils/imageUtils';

/**
 * Symbol-Knopf in der Kopfleiste der Menüansicht (Ablauf, Uhrzeiten). Gestalt, Dunkelmodus und Drück-Animation kommen vom
 * Einkaufslisten-Knopf daneben (App.css), damit alle gleich aussehen.
 * @param {object} props
 * @param {string} props.name - sagt, was der Knopf tut (Tooltip und Vorleseprogramm)
 * @param {string} props.icon - einrichtbares Button-Icon: Bild als data:-URI oder Text
 * @param {function(): void} props.onClick
 */
export default function MenueKopfKnopf({ name, icon, onClick }) {
  return (
    <button type="button" className="shopping-list-trigger-button" onClick={onClick} title={name} aria-label={name}>
      {isBase64Image(icon) ? <img src={icon} alt="" className="shopping-list-icon-img" draggable="false" /> : icon}
    </button>
  );
}
