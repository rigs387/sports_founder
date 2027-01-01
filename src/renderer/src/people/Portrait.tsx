import { useTranslation } from "react-i18next";
import "./people.css";

/**
 * The one frame every person's picture goes in (GDD v1.61). A neutral placeholder for now: the
 * pictures will come from an image tool or model the designer picks, never drawn in code (GDD
 * parking lot, "Portraits"). `who` is a lasting key for the person and `age` their age where known,
 * so pictures can be put in here for everyone at once.
 */
export function Portrait({
  who,
  age = null,
  size = 56,
}: {
  who: string;
  age?: number | null;
  size?: number;
}) {
  const { t } = useTranslation();
  return (
    <svg
      className="portrait"
      viewBox="0 0 56 56"
      width={size}
      height={size}
      aria-hidden="true"
      data-portrait={who}
      data-age={age ?? undefined}
    >
      <title>{t("people.placeholder")}</title>
      <circle cx="28" cy="22" r="9" />
      <path d="M10 52c1-13 8-18 18-18s17 5 18 18z" />
    </svg>
  );
}
